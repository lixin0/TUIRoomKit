import { useEffect, useRef } from 'react';
import {
  RecordingStatus,
  ParticipantRole,
  useLoginStore,
  useRoomParticipantStore,
  useRoomStore,
} from 'tuikit-atomicx-react/room';
import { TUIMessageBox, TUIToast } from '../../../base';
import { useI18n } from '../../../i18n';
import TopbarStatusButton from '../../../layouts/TopbarStatusButton/TopbarStatusButton';
import { getRoomErrorKey } from '../../../utils/roomError';

export interface CloudRecordingStatusPCProps {
  compact?: boolean;
}

export function CloudRecordingStatusPC(props: CloudRecordingStatusPCProps) {
  const { compact } = props;
  const { t } = useI18n();
  const { currentRoom, stopRecording } = useRoomStore();
  const { loginUserInfo } = useLoginStore();
  const { localParticipant } = useRoomParticipantStore();

  const isBusyRef = useRef(false);

  const isRecording = currentRoom?.recordingInfo?.status === RecordingStatus.Recording;

  /** Same fail-closed rule as CloudRecordingButton: owner from the room record, admin from the local row. */
  const canRecord = (() => {
    const userID = loginUserInfo?.userID;
    if (!userID) {
      return false;
    }
    if (currentRoom?.roomOwner?.userID === userID) {
      return true;
    }
    return localParticipant?.role === ParticipantRole.Admin;
  })();

  const stopConfirmRef = useRef<ReturnType<typeof TUIMessageBox.confirm> | null>(null);

  /** Another host stopping the recording, or a demotion, answers the pending question for us. */
  const firstRunRef = useRef(true);
  useEffect(() => {
    if (firstRunRef.current) {
      firstRunRef.current = false;
      return;
    }
    stopConfirmRef.current?.close();
    stopConfirmRef.current = null;
  }, [isRecording, canRecord]);

  async function handleClick() {
    if (!canRecord || isBusyRef.current) {
      return;
    }
    const pending = TUIMessageBox.danger({
      title: t('CloudRecording.StopTitle'),
      message: t('CloudRecording.StopContent'),
      confirmText: t('CloudRecording.StopConfirm'),
      cancelText: t('CloudRecording.Cancel'),
    });
    stopConfirmRef.current = pending;
    const confirmed = await pending;
    if (stopConfirmRef.current === pending) {
      stopConfirmRef.current = null;
    }
    if (!confirmed) {
      return;
    }
    isBusyRef.current = true;
    try {
      await stopRecording();
      TUIToast.success(t('CloudRecording.EndTitle'));
    } catch (error) {
      console.error('[RoomKit.stopRecording] Failed to stop cloud recording:', error);
      TUIToast.error(t(getRoomErrorKey(error, { fallback: 'CloudRecording.StopError' })));
    } finally {
      isBusyRef.current = false;
    }
  }

  if (!isRecording) {
    return null;
  }

  return (
    <TopbarStatusButton
      label={t('CloudRecording.StatusLabel')}
      tone="danger"
      compact={compact}
      clickable={canRecord}
      onClick={() => {
        void handleClick();
      }}
    />
  );
}

export default CloudRecordingStatusPC;
