import type { RefObject } from 'react';

export interface TabPaneItem {
  value: string;
  label: string;
}

export interface TabsContextValue {
  modelValue: string;
  extraTarget: HTMLElement | null;
  register: (pane: TabPaneItem) => void;
  unregister: (value: string) => void;
}
