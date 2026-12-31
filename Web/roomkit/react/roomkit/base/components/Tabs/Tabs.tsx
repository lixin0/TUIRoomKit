import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { TabPaneItem, TabsContextValue } from './types';
import './index.scss';

export const TabsContext = createContext<TabsContextValue | null>(null);

export function useTabsContext() {
  return useContext(TabsContext);
}

export interface TUITabsProps {
  modelValue: string;
  size?: 'md' | 'lg';
  extraSlot?: ReactNode;
  children?: ReactNode;
  className?: string;
  onUpdateModelValue?: (value: string) => void;
}

export function TUITabs(props: TUITabsProps) {
  const { modelValue, size = 'md', extraSlot, children, className, onUpdateModelValue } = props;
  const [panes, setPanes] = useState<TabPaneItem[]>([]);
  const extraRef = useRef<HTMLDivElement | null>(null);
  const [extraTarget, setExtraTarget] = useState<HTMLElement | null>(null);

  const register = useCallback((pane: TabPaneItem) => {
    setPanes((current) => {
      const index = current.findIndex(item => item.value === pane.value);
      if (index >= 0) {
        return current.map((item, i) => (i === index ? pane : item));
      }
      return [...current, pane];
    });
  }, []);

  const unregister = useCallback((value: string) => {
    setPanes(current => current.filter(item => item.value !== value));
  }, []);

  const context = useMemo<TabsContextValue>(() => ({
    modelValue,
    extraTarget,
    register,
    unregister,
  }), [modelValue, extraTarget, register, unregister]);

  function select(value: string) {
    if (value !== modelValue) {
      onUpdateModelValue?.(value);
    }
  }

  return (
    <TabsContext.Provider value={context}>
      <div className={['rk-tabs', `rk-tabs-${size}`, className].filter(Boolean).join(' ')}>
        <div className="rk-tabs-header">
          <div className="rk-tabs-list" role="tablist">
            {panes.map(pane => (
              <button
                key={pane.value}
                type="button"
                role="tab"
                className={['rk-tabs-item', pane.value === modelValue ? 'is-active' : ''].filter(Boolean).join(' ')}
                aria-selected={pane.value === modelValue}
                onClick={() => select(pane.value)}
              >
                {pane.label}
              </button>
            ))}
          </div>
          <div
            ref={(node) => {
              extraRef.current = node;
              setExtraTarget(node);
            }}
            className="rk-tabs-extra"
          >
            {extraSlot}
          </div>
        </div>
        <div className="rk-tabs-body">
          {children}
        </div>
      </div>
    </TabsContext.Provider>
  );
}

export default TUITabs;
