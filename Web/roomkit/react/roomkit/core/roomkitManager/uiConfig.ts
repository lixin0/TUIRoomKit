import { useMemo } from 'react';
import { setUIConfig as setBaseUIConfig, useUIConfig as useBaseUIConfig, useI18n } from '../../base';
import { roomKitState, useRoomKitState } from '../useRoomKitState';
import type { ContactListProvider, UIConfig } from '../roomkit/types';
import type { RoomKitContact, RoomKitUIConfig } from './types';
import type { RoomKitContactListProvider } from '../useRoomKitState';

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
  const patch: Pick<UIConfig, 'participantViewUI' | 'widgetVisible' | 'shareLink'> & { contactList?: RoomKitContactListProvider } = {};
  if ('participantViewUI' in options) {
    patch.participantViewUI = options.participantViewUI;
  }
  if ('widgetVisible' in options) {
    patch.widgetVisible = options.widgetVisible ? { ...roomKitState.getSnapshot().widgetVisible, ...options.widgetVisible } : {};
  }
  if ('shareLink' in options) {
    patch.shareLink = options.shareLink;
  }
  if ('contactList' in options) {
    patch.contactList = adaptLegacyContactList(options.contactList);
  }
  if (Object.keys(patch).length) {
    roomKitState.update(patch);
  }
}

export const setUIConfig: (options: UIConfig) => void = applyUIConfig;

export function useUIConfig() {
  const { uiConfig: base } = useBaseUIConfig();
  const { language } = useI18n();
  const { participantViewUI, widgetVisible, shareLink, contactList } = useRoomKitState();
  const uiConfig = useMemo(() => ({
    ...base, language, participantViewUI, widgetVisible, shareLink, contactList,
  }), [base, language, participantViewUI, widgetVisible, shareLink, contactList]);
  return { uiConfig, setUIConfig };
}
