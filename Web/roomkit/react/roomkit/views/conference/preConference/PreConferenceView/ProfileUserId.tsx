import { useEffect } from 'react';
import { TUICopyButton, TUIToast, useCopyFeedback, useI18n } from '../../../../base';
import './ProfileUserId.scss';

const COPY_KEY = 'userID';

interface ProfileUserIdProps {
  userID: string;
  /** sm: PC profile popover. lg: H5 account sheet. */
  size: 'sm' | 'lg';
  className?: string;
}

export default function ProfileUserId({ userID, size, className }: ProfileUserIdProps) {
  const { t } = useI18n();
  const { copiedKeys, isCopyFailed, copy } = useCopyFeedback(userID);
  const isCopied = copiedKeys.has(COPY_KEY);

  useEffect(() => {
    if (isCopyFailed) {
      TUIToast.error(t('RoomInfo.CopyFailed'));
    }
  }, [isCopyFailed, t]);

  return (
    <div className={['pre-user-id', `is-${size}`, className].filter(Boolean).join(' ')}>
      <span className="pre-user-id-label">UserID</span>
      <code className="pre-user-id-value" title={userID}>{userID}</code>
      <TUICopyButton
        copied={isCopied}
        size={size}
        aria-label={isCopied ? t('RoomInfo.Copied') : t('RoomInfo.Copy', { field: 'UserID' })}
        onClick={(event) => {
          event.stopPropagation();
          copy(COPY_KEY, userID);
        }}
      />
    </div>
  );
}
