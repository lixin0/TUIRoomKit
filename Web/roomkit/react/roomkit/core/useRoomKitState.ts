import { useSyncExternalStore } from 'react';
import type { InterceptorAction, ParticipantViewUIComponent, ShareLink, WidgetVisible } from './roomkit/types';
import type { RoomKitContact, CoursewareItem, RoomKitCredentials, RoomKitInterceptorHandler } from './roomkitManager/types';

type CredentialsProvider = () => Pick<RoomKitCredentials, 'sdkAppID' | 'userID' | 'userSig'>;
export type RoomKitContactListProvider = () => RoomKitContact[] | Promise<RoomKitContact[]>;
let credentialsProvider: CredentialsProvider | undefined;

interface RoomKitState {
  participantViewUI?: ParticipantViewUIComponent;
  widgetVisible: WidgetVisible;
  shareLink?: ShareLink;
  contactList?: RoomKitContactListProvider;
  coursewareList: CoursewareItem[];
}

let state: RoomKitState = { widgetVisible: {}, coursewareList: [] };
const listeners = new Set<() => void>();
const interceptors = new Map<InterceptorAction, Set<RoomKitInterceptorHandler>>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return state;
}

function update(patch: Partial<RoomKitState>) {
  state = { ...state, ...patch };
  listeners.forEach(listener => listener());
}

function setContactList(provider?: RoomKitContact[] | RoomKitContactListProvider) {
  if (Array.isArray(provider)) {
    const contacts = [...provider];
    update({ contactList: () => contacts });
  } else {
    update({ contactList: provider });
  }
}

function addInterceptor(action: InterceptorAction, handler: RoomKitInterceptorHandler): () => void {
  const handlers = interceptors.get(action) ?? new Set<RoomKitInterceptorHandler>();
  interceptors.set(action, handlers);
  handlers.add(handler);
  let removed = false;
  return () => {
    if (!removed) {
      handlers.delete(handler);
      removed = true;
    }
  };
}

function runInterceptors(action: InterceptorAction): Promise<boolean> | undefined {
  const handlers = interceptors.get(action);
  return handlers?.size ? runHandlers(action, handlers) : undefined;
}

async function runHandlers(action: InterceptorAction, handlers: Set<RoomKitInterceptorHandler>): Promise<boolean> {
  try {
    for (const handler of [...handlers]) {
      // eslint-disable-next-line no-await-in-loop
      if (await handler() === false || interceptors.get(action) !== handlers) {
        return false;
      }
    }
    return true;
  } catch (error) {
    console.error(`[RoomKitManager.onWill] ${action} interceptor failed; the action was cancelled:`, error);
    return false;
  }
}

export const roomKitState = {
  getCredentials() {
    return credentialsProvider?.();
  },
  setCredentialsProvider(provider: CredentialsProvider) {
    credentialsProvider = provider;
  },
  getSnapshot,
  update,
  setContactList,
  setCoursewareList(files: CoursewareItem[]) {
    update({ coursewareList: files.map(file => ({ ...file })) });
  },
  addInterceptor,
  runInterceptors,
  reset() {
    credentialsProvider = undefined;
    interceptors.clear();
    update({ coursewareList: [], contactList: undefined, shareLink: undefined });
  },
};

export function useRoomKitState() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
