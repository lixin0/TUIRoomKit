import { onScopeDispose } from 'vue';
import TRTCCloud from 'trtc-cloud-js-sdk';
import { TUIMessageBox, useI18n } from '../../../base';
import type { MessageBoxHandle } from '../../../base';

interface AutoPlayFailedEvent {
  resume?: () => void;
}

/**
 * Browser autoplay policy blocks remote audio until a gesture. The engine reports
 * that once per stream; one dialog resumes every pending callback.
 * Subscribe once the engine exists. The event does not depend on the room record.
 */
export function useAutoPlayDialog() {
  const cloud = TRTCCloud.getTRTCShareInstance({}) as TRTCCloud & RTCEvents;
  const { t } = useI18n('education');
  const pendingResumes = new Set<() => void>();
  let showing = false;
  let box: MessageBoxHandle | null = null;

  function onAutoPlayFailed(event?: AutoPlayFailedEvent) {
    if (event?.resume) {
      pendingResumes.add(event.resume);
    }
    if (showing) {
      return;
    }
    showing = true;
    box = TUIMessageBox.alert({
      title: t('RoomNotifications.AudioPlaybackFailedTitle'),
      message: t('RoomNotifications.AudioPlaybackFailed'),
      confirmText: t('RoomNotifications.AudioPlaybackContinue'),
      closable: false,
      closeOnOverlay: false,
      callback: (action) => {
        showing = false;
        box = null;
        if (action === 'confirm') {
          pendingResumes.forEach(resume => resume());
        }
        pendingResumes.clear();
      },
    });
  }

  cloud.on('onAutoPlayFailed', onAutoPlayFailed);
  onScopeDispose(() => {
    cloud.off('onAutoPlayFailed', onAutoPlayFailed);
    box?.close();
    box = null;
    pendingResumes.clear();
  });
}
