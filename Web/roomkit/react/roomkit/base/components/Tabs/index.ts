import TUITabs from './Tabs';
import { TUITabPane } from './TabPane';
import { TUITabExtra } from './TabExtra';

const TabsWithParts = TUITabs as typeof TUITabs & { Pane: typeof TUITabPane; Extra: typeof TUITabExtra };
TabsWithParts.Pane = TUITabPane;
TabsWithParts.Extra = TUITabExtra;

export { TabsWithParts as TUITabs, TUITabPane, TUITabExtra };
export default TabsWithParts;
