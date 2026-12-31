import { useEffect, useRef } from 'react';
import {
  DeviceType,
  RoomParticipantEvent,
  RoomType,
  useLoginStore,
  useRoomParticipantStore,
  useRoomStore,
} from 'tuikit-atomicx-react/room';
import type { DeviceRequestInfo, RoomUser } from 'tuikit-atomicx-react/room';
import { TUIMessageBox, TUIToast } from '../../../../base';
import type { MessageBoxHandle } from '../../../../base/components/MessageBox';
import { t } from '../../../../i18n';
import { useRecordingNotice } from '../../../../features/Recording/useRecordingNotice';
import { useRoomExit } from './useRoomExit';

/**
 * Show the same remote-side room tips as the legacy Vue RoomKit hook.
 * Wait for a roomID before subscribing to participant events so RoomKit
 * entry does not act on participant state too early.
 */
export function useRoomTips(options: { onLeave: () => void }) {
  const { currentRoom } = useRoomStore();
  const { leaveRoom } = useRoomExit();

  // Outside the roomID gate on purpose: recording events come from room state rather
  // than participant state, and someone joining a room that already records is told
  // through an event the SDK replays before the room record lands.
  // Same wrap as vue-next: leaving the room happens here, consumers only observe.
  useRecordingNotice({
    onLeave: async () => {
      await leaveRoom();
      options.onLeave();
    },
  });

  const roomID = currentRoom?.roomID;
  const {
    localParticipant,
    disableUserMessage,
    acceptOpenDeviceInvitation,
    declineOpenDeviceInvitation,
    subscribeEvent,
    unsubscribeEvent,
  } = useRoomParticipantStore();
  const { loginUserInfo } = useLoginStore();

  // Event handlers outlive the render that bound them; they read the latest state here.
  const latestRef = useRef({ currentRoom, localParticipant, loginUserInfo });
  latestRef.current = { currentRoom, localParticipant, loginUserInfo };

  useEffect(() => {
    if (!roomID) {
      return undefined;
    }

    async function onOwnerChanged({ newOwner }: { newOwner: RoomUser }) {
      if (newOwner.userID === latestRef.current.localParticipant?.userID) {
        TUIToast.info(t('RoomNotifications.BecomeOwner'));
      }
      if (latestRef.current.localParticipant?.isMessageDisabled) {
        await disableUserMessage({
          userID: newOwner.userID,
          disable: false,
        });
      }
    }

    function onAdminSet({ userInfo }: { userInfo: RoomUser }) {
      if (userInfo.userID === latestRef.current.localParticipant?.userID) {
        TUIToast.info(t('RoomNotifications.BecomeAdmin'));
      }
    }

    function onAdminRevoked({ userInfo }: { userInfo: RoomUser }) {
      if (userInfo.userID === latestRef.current.localParticipant?.userID) {
        TUIToast.info(t('RoomNotifications.AdminRevoked'));
      }
    }

    function onParticipantDeviceClosed({ device, operator }: { device: DeviceType; operator: RoomUser }) {
      const operatorName = operator.userName || operator.userID;
      if (device === DeviceType.Microphone) {
        TUIToast.warning(t('RoomNotifications.MicrophoneClosed', { operatorName }));
      }
      if (device === DeviceType.Camera) {
        TUIToast.warning(t('RoomNotifications.CameraClosed', { operatorName }));
      }
      if (device === DeviceType.ScreenShare) {
        TUIToast.warning(t('RoomNotifications.ScreenShareClosed', { operatorName }));
      }
    }

    function onParticipantMessageMuted({ disable: muted }: { disable: boolean; operator: RoomUser }) {
      TUIToast({
        type: muted ? 'warning' : 'info',
        message: muted
          ? t('RoomNotifications.MessageMuted')
          : t('RoomNotifications.MessageUnmuted'),
      });
    }

    function onAllDevicesDisabled({ device, disable, operator }: { device: DeviceType; disable: boolean; operator: RoomUser }) {
      if (operator.userID === latestRef.current.loginUserInfo?.userID) {
        return;
      }
      switch (device) {
        case DeviceType.Microphone:
          TUIToast({
            type: disable ? 'warning' : 'info',
            message: disable
              ? t('RoomNotifications.AllMicrophonesDisabled')
              : t('RoomNotifications.AllMicrophonesEnabled'),
          });
          break;
        case DeviceType.Camera:
          TUIToast({
            type: disable ? 'warning' : 'info',
            message: disable
              ? t('RoomNotifications.AllCamerasDisabled')
              : t('RoomNotifications.AllCamerasEnabled'),
          });
          break;
        case DeviceType.ScreenShare:
          TUIToast({
            type: disable ? 'warning' : 'info',
            message: disable
              ? t('RoomNotifications.AllScreenSharesDisabled')
              : t('RoomNotifications.AllScreenSharesEnabled'),
          });
          break;
        default:
          break;
      }
    }

    function onAllMessagesDisabled({ disable, operator }: { disable: boolean; operator: RoomUser }) {
      if (operator.userID === latestRef.current.loginUserInfo?.userID) {
        return;
      }
      TUIToast({
        type: disable ? 'warning' : 'info',
        message: disable
          ? t('RoomNotifications.AllMessagesDisabled')
          : t('RoomNotifications.AllMessagesEnabled'),
      });
    }

    const messageBoxMap = new Map<string, MessageBoxHandle>();

    function onDeviceInvitationReceived({ invitation }: { invitation: DeviceRequestInfo }) {
      const { device: deviceType, senderUserID, senderNameCard, senderUserName } = invitation;
      const senderName = senderNameCard || senderUserName || senderUserID;
      let content = '';
      let confirmText = '';
      switch (deviceType) {
        case DeviceType.Microphone:
          content = t('RoomNotifications.MicrophoneInvitationReceived', { senderName });
          confirmText = t('RoomNotifications.OpenMicrophone');
          break;
        case DeviceType.Camera:
          content = t('RoomNotifications.CameraInvitationReceived', { senderName });
          confirmText = t('RoomNotifications.OpenCamera');
          break;
        case DeviceType.ScreenShare:
          content = t('RoomNotifications.ScreenShareInvitationReceived', { senderName });
          confirmText = t('RoomNotifications.OpenScreenShare');
          break;
        default:
          break;
      }
      const invitationKey = `${deviceType}-${senderUserID}`;
      messageBoxMap.get(invitationKey)?.close();
      const messageBox = TUIMessageBox.confirm({
        title: t('RoomCommon.Notification'),
        message: content,
        closable: false,
        confirmText,
        cancelText: t('RoomNotifications.KeepOff'),
      });
      messageBoxMap.set(invitationKey, messageBox);
      void messageBox.then((confirmed) => {
        if (messageBoxMap.get(invitationKey) !== messageBox) {
          return;
        }
        messageBoxMap.delete(invitationKey);
        const respond = confirmed ? acceptOpenDeviceInvitation : declineOpenDeviceInvitation;
        return respond({ device: deviceType, userID: senderUserID });
      }).catch(error => console.error('[RoomKit] Device invitation failed:', error));
    }

    function onDeviceRequestRejected({ request }: { request: DeviceRequestInfo }) {
      const { device: deviceType } = request;
      if (latestRef.current.currentRoom?.roomType === RoomType.Webinar) {
        TUIToast.warning(t('RoomNotifications.RaiseHandsRequestRejected'));
        return;
      }
      switch (deviceType) {
        case DeviceType.Microphone:
          TUIToast.warning(t('RoomNotifications.DeviceRequestRejected', {
            deviceType: t('RoomNotifications.Microphone'),
          }));
          break;
        case DeviceType.Camera:
          TUIToast.warning(t('RoomNotifications.DeviceRequestRejected', {
            deviceType: t('RoomNotifications.Camera'),
          }));
          break;
        case DeviceType.ScreenShare:
          TUIToast.warning(t('RoomNotifications.DeviceRequestRejected', {
            deviceType: t('RoomNotifications.ScreenShare'),
          }));
          break;
        default:
          break;
      }
    }

    function closeInvitationBox(invitation: DeviceRequestInfo) {
      const invitationKey = `${invitation.device}-${invitation.senderUserID}`;
      const messageBox = messageBoxMap.get(invitationKey);
      if (messageBox) {
        messageBoxMap.delete(invitationKey);
        messageBox.close();
      }
    }

    function onDeviceInvitationCancelled({ invitation }: { invitation: DeviceRequestInfo }) {
      closeInvitationBox(invitation);
    }

    function onDeviceInvitationTimeout({ invitation }: { invitation: DeviceRequestInfo }) {
      closeInvitationBox(invitation);
    }

    function onAudiencePromotedToParticipant({ userInfo }: { userInfo: RoomUser }) {
      if (userInfo.userID === latestRef.current.localParticipant?.userID) {
        TUIToast.info(t('RoomNotifications.YouArePromotedToParticipant'));
        return;
      }
      TUIToast.info(t('RoomNotifications.AudiencePromotedToParticipant', {
        userName: userInfo.userName || userInfo.userID,
      }));
    }

    function onParticipantDemotedToAudience(_payload: { userInfo: RoomUser }) {
      // Legacy Vue RoomKit keeps this handler empty; do not invent a tip.
    }

    subscribeEvent(RoomParticipantEvent.onOwnerChanged, onOwnerChanged);
    subscribeEvent(RoomParticipantEvent.onAdminSet, onAdminSet);
    subscribeEvent(RoomParticipantEvent.onAdminRevoked, onAdminRevoked);
    subscribeEvent(RoomParticipantEvent.onParticipantDeviceClosed, onParticipantDeviceClosed);
    subscribeEvent(RoomParticipantEvent.onUserMessageDisabled, onParticipantMessageMuted);
    subscribeEvent(RoomParticipantEvent.onAllDevicesDisabled, onAllDevicesDisabled);
    subscribeEvent(RoomParticipantEvent.onAllMessagesDisabled, onAllMessagesDisabled);
    subscribeEvent(RoomParticipantEvent.onDeviceInvitationReceived, onDeviceInvitationReceived);
    subscribeEvent(RoomParticipantEvent.onDeviceRequestRejected, onDeviceRequestRejected);
    subscribeEvent(RoomParticipantEvent.onDeviceInvitationCancelled, onDeviceInvitationCancelled);
    subscribeEvent(RoomParticipantEvent.onDeviceInvitationTimeout, onDeviceInvitationTimeout);
    subscribeEvent(RoomParticipantEvent.onAudiencePromotedToParticipant, onAudiencePromotedToParticipant);
    subscribeEvent(RoomParticipantEvent.onParticipantDemotedToAudience, onParticipantDemotedToAudience);

    return () => {
      unsubscribeEvent(RoomParticipantEvent.onOwnerChanged, onOwnerChanged);
      unsubscribeEvent(RoomParticipantEvent.onAdminSet, onAdminSet);
      unsubscribeEvent(RoomParticipantEvent.onAdminRevoked, onAdminRevoked);
      unsubscribeEvent(RoomParticipantEvent.onParticipantDeviceClosed, onParticipantDeviceClosed);
      unsubscribeEvent(RoomParticipantEvent.onUserMessageDisabled, onParticipantMessageMuted);
      unsubscribeEvent(RoomParticipantEvent.onAllDevicesDisabled, onAllDevicesDisabled);
      unsubscribeEvent(RoomParticipantEvent.onAllMessagesDisabled, onAllMessagesDisabled);
      unsubscribeEvent(RoomParticipantEvent.onDeviceInvitationReceived, onDeviceInvitationReceived);
      unsubscribeEvent(RoomParticipantEvent.onDeviceRequestRejected, onDeviceRequestRejected);
      unsubscribeEvent(RoomParticipantEvent.onDeviceInvitationCancelled, onDeviceInvitationCancelled);
      unsubscribeEvent(RoomParticipantEvent.onDeviceInvitationTimeout, onDeviceInvitationTimeout);
      unsubscribeEvent(RoomParticipantEvent.onAudiencePromotedToParticipant, onAudiencePromotedToParticipant);
      unsubscribeEvent(RoomParticipantEvent.onParticipantDemotedToAudience, onParticipantDemotedToAudience);
      messageBoxMap.forEach(box => box.close());
      messageBoxMap.clear();
    };
  }, [roomID]);
}
