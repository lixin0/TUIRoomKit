import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { TUITabExtra } from './TabExtra';
import { useTabsContext } from './Tabs';
import './TabPane.scss';

export interface TUITabPaneProps {
  value: string;
  label: string;
  keepAlive?: boolean;
  extraSlot?: ReactNode;
  children?: ReactNode;
}

export function TUITabPane(props: TUITabPaneProps) {
  const { value, label, keepAlive = false, extraSlot, children } = props;
  const ctx = useTabsContext();
  const active = ctx?.modelValue === value;

  useEffect(() => {
    ctx?.register({ value, label });
    return () => {
      ctx?.unregister(value);
    };
  }, [ctx, value, label]);

  if (!keepAlive && !active) {
    return null;
  }

  return (
    <>
      {extraSlot && active ? <TUITabExtra>{extraSlot}</TUITabExtra> : null}
      <div
        className="rk-tab-pane"
        role="tabpanel"
        style={!keepAlive || active ? undefined : { display: 'none' }}
      >
        {children}
      </div>
    </>
  );
}

export default TUITabPane;
