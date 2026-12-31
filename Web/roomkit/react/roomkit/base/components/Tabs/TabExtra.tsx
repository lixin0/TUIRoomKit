import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';
import { useTabsContext } from './Tabs';

export interface TUITabExtraProps {
  children?: ReactNode;
}

export function TUITabExtra(props: TUITabExtraProps) {
  const ctx = useTabsContext();
  const target = ctx?.extraTarget ?? null;
  if (!target) {
    return <>{props.children}</>;
  }
  return createPortal(props.children, target);
}

export default TUITabExtra;
