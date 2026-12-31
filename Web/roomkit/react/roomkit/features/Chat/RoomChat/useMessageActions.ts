import { useMemo } from 'react';
import type { MessageInfo } from 'tuikit-atomicx-react/room';
import {
  MessageStatus,
  MessageType,
  useMessageActionStore,
} from 'tuikit-atomicx-react/room';
import { TUIToast } from '../../../base';
import { t, useI18n } from '../../../base/i18n';
import { copyTextToClipboard } from '../../../utils/clipboard';
import { emojiUrlMap } from './emoji';

export type MessageActionContext = ReturnType<typeof useMessageActionStore>;

export interface MessageAction {
  key: string;
  label: string;
  danger?: boolean;
  onClick?: (message: MessageInfo, actionState?: MessageActionContext) => void | Promise<void>;
  visible?: boolean | ((message: MessageInfo) => boolean);
}

const RECALL_WINDOW_MS = 2 * 60 * 1000;

function toPlainText(message: MessageInfo): string {
  if (message.messageType !== MessageType.Text) return '';
  const text = (message.messagePayload as { text?: string })?.text ?? '';
  return text.replace(/\[TUIEmoji_\w+\]/g, match => (emojiUrlMap[match] ? '' : match)).trim() || text;
}

// React hooks cannot run inside a click handler, so each message row calls
// `useMessageActionStore(message)` and passes the bound actions here.
const handlers: Record<string, (message: MessageInfo, actionState?: MessageActionContext) => void | Promise<void>> = {
  copy: (message) => {
    copyTextToClipboard(toPlainText(message))
      .then(() => TUIToast.success(t('RoomChat.copy_success')))
      .catch(() => TUIToast.error(t('RoomChat.copy_failed')));
  },
  recall: (_message, actionState) => {
    if (!actionState) {
      return Promise.reject(new Error('Message action state unavailable'));
    }
    return actionState.revoke()
      .catch((err: { code?: number }) => {
        TUIToast.error(
          err.code === 20016 ? t('RoomChat.recall_time_limit') : t('RoomChat.recall_failed'),
        );
        throw err;
      });
  },
  delete: (_message, actionState) => {
    if (!actionState) {
      return Promise.reject(new Error('Message action state unavailable'));
    }
    return actionState.delete()
      .catch((err: unknown) => {
        TUIToast.error(t('RoomChat.delete_failed'));
        throw err;
      });
  },
};

export function useMessageActions(): MessageAction[] {
  const { language } = useI18n();

  return useMemo(() => {
    const defaults: Record<string, MessageAction> = {
      copy: {
        key: 'copy',
        label: t('RoomChat.copy'),
        visible: message => message.messageType === MessageType.Text,
      },
      recall: {
        key: 'recall',
        label: t('RoomChat.recall'),
        visible: message => (
          message.isSentBySelf
          && message.status === MessageStatus.SendSuccess
          && Date.now() - (message.timestamp?.getTime() ?? 0) < RECALL_WINDOW_MS
        ),
      },
      delete: {
        key: 'delete',
        label: t('RoomChat.delete'),
        danger: true,
        visible: message => (
          message.status === MessageStatus.SendSuccess
          || message.status === MessageStatus.SendFail
        ),
      },
    };

    return (['copy', 'recall', 'delete'] as const).map(key => ({
      ...defaults[key],
      onClick: handlers[key],
    }));
  }, [language]);
}
