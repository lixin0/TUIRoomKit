import { reactive, toRefs } from 'vue';
import { setUIConfig as setBaseUIConfig, useUIConfig as useBaseUIConfig } from '../../base';
import { useRoomKitState } from '../useRoomKitState';
import type { ContactListProvider, UIConfig } from '../roomkit/types';
import type { RoomKitContact, RoomKitUIConfig } from './types';

const roomKitState = useRoomKitState();
const uiConfig = reactive({
  ...toRefs(useBaseUIConfig().uiConfig),
  participantViewUI: roomKitState.participantViewUI,
  widgetVisible: roomKitState.widgetVisible,
  shareLink: roomKitState.shareLink,
  contactList: roomKitState.contactList,
});

function adaptLegacyContactList(provider?: ContactListProvider): (() => Promise<RoomKitContact[]>) | undefined {
  if (!provider) {
    return undefined;
  }
  return async () => {
    const list = await provider();
    if (!Array.isArray(list)) {
      return list as unknown as RoomKitContact[];
    }
    return list.map(item => (
      item && typeof item === 'object'
        ? { userID: item.userId, userName: item.userName, avatarURL: item.avatarUrl }
        : item as unknown as RoomKitContact
    ));
  };
}

export function applyUIConfig(options: RoomKitUIConfig | UIConfig): void {
  setBaseUIConfig(options);
  if ('participantViewUI' in options) {
    roomKitState.setParticipantViewUI(options.participantViewUI);
  }
  if ('widgetVisible' in options) {
    roomKitState.setWidgetVisible(options.widgetVisible);
  }
  if ('shareLink' in options) {
    roomKitState.setShareLink(options.shareLink);
  }
  if ('contactList' in options) {
    roomKitState.setContactList(adaptLegacyContactList(options.contactList));
  }
}

/** @deprecated Use useUIConfig().setUIConfig or RoomKitManager.setUIConfig instead. */
export const setUIConfig: (options: UIConfig) => void = applyUIConfig;

export function useUIConfig() {
  return { uiConfig, setUIConfig };
}
