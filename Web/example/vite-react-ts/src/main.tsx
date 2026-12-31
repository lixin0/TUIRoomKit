import ReactDOM from 'react-dom/client';
import TRTCCloud from 'trtc-cloud-js-sdk';
import { enResource, zhResource } from './i18n';

// Deploy the assets directory of the trtc-sdk-v5 npm package and set its URL here.
const TRTC_SDK_ASSETS_PATH = '';

TRTCCloud.callExperimentalAPI(JSON.stringify({
  api: 'enableSEI',
  params: { enable: true },
}));

TRTCCloud.callExperimentalAPI(JSON.stringify({
  api: 'setAssetsPath',
  params: { assetsPath: TRTC_SDK_ASSETS_PATH },
}));

const [
  { i18n, setUIConfig },
  { default: Router },
  { default: App, THEME_STORAGE_KEY },
] = await Promise.all([
  import('@tencentcloud/roomkit-web-react'),
  import('./router/index'),
  import('@/App'),
]);

// RoomKit's i18n is an i18next instance; app copy goes into its base 'translation' namespace.
i18n.addResourceBundle('en-US', 'translation', enResource, true, true);
i18n.addResourceBundle('zh-CN', 'translation', zhResource, true, true);

// Language and theme persistence is the demo's job; RoomKit only reports changes.
// Theme changes are written back in App, which can subscribe through useUIConfig.
const LANGUAGE_STORAGE_KEY = 'tuiRoom-language';
const storedLanguage = localStorage.getItem(LANGUAGE_STORAGE_KEY);
if (storedLanguage === 'zh-CN' || storedLanguage === 'en-US') {
  setUIConfig({ language: storedLanguage });
}
i18n.on('languageChanged', (language: string) => {
  localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
});

const storedTheme = localStorage.getItem(THEME_STORAGE_KEY);
if (storedTheme === 'light' || storedTheme === 'dark') {
  setUIConfig({ theme: storedTheme });
}

ReactDOM.createRoot(document.getElementById('app')!).render(
  <Router>
    <App />
  </Router>,
);
