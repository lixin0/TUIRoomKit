import { useScreenShare } from '../../../../features/ScreenShare/useScreenShare';
import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue';
import type { Ref } from 'vue';
import {
  RoomParticipantEvent,
  RoomType,
  VideoStreamType,
  useRoomParticipantStore,
  useRoomStore,
} from 'tuikit-atomicx-vue3/room';
import type { RoomUser } from 'tuikit-atomicx-vue3/room';
import { TUIToast, t } from '../../../../base';
import { RoomLayoutTemplate } from '../../../../features/RoomView/layoutRules';
import { useWhiteboardState } from '../../../../features';
import type { StreamInfo } from '../../../../features';

const layoutTemplate = ref<RoomLayoutTemplate>(RoomLayoutTemplate.GridLayout);

/** The stream a double-click put on the speaker stage; resolved against live state on read. */
const selectedStream = ref<{ userID: string; streamType: VideoStreamType } | null>(null);

/** Whose camera holds the stage when nothing is picked; kept until that person leaves. */
const defaultStageUserId = ref('');

function isSpeakerTemplate(template: RoomLayoutTemplate): boolean {
  return template === RoomLayoutTemplate.SidebarLayout || template === RoomLayoutTemplate.CinemaLayout;
}

/**
 * The conference stage: which template it uses, whether it may change, and what it puts on stage.
 *
 * useRoomParticipantStore() constructs CallEventManager, which must not exist before the SDK
 * room does (see RoomKit's entry). This hook runs while RoomKit is still entering, so the
 * participant and whiteboard states are only built once there is a roomID.
 */
export function useRoomLayoutState(isStageInPip: Readonly<Ref<boolean>>) {
  const { currentRoom } = useRoomStore();
  const { displayedSharer: participantWithScreen } = useScreenShare();
  const participants = shallowRef<ReturnType<typeof useRoomParticipantStore> | null>(null);

  watch(
    () => currentRoom.value?.roomID,
    (roomID, _previousRoomID, onCleanup) => {
      if (!roomID) {
        selectedStream.value = null;
        defaultStageUserId.value = '';
        return;
      }
      participants.value ??= useRoomParticipantStore();
      const {
        localParticipant,
        participantList,
        participantListWithVideo,
        subscribeEvent,
        unsubscribeEvent,
      } = participants.value;

      /* Default stage: the first camera on, else self. Cameras turning on or off do not move
         it; only its owner leaving lets the next pick in. */
      const stopDefaultPick = watch(
        [participantList, participantListWithVideo, localParticipant],
        () => {
          const holderId = defaultStageUserId.value;
          if (holderId && participantList.value.some(item => item.userID === holderId)) {
            return;
          }
          defaultStageUserId.value = (participantListWithVideo.value[0] ?? localParticipant.value)?.userID ?? '';
        },
        { immediate: true },
      );

      /* Template: standard rooms switch to the sidebar when a share starts, unless a speaker
         layout (sidebar or cinema) is already picked, and back to the grid once a single
         stream is left. */
      const stopShareSwitch = watch(
        [() => currentRoom.value?.roomType, participantWithScreen],
        ([roomType, sharer]) => {
          if (roomType === RoomType.Standard && sharer && !isSpeakerTemplate(layoutTemplate.value)) {
            layoutTemplate.value = RoomLayoutTemplate.SidebarLayout;
          }
        },
        { immediate: true },
      );

      const stopCountSwitch = watch(
        () => participantList.value.length + (participantWithScreen.value ? 1 : 0),
        (streamCount) => {
          if (
            currentRoom.value?.roomType === RoomType.Standard
            && streamCount === 1
            && layoutTemplate.value !== RoomLayoutTemplate.GridLayout
          ) {
            layoutTemplate.value = RoomLayoutTemplate.GridLayout;
          }
        },
      );

      /* Stage: a share taking or leaving the stage drops the pick. A new share outranks a
         picked camera, and a picked share is gone once it ends. */
      const stopPickReset = watch(participantWithScreen, (sharer) => {
        const selected = selectedStream.value;
        if (!selected) {
          return;
        }
        const stale = selected.streamType === VideoStreamType.Screen
          ? sharer?.userID !== selected.userID
          : Boolean(sharer);
        if (stale) {
          selectedStream.value = null;
        }
      });

      // Someone who left takes the pick with them, so coming back does not reclaim the stage.
      const handleParticipantLeft = ({ participant: userInfo }: { participant: RoomUser }) => {
        if (userInfo.userID === selectedStream.value?.userID) {
          selectedStream.value = null;
        }
      };
      subscribeEvent(RoomParticipantEvent.onParticipantLeft, handleParticipantLeft);

      onCleanup(() => {
        stopDefaultPick();
        stopShareSwitch();
        stopCountSwitch();
        stopPickReset();
        unsubscribeEvent(RoomParticipantEvent.onParticipantLeft, handleParticipantLeft);
      });
    },
    { immediate: true },
  );

  /* Lock: a board or an annotation runs on the stage tile, and starting one already puts the
     share there, so the layout holds while either runs. The stage stays free: the board canvas
     and the annotation layer both follow the share's tile, read-only off the stage. */
  let whiteboard: ReturnType<typeof useWhiteboardState> | null = null;
  const layoutLocked = computed(() => {
    whiteboard ??= useWhiteboardState();
    return whiteboard.isSessionActive.value;
  });

  function setLayoutTemplate(template: RoomLayoutTemplate) {
    if (layoutLocked.value) {
      TUIToast.info(t('Layout.LockedByWhiteboard'));
      return;
    }
    layoutTemplate.value = template;
  }

  /* Stage: the picked stream, then a share, then the default stage holder, then self. */
  const stageStream = computed<StreamInfo | null>(() => {
    if (!participants.value) {
      return null;
    }
    const { localParticipant, participantList } = participants.value;
    const sharer = participantWithScreen.value;
    const selected = selectedStream.value;
    if (selected?.streamType === VideoStreamType.Screen && sharer?.userID === selected.userID) {
      return { participant: sharer, streamType: VideoStreamType.Screen };
    }
    if (selected?.streamType === VideoStreamType.Camera) {
      // Someone who left is no longer in the list, so the pick falls through.
      const participant = participantList.value.find(item => item.userID === selected.userID);
      if (participant) {
        return { participant, streamType: VideoStreamType.Camera };
      }
    }
    if (sharer) {
      return { participant: sharer, streamType: VideoStreamType.Screen };
    }
    const participant = participantList.value.find(item => item.userID === defaultStageUserId.value)
      ?? localParticipant.value;
    return participant ? { participant, streamType: VideoStreamType.Camera } : null;
  });

  /* A share in a thumbnail is too small to draw on, so its annotation turns read-only there,
     the way the classroom handles a share in a side seat, and draws again back on the stage. */
  const canDraw = computed(() => !isStageInPip.value && stageStream.value?.streamType === VideoStreamType.Screen);
  watch([() => currentRoom.value?.roomID, canDraw], ([roomID, interactive]) => {
    if (!roomID) return;
    whiteboard ??= useWhiteboardState();
    void whiteboard.setInteractive(interactive);
  }, { immediate: true });
  onScopeDispose(() => {
    void whiteboard?.setInteractive(true);
  });

  /** Only the speaker layouts have a stage to swap. */
  function handleStreamDoubleClick(streamInfo: StreamInfo) {
    if (!isSpeakerTemplate(layoutTemplate.value)) {
      return;
    }
    selectedStream.value = { userID: streamInfo.participant.userID, streamType: streamInfo.streamType };
  }

  return {
    layoutTemplate,
    layoutLocked,
    stageStream,
    setLayoutTemplate,
    handleStreamDoubleClick,
  };
}
