import { effectScope } from 'vue';
import { useRoomStore } from 'tuikit-atomicx-vue3/room';
import { isElectron } from '../../../utils/environment';
import { RoomKitScene } from '../types';

const sceneEntryMetricKeys: Record<RoomKitScene, number> = {
  [RoomKitScene.conference]: 192490,
  [RoomKitScene.education]: 192491,
};

const electronSceneEntryMetricKeys: Record<RoomKitScene, number> = {
  [RoomKitScene.conference]: 192492,
  [RoomKitScene.education]: 192493,
};

export async function reportSceneEntry(scene: RoomKitScene): Promise<void> {
  const scope = effectScope();
  try {
    const key = (isElectron ? electronSceneEntryMetricKeys : sceneEntryMetricKeys)[scene];
    const request = JSON.stringify({
      api: 'LoginModule.keyMetricsStats',
      params: { key },
    });
    await scope.run(() => useRoomStore().callExperimentalAPI(request));
  } catch (error) {
    console.warn('Report count failed:', error);
  } finally {
    scope.stop();
  }
}
