import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useRoomParticipantStore, useRoomStore } from 'tuikit-atomicx-react/room';
import type { RoomParticipant } from 'tuikit-atomicx-react/room';
import { toastRoomError } from '../../utils/roomError';

/**
 * Member-metadata access layer for the whole kit. A feature keeps
 * per-member state (trophy count, board permission, stars...) in
 * `participant.metaData`: one write and the engine syncs it to everyone,
 * late joiners read it from the roster, no extra signaling message.
 * Reads go straight to `participant.metaData`, plus successful local writes
 * until the SDK supplies a new record; this layer otherwise only writes
 * patches. What the values mean is each feature's own business.
 *
 * - Write: a patch merged over the latest synced or acknowledged record, queued
 *   per member so rapid writes run in issue order. The engine replaces
 *   the whole record, so without the merge one feature's write would
 *   wipe the keys every other feature owns.
 */

/** One write queue per member: rapid writes run in issue order, none dropped. */
const writeChains = new Map<string, Promise<boolean>>();

interface AcknowledgedMetaData {
  source: RoomParticipant['metaData'];
  metaData: Record<string, string>;
}

let metadataRoomID: string | undefined;
let acknowledgedMetaData = new Map<string, AcknowledgedMetaData>();
const metadataListeners = new Set<() => void>();

function subscribeMetaData(listener: () => void): () => void {
  metadataListeners.add(listener);
  return () => {
    metadataListeners.delete(listener);
  };
}

function getMetaDataSnapshot() {
  return acknowledgedMetaData;
}

function publishMetaData(next: Map<string, AcknowledgedMetaData>) {
  acknowledgedMetaData = next;
  metadataListeners.forEach(listener => listener());
}

function isSameMetaData(a: Record<string, string>, b: Record<string, string>): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key => a[key] === b[key]);
}

function readAcknowledgedMetaData(participant: RoomParticipant, roomID: string | undefined) {
  const acknowledged = roomID === metadataRoomID ? acknowledgedMetaData.get(participant.userID) : undefined;
  const synced = participant.metaData ?? {};
  // Valtio snapshot proxies differ between readers; compare values, not references.
  // Changed SDK metadata supersedes the local acknowledgement, including remote edits.
  const isUnchanged = acknowledged && isSameMetaData(synced, acknowledged.source);
  return isUnchanged ? acknowledged.metaData : synced;
}

/** Successful writes stay visible even when the engine does not echo them to the writer. */
export function useParticipantMetaData() {
  const { currentRoom } = useRoomStore();
  const { participantList, localParticipant } = useRoomParticipantStore();
  const roomID = currentRoom?.roomID;
  useSyncExternalStore(subscribeMetaData, getMetaDataSnapshot, getMetaDataSnapshot);
  useEffect(() => {
    if (metadataRoomID !== roomID) {
      metadataRoomID = roomID;
      publishMetaData(new Map());
      return;
    }
    if (acknowledgedMetaData.size === 0) return;
    // Evict entries as soon as the SDK syncs a different record so a later
    // remote revert back to the original `source` value (ABA) is not shadowed.
    let changed = false;
    const next = new Map(acknowledgedMetaData);
    acknowledgedMetaData.forEach((entry, userID) => {
      const member = participantList.find(item => item.userID === userID)
        ?? (localParticipant?.userID === userID ? localParticipant : undefined);
      if (!member || !isSameMetaData(member.metaData ?? {}, entry.source)) {
        next.delete(userID);
        changed = true;
      }
    });
    if (changed) publishMetaData(next);
  }, [roomID, participantList, localParticipant]);
  return (participant: RoomParticipant) => readAcknowledgedMetaData(participant, roomID);
}

/**
 * Merges a patch into one member's metadata and writes it. Only the
 * patch's keys are overwritten; other keys keep the store's latest
 * synced values. Writes queue per member: rapid writes run one after
 * another in issue order, none dropped.
 *
 * A failure is logged and toasted here, with `fallback` as the wording
 * for codes without their own, and resolves false instead of rejecting;
 * the member's queue keeps serving the writes behind it.
 *
 * Deliberately not serialized through the shared participant busy lock:
 * that lock drops calls made while another member action runs, which
 * would lose rapid interactions.
 *
 * React hooks return render snapshots, so the hook keeps the latest roster in a
 * ref; a queued write merges over whatever the store held when its turn came.
 */
export function useWriteParticipantMetaData() {
  const { participantList, localParticipant, updateParticipantMetaData } = useRoomParticipantStore();
  const roomState = useRoomStore();
  useParticipantMetaData();
  const participantListRef = useRef(participantList);
  participantListRef.current = participantList;
  const localParticipantRef = useRef(localParticipant);
  localParticipantRef.current = localParticipant;

  function findParticipant(userID: string) {
    return participantListRef.current.find(member => member.userID === userID)
      ?? (localParticipantRef.current?.userID === userID ? localParticipantRef.current : undefined);
  }

  return function writeParticipantMetaData(
    userID: string,
    patch: Record<string, string>,
    fallback: string,
  ): Promise<boolean> {
    const roomID = roomState.currentRoom?.roomID;
    const previous = writeChains.get(userID) ?? Promise.resolve(true);
    const run = previous.then(async () => {
      const participant = findParticipant(userID);
      const source = { ...(participant?.metaData ?? {}) };
      const live = participant ? readAcknowledgedMetaData(participant, roomID) : {};
      const merged = { ...live, ...patch };
      try {
        await updateParticipantMetaData({ userID, metaData: merged });
      } catch (error) {
        console.error('[RoomKit.participants] metaData write failed:', error);
        toastRoomError(error, { fallback });
        return false;
      }
      const latest = findParticipant(userID);
      if (roomID === roomState.currentRoom?.roomID && roomID === metadataRoomID && latest) {
        const latestSynced = latest.metaData ?? {};
        if (isSameMetaData(latestSynced, source) && !isSameMetaData(source, merged)) {
          const next = new Map(acknowledgedMetaData);
          next.set(userID, { source, metaData: merged });
          publishMetaData(next);
        } else if (acknowledgedMetaData.has(userID)) {
          const next = new Map(acknowledgedMetaData);
          next.delete(userID);
          publishMetaData(next);
        }
      }
      return true;
    });
    writeChains.set(userID, run);
    void run.then(() => {
      if (writeChains.get(userID) === run) {
        writeChains.delete(userID);
      }
    });
    return run;
  };
}
