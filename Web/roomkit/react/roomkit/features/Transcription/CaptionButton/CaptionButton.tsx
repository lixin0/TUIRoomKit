import { useState } from 'react';
import { IconSpeechToText, TUIDropdown } from '../../../base';
import { useI18n } from '../../../i18n';
import type { OverflowBehavior } from '../../../layouts/OverflowToolbarPC/overflowItem';
import ToolbarButtonPC from '../../../layouts/ToolbarButtonPC/ToolbarButtonPC';
import CaptionEntryMenu from './CaptionEntryMenu';
import { useCaptionEntryMenu } from './useCaptionEntryMenu';

export interface CaptionButtonProps {
  transcriptOpen: boolean;
  active?: boolean;
  onToggleTranscript?: () => void;
}

export function CaptionButton(props: CaptionButtonProps) {
  const { transcriptOpen, active, onToggleTranscript } = props;
  const { t } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const menu = useCaptionEntryMenu(transcriptOpen, () => onToggleTranscript?.());

  const overflowBehavior: OverflowBehavior = {
    submenu: {
      title: t('AITools.Entry'),
      items: menu.items,
      run: menu.run,
    },
  };

  return (
    <TUIDropdown
      open={menuOpen}
      trigger="click"
      placement="top"
      offset={12}
      onUpdateOpen={setMenuOpen}
      onCommand={command => menu.run(String(command))}
      menuSlot={(
        <CaptionEntryMenu transcriptOpen={transcriptOpen} />
      )}
    >
      <ToolbarButtonPC
        label={t('AITools.Entry')}
        icon={IconSpeechToText}
        active={active ?? transcriptOpen}
        running={menu.asrOn}
        hideMenu
        overflowBehavior={overflowBehavior}
      />
    </TUIDropdown>
  );
}

export default CaptionButton;
