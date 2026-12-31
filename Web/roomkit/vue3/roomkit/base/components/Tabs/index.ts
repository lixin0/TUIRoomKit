import Tabs from './Tabs.vue';
import TabPane from './TabPane.vue';
import TabExtra from './TabExtra.vue';

const TabsWithParts = Tabs as typeof Tabs & { Pane: typeof TabPane; Extra: typeof TabExtra };
TabsWithParts.Pane = TabPane;
TabsWithParts.Extra = TabExtra;

export { TabsWithParts as TUITabs, TabPane as TUITabPane, TabExtra as TUITabExtra };
export default TabsWithParts;
