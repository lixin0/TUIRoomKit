import { useLayoutEffect } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import {
  LoginStatus,
  useDeviceStore,
  useLoginStore,
  useRoomParticipantStore,
  useRoomStore,
} from 'tuikit-atomicx-react/room';
import type { RoomInfo, ParticipantRole } from 'tuikit-atomicx-react/room';

type RoomStateReturn = ReturnType<typeof useRoomStore>;
type LoginStateReturn = ReturnType<typeof useLoginStore>;
type DeviceStateReturn = ReturnType<typeof useDeviceStore>;
type ParticipantStateReturn = ReturnType<typeof useRoomParticipantStore>;

export interface AtomicStateMirror {
  readonly currentRoomID: string | undefined;
  readonly currentRoom: RoomInfo | null;
  readonly loginStatus: LoginStatus;
  readonly loginUserId: string | undefined;
  /** Undefined until the local participant is fetched, which happens after the join resolves. */
  readonly localParticipantRole: ParticipantRole | undefined;
  readonly room: RoomStateReturn;
  readonly login: LoginStateReturn;
  readonly device: DeviceStateReturn;
  readonly participant: ParticipantStateReturn;
  /** Fires after any mirrored value changes. */
  subscribe: (listener: () => void) => () => void;
}

let roomStateRef: RoomStateReturn | null = null;
let loginStateRef: LoginStateReturn | null = null;
let deviceStateRef: DeviceStateReturn | null = null;
let participantStateRef: ParticipantStateReturn | null = null;
let loginSnapshot: { loginStatus: LoginStatus; loginUserId: string | undefined } = {
  loginStatus: LoginStatus.UNLOGIN,
  loginUserId: undefined,
};
let lastRoomID: string | undefined;
let localRoleSnapshot: ParticipantRole | undefined;
const mirrorListeners = new Set<() => void>();
let bridgeRoot: Root | undefined;

function notifyMirror(): void {
  [...mirrorListeners].forEach(listener => listener());
}

function AtomicStateBridge() {
  const roomState = useRoomStore();
  const loginState = useLoginStore();
  const deviceState = useDeviceStore();
  const participantState = useRoomParticipantStore();
  const roomID = roomState.currentRoom?.roomID;
  const { loginStatus, loginUserInfo } = loginState;
  const loginUserId = loginUserInfo?.userID;
  const localRole = participantState.localParticipant?.role;

  useLayoutEffect(() => {
    roomStateRef = roomState;
    loginStateRef = loginState;
    deviceStateRef = deviceState;
    participantStateRef = participantState;
    const changed = loginSnapshot.loginStatus !== loginStatus
      || loginSnapshot.loginUserId !== loginUserId
      || lastRoomID !== roomID
      || localRoleSnapshot !== localRole;
    loginSnapshot = { loginStatus, loginUserId };
    lastRoomID = roomID;
    localRoleSnapshot = localRole;
    if (changed) {
      notifyMirror();
    }
  });

  return null;
}

function ensureBridge(): void {
  if (bridgeRoot) {
    return;
  }
  bridgeRoot = createRoot(document.createElement('div'));
  flushSync(() => bridgeRoot?.render(<AtomicStateBridge />));
}

export function releaseAtomicState() {
  bridgeRoot?.unmount();
  bridgeRoot = undefined;
  roomStateRef = null;
  loginStateRef = null;
  deviceStateRef = null;
  participantStateRef = null;
  lastRoomID = undefined;
  localRoleSnapshot = undefined;
  loginSnapshot = { loginStatus: LoginStatus.UNLOGIN, loginUserId: undefined };
}

export const atomicState: AtomicStateMirror = {
  get currentRoomID() {
    ensureBridge();
    return roomStateRef?.currentRoom?.roomID;
  },
  get currentRoom() {
    ensureBridge();
    return roomStateRef?.currentRoom ?? null;
  },
  get loginStatus() {
    ensureBridge();
    return loginSnapshot.loginStatus;
  },
  get loginUserId() {
    ensureBridge();
    return loginSnapshot.loginUserId;
  },
  get localParticipantRole() {
    ensureBridge();
    return localRoleSnapshot;
  },
  get room() {
    ensureBridge();
    return roomStateRef!;
  },
  get login() {
    ensureBridge();
    return loginStateRef!;
  },
  get device() {
    ensureBridge();
    return deviceStateRef!;
  },
  get participant() {
    ensureBridge();
    return participantStateRef!;
  },
  subscribe(listener: () => void) {
    ensureBridge();
    mirrorListeners.add(listener);
    return () => {
      mirrorListeners.delete(listener);
    };
  },
};
