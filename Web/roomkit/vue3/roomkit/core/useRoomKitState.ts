import { ref, shallowReadonly, shallowRef } from 'vue';
import type { Component } from 'vue';
import type { ShareLink, WidgetVisible } from './roomkit/types';
import type { RoomKitContact, CoursewareItem, RoomKitCredentials, RoomKitInterceptorAction, RoomKitInterceptorHandler } from './roomkitManager/types';

type InterceptorAction = `${RoomKitInterceptorAction}`;
type CredentialsProvider = () => Pick<RoomKitCredentials, 'sdkAppID' | 'userID' | 'userSig'>;
type RoomKitContactListProvider = () => RoomKitContact[] | Promise<RoomKitContact[]>;

let credentialsProvider: CredentialsProvider | undefined;
const participantViewUI = shallowRef<Component>();
const widgetVisible = ref<WidgetVisible>({});
const shareLink = shallowRef<ShareLink>();
const contactList = shallowRef<RoomKitContactListProvider>();
const coursewareList = shallowRef<readonly CoursewareItem[]>([]);
const interceptors = new Map<InterceptorAction, Set<RoomKitInterceptorHandler>>();

function setCredentialsProvider(provider: CredentialsProvider) {
  credentialsProvider = provider;
}

function getCredentials() {
  return credentialsProvider?.();
}

function setParticipantViewUI(component?: Component) {
  participantViewUI.value = component;
}

function setWidgetVisible(visible?: WidgetVisible) {
  widgetVisible.value = visible ? { ...widgetVisible.value, ...visible } : {};
}

function setShareLink(link?: ShareLink) {
  shareLink.value = link;
}

function setContactList(provider?: RoomKitContact[] | RoomKitContactListProvider) {
  if (Array.isArray(provider)) {
    const contacts = [...provider];
    contactList.value = () => contacts;
  } else {
    contactList.value = provider;
  }
}

function setCoursewareList(files: CoursewareItem[]) {
  coursewareList.value = files.map(file => ({ ...file }));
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

function reset() {
  credentialsProvider = undefined;
  interceptors.forEach(handlers => handlers.clear());
  interceptors.clear();
  coursewareList.value = [];
  contactList.value = undefined;
  shareLink.value = undefined;
}

const roomKitState = {
  getCredentials,
  setCredentialsProvider,
  participantViewUI,
  widgetVisible,
  shareLink,
  contactList,
  coursewareList: shallowReadonly(coursewareList),
  setParticipantViewUI,
  setWidgetVisible,
  setShareLink,
  setContactList,
  setCoursewareList,
  addInterceptor,
  runInterceptors,
  reset,
} as const;

export function useRoomKitState() {
  return roomKitState;
}
