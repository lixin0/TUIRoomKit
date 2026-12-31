import type { ComputedRef, InjectionKey, Ref } from 'vue';

export interface TabPaneItem {
  value: string;
  label: Ref<string>;
}

export interface TabsContext {
  modelValue: ComputedRef<string>;
  extraTarget: Ref<HTMLElement | null>;
  register: (pane: TabPaneItem) => void;
  unregister: (value: string) => void;
}

export const tabsKey: InjectionKey<TabsContext> = Symbol('TUITabs');
