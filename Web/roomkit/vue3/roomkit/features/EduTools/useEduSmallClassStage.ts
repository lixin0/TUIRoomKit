import { computed, ref, watch } from 'vue';
import type { Ref } from 'vue';
import {
  DeviceStatus,
  useDeviceStore,
  useLoginStore,
  useRoomParticipantStore,
  useRoomStore,
} from 'tuikit-atomicx-vue3/room';
import type { RoomParticipant } from 'tuikit-atomicx-vue3/room';
import { TUIToast, t } from '../../base';
import { participantDisplayName } from '../Participants/participantData';
import { writeParticipantMetaData } from '../Participants/participantMetaData';
import {
  HAND_HOLD_SECONDS,
  MAX_STUDENT_STAGE_SEATS,
  StageCode,
  getStudentStageCode,
  writeStage,
} from './classroomProtocol';

export function useEduSmallClassStage(enabled: Ref<boolean>) {
  const { currentRoom } = useRoomStore();
  const { participantList, localParticipant, muteMicrophone } = useRoomParticipantStore();
  const { loginUserInfo } = useLoginStore();
  const { closeLocalCamera, cameraStatus } = useDeviceStore();

  const teacherId = computed(() => currentRoom.value?.roomOwner?.userID ?? '');
  const isTeacher = computed(() => !!teacherId.value && teacherId.value === loginUserInfo.value?.userID);
  const isMicOn = computed(() => localParticipant.value?.microphoneStatus === DeviceStatus.On);
  let stageChangedBySelf = false;

  const members = computed(() => {
    const local = localParticipant.value;
    const list = participantList.value.map(item => (
      local && item.userID === local.userID ? local : item
    ));
    return local && !list.some(item => item.userID === local.userID) ? [...list, local] : list;
  });

  const teacher = computed(() => (
    enabled.value ? members.value.find(item => item.userID === teacherId.value) : undefined
  ));

  const students = computed(() => (
    enabled.value
      ? members.value.filter(item => item.userID && item.userID !== teacherId.value)
      : []
  ));

  // Hand-up user ids in the order the teacher heard them; the first snapshot follows participantList.
  const handUpUserIdSet = new Set<string>();

  const handUpList = computed(() => {
    if (!enabled.value || !isTeacher.value) {
      handUpUserIdSet.clear();
      return [];
    }
    const handupStudentMap = new Map(
      students.value
        .filter(student => getStudentStageCode(student) === StageCode.HandUp)
        .map(student => [student.userID, student]),
    );
    for (const id of handUpUserIdSet) {
      if (!handupStudentMap.has(id)) handUpUserIdSet.delete(id);
    }
    for (const id of handupStudentMap.keys()) handUpUserIdSet.add(id);
    return [...handUpUserIdSet].map(id => handupStudentMap.get(id)!);
  });

  const stagedStudents = computed(() => (
    students.value.filter(participant => getStudentStageCode(participant) === StageCode.Staged)
  ));

  const localStage = computed((): StageCode => getStudentStageCode(localParticipant.value || undefined));
  const hasFreeStageSeat = computed(() => stagedStudents.value.length < MAX_STUDENT_STAGE_SEATS);
  const canUseLocalDevices = computed(() => (
    !enabled.value || isTeacher.value || localStage.value === StageCode.Staged
  ));
  const autoStage = computed(() => teacher.value?.metaData?.autoStage === '1');
  const localHandUpTime = ref(0);

  async function setSelfOffStage(): Promise<boolean> {
    const local = localParticipant.value;
    if (!local) return false;
    stageChangedBySelf = true;
    const ok = await writeStage(local, StageCode.OffStage);
    if (!ok) stageChangedBySelf = false;
    return ok;
  }

  async function setAllOffStage(list: RoomParticipant[]): Promise<boolean> {
    if (!list.length) return false;
    const results = await Promise.all(
      list.map(participant => writeStage(participant, StageCode.OffStage)),
    );
    return results.some(Boolean);
  }

  function closeSelfDevice(): void {
    if (isMicOn.value) muteMicrophone();
    if (cameraStatus.value === DeviceStatus.On) closeLocalCamera();
  }

  watch(
    () => enabled.value && !isTeacher.value && localStage.value === StageCode.HandUp,
    (handUp, previous, onCleanup) => {
      if (!handUp) {
        localHandUpTime.value = 0;
        return;
      }
      if (previous === undefined) return;
      localHandUpTime.value = HAND_HOLD_SECONDS;
      const interval = window.setInterval(() => {
        if (!localHandUpTime.value) return;
        localHandUpTime.value -= 1;
        if (localHandUpTime.value > 0 || localStage.value !== StageCode.HandUp) return;
        void setSelfOffStage().then((ok) => {
          if (ok) TUIToast.success(t('Education.Toast.HandExpired'));
        });
      }, 1000);
      onCleanup(() => window.clearInterval(interval));
    },
    { immediate: true },
  );

  watch(
    () => !!localParticipant.value
      && !canUseLocalDevices.value
      && (isMicOn.value || cameraStatus.value === DeviceStatus.On),
    (shouldClose) => {
      if (shouldClose) closeSelfDevice();
    },
    { immediate: true },
  );

  watch(
    () => (enabled.value && localParticipant.value ? localStage.value : undefined),
    (now, previous) => {
      const leftStage = previous === StageCode.Staged && now !== undefined && now !== StageCode.Staged;
      const enteredStage = now === StageCode.Staged && previous !== undefined && previous !== StageCode.Staged;
      if (!isTeacher.value && (leftStage || enteredStage)) {
        closeSelfDevice();
      }
      if (now !== undefined && previous !== undefined && !isTeacher.value) {
        const actor = { operatorName: t('Education.Teacher') };
        if (leftStage) {
          if (!stageChangedBySelf) TUIToast.info(t('Education.Toast.UnstagedSelf', actor));
        } else if (now === StageCode.Staged) {
          TUIToast.success(t('Education.Toast.StagedSelf', actor));
        } else if (previous === StageCode.HandUp && now === StageCode.OffStage && !stageChangedBySelf) {
          TUIToast.info(t('Education.Toast.HandLowered', actor));
        }
      }
      stageChangedBySelf = false;
    },
  );

  async function toggleHandUp(): Promise<void> {
    if (localStage.value === StageCode.HandUp) {
      const remaining = localHandUpTime.value;
      localHandUpTime.value = 0;
      if (await setSelfOffStage()) {
        TUIToast.success(t('Education.Toast.HandCancelled'));
      } else {
        localHandUpTime.value = remaining;
      }
      return;
    }
    const local = localParticipant.value;
    if (local && localStage.value === StageCode.OffStage && await writeStage(local, StageCode.HandUp)) {
      TUIToast.success(t('Education.Toast.HandUp'));
    }
  }

  async function toggleDownStage(): Promise<void> {
    if (localStage.value !== StageCode.Staged) return;
    if (await setSelfOffStage()) {
      TUIToast.success(t('Education.Toast.SelfStepDown'));
    }
  }

  async function moveStudentOnStage(participant: RoomParticipant): Promise<void> {
    if (!hasFreeStageSeat.value) {
      TUIToast.info(t('Education.Toast.StageFull'));
      return;
    }
    if (await writeStage(participant, StageCode.Staged)) {
      TUIToast.success(t('Education.Toast.StagedTeacher', { name: participantDisplayName(participant) }));
    }
  }

  async function ignoreHandUp(participant: RoomParticipant): Promise<void> {
    await writeStage(participant, StageCode.OffStage);
  }

  async function removeStage(participant: RoomParticipant): Promise<void> {
    if (await writeStage(participant, StageCode.OffStage)) {
      TUIToast.success(t('Education.Toast.UnstagedTeacher', { name: participantDisplayName(participant) }));
    }
  }

  async function clearAllHandUp(): Promise<void> {
    if (await setAllOffStage(handUpList.value)) {
      TUIToast.success(t('Education.Toast.HandsCleared'));
    }
  }

  async function removeAllStage(): Promise<void> {
    if (await setAllOffStage(stagedStudents.value)) {
      TUIToast.success(t('Education.Toast.AllDown'));
    }
  }

  async function toggleAutoStage(): Promise<void> {
    const host = teacher.value;
    if (!host) return;
    await writeParticipantMetaData(
      host.userID,
      { autoStage: autoStage.value ? '0' : '1' },
      'Participants.ActionFailure.failed',
    );
  }

  const autoStageUserId = computed(() => (
    enabled.value && isTeacher.value && autoStage.value && hasFreeStageSeat.value
      ? handUpList.value[0]?.userID ?? ''
      : ''
  ));
  watch(autoStageUserId, (id) => {
    if (!id) return;
    const next = handUpList.value[0];
    if (next?.userID === id) void writeStage(next, StageCode.Staged);
  }, { immediate: true });

  return {
    handUpList,
    stagedStudents,
    localStage,
    localHandUpTime,
    canUseLocalDevices,
    autoStage,
    toggleHandUp,
    toggleDownStage,
    moveStudentOnStage,
    ignoreHandUp,
    removeStage,
    clearAllHandUp,
    removeAllStage,
    toggleAutoStage,
  };
}

export type EduSmallClassStage = ReturnType<typeof useEduSmallClassStage>;
