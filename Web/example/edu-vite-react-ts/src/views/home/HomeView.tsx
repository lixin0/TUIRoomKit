import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LoginStatus, useLoginStore } from 'tuikit-atomicx-react/room';
import { DeviceDetect, PreClassView, RoomKitEvent, RoomKitManager, RoomKitProvider, RoomKitScene } from '@tencentcloud/roomkit-web-react';
import type { CoursewareItem, DeviceDetectEnterPreference } from '@tencentcloud/roomkit-web-react';
import { clearAutoLoginRecord } from '../../features/Login/hooks/useLoginSession';
import { forgetResumeRoom, rememberResumeRoom, switchClassRole, useLobbyState } from './lobbyState';
import './HomeView.scss';

const coursewareBase = 'https://web.sdk.qcloud.com/hybrid/room/courseware/';

const coursewareList: CoursewareItem[] = [
  { coursewareID: 'math', url: `${coursewareBase}math.pdf`, name: '椭圆的数学奥秘.pdf', totalPageCount: 9 },
  { coursewareID: 'math-static', url: `${coursewareBase}math-static.pptx`, name: '数学静态课件-认识图形.pptx', totalPageCount: 10 },
  { coursewareID: 'english-dynamic', url: `${coursewareBase}english-dynamic.pptx`, name: '英语动态课件-Animals.pptx', totalPageCount: 10 },
];

function readCredentials() {
  const user = JSON.parse(sessionStorage.getItem('tuiRoom-userInfo') || '{}');
  return { sdkAppID: user.SDKAppID, userID: user.userID, userSig: user.userSig };
}

export function HomeView() {
  const [credentials] = useState(readCredentials);
  const navigate = useNavigate();
  const { login, logout: logoutUser, loginStatus } = useLoginStore();
  const roomContainer = useRef<HTMLDivElement>(null);
  const [showClass, setShowClass] = useState(false);
  const manager = useRef<RoomKitManager | null>(null);
  const { role, resumeRoomID } = useLobbyState();

  /* Pre-join device check: `onJoin` from the lobby only opens this page;
     joinRoom runs when the page emits `onEnter`. */
  const [precheckRoomID, setPrecheckRoomID] = useState('');

  function enterFromLobby(roomID: string) {
    setPrecheckRoomID(roomID);
  }

  function closeClassroom() {
    forgetResumeRoom();
    setShowClass(false);
    setPrecheckRoomID('');
  }

  /** The classroom container must be visible while the join runs its loading view. */
  async function enterFromPrecheck(preference: DeviceDetectEnterPreference) {
    const roomKitManager = manager.current;
    if (!roomKitManager || !roomContainer.current) return;
    const roomID = precheckRoomID;
    setShowClass(true);
    setPrecheckRoomID('');
    roomKitManager.setCoursewareList(coursewareList);
    try {
      await roomKitManager.join(roomID, {
        scene: RoomKitScene.education,
        container: { appendTo: roomContainer.current },
        autoOpenCamera: preference.preferCameraOn,
        autoOpenMicrophone: preference.preferMicrophoneOn,
      });
    } catch (error) {
      if (manager.current === roomKitManager) closeClassroom();
      console.error('[Home] Failed to enter the class:', error);
      return;
    }
    if (manager.current === roomKitManager) rememberResumeRoom(roomID);
  }

  async function logout() {
    sessionStorage.removeItem('tuiRoom-userInfo');
    clearAutoLoginRecord();
    forgetResumeRoom();
    await logoutUser().catch(() => {});
    navigate('/login', { replace: true });
  }

  useEffect(() => {
    const roomKitManager = RoomKitManager.getInstance(credentials);
    manager.current = roomKitManager;
    roomKitManager.subscribeEvent(RoomKitEvent.onRoomExited, closeClassroom);
    if (loginStatus !== LoginStatus.LOGINED) {
      login(credentials).catch(error => console.error('[Home] Failed to log in:', error));
    }
    return () => {
      roomKitManager.unsubscribeEvent(RoomKitEvent.onRoomExited, closeClassroom);
      manager.current = null;
      RoomKitManager.destroyInstance().catch(error => console.error('[Home] Failed to destroy RoomKitManager:', error));
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <RoomKitProvider className="home-host" scene="education">
      <div className="home-view">
        {!showClass && (
          <PreClassView
            className="home-preclass"
            role={role}
            resumeRoomID={resumeRoomID}
            onJoin={enterFromLobby}
            onLogout={logout}
            onRoleChange={switchClassRole}
            onResumeDismiss={forgetResumeRoom}
          />
        )}
        <div
          ref={roomContainer}
          className="home-classroom"
          style={{ display: showClass ? undefined : 'none' }}
        />
        {precheckRoomID && (
          <DeviceDetect
            roomID={precheckRoomID}
            onClose={() => setPrecheckRoomID('')}
            onEnter={enterFromPrecheck}
          />
        )}
      </div>
    </RoomKitProvider>
  );
}

export default HomeView;
