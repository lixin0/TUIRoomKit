import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DeviceStatus,
  useDeviceStore,
  useLoginStore,
  useRoomParticipantStore,
  useRoomStore,
} from 'tuikit-atomicx-react/room';
import type { RoomParticipant } from 'tuikit-atomicx-react/room';
import { TUIToast, t } from '../../base';
import { participantDisplayName } from '../Participants/participantData';
import { useParticipantMetaData, useWriteParticipantMetaData } from '../Participants/participantMetaData';
import {
  HAND_HOLD_SECONDS,
  MAX_STUDENT_STAGE_SEATS,
  StageCode,
  useClassroomProtocol,
} from './classroomProtocol';

export function useEduSmallClassStage(enabled: boolean) {
  const { currentRoom } = useRoomStore();
  const { participantList, localParticipant, muteMicrophone } = useRoomParticipantStore();
  const { loginUserInfo } = useLoginStore();
  const { closeLocalCamera, cameraStatus } = useDeviceStore();
  const readMetaData = useParticipantMetaData();
  const writeParticipantMetaData = useWriteParticipantMetaData();
  const { getStageCode, writeStage } = useClassroomProtocol();

  const teacherId = currentRoom?.roomOwner?.userID ?? '';
  const isTeacher = !!teacherId && teacherId === loginUserInfo?.userID;
  const isMicOn = localParticipant?.microphoneStatus === DeviceStatus.On;
  const stageChangedBySelfRef = useRef(false);

  const members = useMemo(() => {
    const list = participantList.map(item => (
      localParticipant && item.userID === localParticipant.userID ? localParticipant : item
    ));
    return localParticipant && !list.some(item => item.userID === localParticipant.userID)
      ? [...list, localParticipant]
      : list;
  }, [localParticipant, participantList]);

  const teacher = enabled ? members.find(item => item.userID === teacherId) : undefined;

  const students = useMemo(() => (
    enabled
      ? members.filter(item => item.userID && item.userID !== teacherId)
      : []
  ), [enabled, members, teacherId]);

  // Hand-up user ids in the order the teacher heard them; the first snapshot follows participantList.
  const handUpUserIdSetRef = useRef(new Set<string>());

  const handUpList = useMemo((): RoomParticipant[] => {
    const set = handUpUserIdSetRef.current;
    if (!enabled || !isTeacher) {
      set.clear();
      return [];
    }
    const handupStudentMap = new Map<string, RoomParticipant>(
      students
        .filter((student: RoomParticipant) => getStageCode(student) === StageCode.HandUp)
        .map((student: RoomParticipant) => [student.userID, student]),
    );
    for (const id of set) {
      if (!handupStudentMap.has(id)) set.delete(id);
    }
    for (const id of handupStudentMap.keys()) set.add(id);
    return [...set].map(id => handupStudentMap.get(id)!);
  }, [enabled, isTeacher, students, readMetaData]);

  const stagedStudents = useMemo((): RoomParticipant[] => (
    students.filter((participant: RoomParticipant) => getStageCode(participant) === StageCode.Staged)
  ), [students, readMetaData]);

  const localStage: StageCode = getStageCode(localParticipant || undefined);
  const hasFreeStageSeat = stagedStudents.length < MAX_STUDENT_STAGE_SEATS;
  const canUseLocalDevices = !enabled || isTeacher || localStage === StageCode.Staged;
  const autoStage = teacher ? readMetaData(teacher).autoStage === '1' : false;
  const [localHandUpTime, setLocalHandUpTime] = useState(0);
  const localHandUpTimeRef = useRef(0);
  localHandUpTimeRef.current = localHandUpTime;

  async function setSelfOffStage(): Promise<boolean> {
    if (!localParticipant) return false;
    stageChangedBySelfRef.current = true;
    const ok = await writeStage(localParticipant, StageCode.OffStage);
    if (!ok) stageChangedBySelfRef.current = false;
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
    if (isMicOn) muteMicrophone();
    if (cameraStatus === DeviceStatus.On) closeLocalCamera();
  }

  const latestRef = useRef({
    localStage,
    setSelfOffStage,
    closeSelfDevice,
    writeStage,
    nextHandUp: handUpList[0],
  });
  latestRef.current = {
    localStage,
    setSelfOffStage,
    closeSelfDevice,
    writeStage,
    nextHandUp: handUpList[0],
  };

  const isLocalHandUp = enabled && !isTeacher && localStage === StageCode.HandUp;
  const prevHandUpRef = useRef<boolean | undefined>(undefined);
  useEffect(() => {
    const previous = prevHandUpRef.current;
    prevHandUpRef.current = isLocalHandUp;
    if (!isLocalHandUp) {
      localHandUpTimeRef.current = 0;
      setLocalHandUpTime(0);
      return undefined;
    }
    if (previous === undefined) return undefined;
    localHandUpTimeRef.current = HAND_HOLD_SECONDS;
    setLocalHandUpTime(HAND_HOLD_SECONDS);
    const interval = window.setInterval(() => {
      if (!localHandUpTimeRef.current) return;
      const next = localHandUpTimeRef.current - 1;
      localHandUpTimeRef.current = next;
      setLocalHandUpTime(next);
      if (next > 0 || latestRef.current.localStage !== StageCode.HandUp) return;
      void latestRef.current.setSelfOffStage().then((ok) => {
        if (ok) TUIToast.success(t('Education.Toast.HandExpired'));
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isLocalHandUp]);

  const shouldCloseDevice = Boolean(localParticipant)
    && !canUseLocalDevices
    && (isMicOn || cameraStatus === DeviceStatus.On);
  useEffect(() => {
    if (shouldCloseDevice) latestRef.current.closeSelfDevice();
  }, [shouldCloseDevice]);

  const trackedStage = enabled && localParticipant ? localStage : undefined;
  const prevStageRef = useRef<StageCode | undefined>(trackedStage);
  useEffect(() => {
    const previous = prevStageRef.current;
    if (trackedStage === previous) return;
    prevStageRef.current = trackedStage;
    const now = trackedStage;
    const leftStage = previous === StageCode.Staged && now !== undefined && now !== StageCode.Staged;
    const enteredStage = now === StageCode.Staged && previous !== undefined && previous !== StageCode.Staged;
    if (!isTeacher && (leftStage || enteredStage)) {
      latestRef.current.closeSelfDevice();
    }
    if (now !== undefined && previous !== undefined && !isTeacher) {
      const actor = { operatorName: t('Education.Teacher') };
      if (leftStage) {
        if (!stageChangedBySelfRef.current) TUIToast.info(t('Education.Toast.UnstagedSelf', actor));
      } else if (now === StageCode.Staged) {
        TUIToast.success(t('Education.Toast.StagedSelf', actor));
      } else if (previous === StageCode.HandUp && now === StageCode.OffStage && !stageChangedBySelfRef.current) {
        TUIToast.info(t('Education.Toast.HandLowered', actor));
      }
    }
    stageChangedBySelfRef.current = false;
  }, [trackedStage, isTeacher]);

  async function toggleHandUp(): Promise<void> {
    if (localStage === StageCode.HandUp) {
      const remaining = localHandUpTimeRef.current;
      localHandUpTimeRef.current = 0;
      setLocalHandUpTime(0);
      if (await setSelfOffStage()) {
        TUIToast.success(t('Education.Toast.HandCancelled'));
      } else {
        localHandUpTimeRef.current = remaining;
        setLocalHandUpTime(remaining);
      }
      return;
    }
    if (localParticipant && localStage === StageCode.OffStage && await writeStage(localParticipant, StageCode.HandUp)) {
      TUIToast.success(t('Education.Toast.HandUp'));
    }
  }

  async function toggleDownStage(): Promise<void> {
    if (localStage !== StageCode.Staged) return;
    if (await setSelfOffStage()) {
      TUIToast.success(t('Education.Toast.SelfStepDown'));
    }
  }

  async function moveStudentOnStage(participant: RoomParticipant): Promise<void> {
    if (!hasFreeStageSeat) {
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
    if (await setAllOffStage(handUpList)) {
      TUIToast.success(t('Education.Toast.HandsCleared'));
    }
  }

  async function removeAllStage(): Promise<void> {
    if (await setAllOffStage(stagedStudents)) {
      TUIToast.success(t('Education.Toast.AllDown'));
    }
  }

  async function toggleAutoStage(): Promise<void> {
    if (!teacher) return;
    await writeParticipantMetaData(
      teacher.userID,
      { autoStage: autoStage ? '0' : '1' },
      'Participants.ActionFailure.failed',
    );
  }

  // Promote one hand at a time so each write checks live stage capacity after engine sync.
  const autoStageUserId = enabled && isTeacher && autoStage && hasFreeStageSeat
    ? handUpList[0]?.userID ?? ''
    : '';
  useEffect(() => {
    if (!autoStageUserId) return;
    const next = latestRef.current.nextHandUp;
    if (next?.userID === autoStageUserId) {
      void latestRef.current.writeStage(next, StageCode.Staged);
    }
  }, [autoStageUserId]);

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
