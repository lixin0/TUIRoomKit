import { createApp } from 'vue';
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
  { default: router },
  { default: App },
] = await Promise.all([
  import('@tencentcloud/roomkit-web-vue3'),
  import('./router/index'),
  import('@/App.vue'),
]);

// RoomKit's i18n is an i18next instance; app copy goes into its base 'translation' namespace.
i18n.addResourceBundle('en-US', 'translation', enResource, true, true);
i18n.addResourceBundle('zh-CN', 'translation', zhResource, true, true);

// Language persistence is the demo's job; RoomKit only reports changes.
const LANGUAGE_STORAGE_KEY = 'tuiRoom-language';
const storedLanguage = localStorage.getItem(LANGUAGE_STORAGE_KEY);
if (storedLanguage === 'zh-CN' || storedLanguage === 'en-US') {
  setUIConfig({ language: storedLanguage });
}
i18n.on('languageChanged', (language: string) => {
  localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
});

// The classroom only ships a dark theme.
setUIConfig({ theme: 'dark' });

const app = createApp(App);

app.use(router);
app.mount('#app');
