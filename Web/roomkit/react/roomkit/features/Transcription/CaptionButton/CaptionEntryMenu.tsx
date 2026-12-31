import { TUIDropdownItem, TUIDropdownSeparator } from '../../../base';
import { useCaptionEntryMenu } from './useCaptionEntryMenu';
import './CaptionEntryMenu.scss';

export interface CaptionEntryMenuProps {
  transcriptOpen: boolean;
}

export function CaptionEntryMenu(props: CaptionEntryMenuProps) {
  const { transcriptOpen } = props;
  const { items } = useCaptionEntryMenu(transcriptOpen, () => {});

  return (
    <div className="caption-entry-menu">
      {items.map((item, index) => (
        item.divider
          ? <TUIDropdownSeparator key={`sep-${index}`} />
          : (
            <TUIDropdownItem
              key={item.command ?? `item-${index}`}
              className="caption-entry-menu-item"
              command={item.command}
            >
              {item.icon ? <item.icon size={14} /> : null}
              <span className="caption-entry-menu-label">{item.label}</span>
            </TUIDropdownItem>
          )
      ))}
    </div>
  );
}

export default CaptionEntryMenu;
