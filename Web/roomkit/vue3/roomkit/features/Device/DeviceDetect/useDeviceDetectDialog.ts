import { ref } from 'vue';
import { useDeviceStore, useRoomParticipantStore, useRoomStore } from 'tuikit-atomicx-vue3/room';

/**
 * The class is already joined, so remote streams play under the dialog.
 * Local camera and microphone stay on the device-test path until confirm.
 */
export function useDeviceDetectDialog(
  leave: () => void,
  options: { keepOpenOnLeave?: boolean } = {},
) {
  /** Open from mount: the joined scene must never peek out before the dialog. */
  const deviceCheckOpen = ref(true);
  const settled = ref(false);
  const { currentRoom } = useRoomStore();
  const { unmuteMicrophone } = useRoomParticipantStore();
  const {
    isCameraTesting,
    isMicrophoneTesting,
    stopCameraTest,
    stopMicrophoneTest,
    openLocalCamera,
    openLocalMicrophone,
  } = useDeviceStore();

  async function confirmDeviceCheck() {
    if (settled.value) {
      return;
    }
    settled.value = true;
    const cameraOn = isCameraTesting.value;
    const micOn = isMicrophoneTesting.value;
    if (cameraOn) {
      await stopCameraTest().catch(() => {});
    }
    if (micOn) {
      await stopMicrophoneTest().catch(() => {});
    }
    deviceCheckOpen.value = false;
    if (!currentRoom.value) {
      return;
    }
    if (cameraOn) {
      await openLocalCamera().catch(error => console.error('Failed to open camera:', error));
    }
    if (micOn) {
      try {
        await openLocalMicrophone();
        await unmuteMicrophone();
      } catch (error) {
        console.error('Failed to open microphone:', error);
      }
    }
  }

  function onDeviceCheckOpenChange(open: boolean) {
    if (settled.value) {
      return;
    }
    if (open) {
      deviceCheckOpen.value = true;
      return;
    }
    settled.value = true;
    /* Fullscreen lobbies keep the dialog (and its cover) up until the scene
       unmounts, so the in-room view never flashes on the way back. */
    if (!options.keepOpenOnLeave) {
      deviceCheckOpen.value = false;
    }
    leave();
  }

  return {
    deviceCheckOpen,
    confirmDeviceCheck,
    onDeviceCheckOpenChange,
  };
}
