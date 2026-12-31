import { useRoomKitState } from '../../../core/useRoomKitState';
import { useState } from 'react';
import { useLoginStore } from 'tuikit-atomicx-react/room';
import { RoomKitProvider } from '../../../base';
import SchedulePanel from '../../../features/Schedule/SchedulePanel/SchedulePanel';
import { scheduleRoom } from '../../../features/Schedule/scheduleActions';

interface ScheduleViewProps {
  roomID: string;
  defaultRoomName?: string;
  onClosed: () => void;
}

export default function ScheduleView({ roomID, defaultRoomName, onClosed }: ScheduleViewProps) {
  const { contactList } = useRoomKitState();
  const { loginUserInfo } = useLoginStore();
  const [open, setOpen] = useState(true);
  return (
    <RoomKitProvider cover>
      <SchedulePanel
        contactList={contactList}
        open={open}
        onUpdateOpen={setOpen}
        userName={loginUserInfo?.nickname || loginUserInfo?.userID || ''}
        defaultRoomName={defaultRoomName}
        schedule={input => scheduleRoom(input, { roomID })}
        onClosed={onClosed}
      />
    </RoomKitProvider>
  );
}
