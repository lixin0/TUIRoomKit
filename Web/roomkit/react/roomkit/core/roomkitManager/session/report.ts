import { atomicState } from '../../atomicState';
import { isElectron } from '../../../utils/environment';
import { RoomKitScene } from '../types';

const sceneEntryMetricKeys: Record<RoomKitScene, number> = {
  [RoomKitScene.conference]: 192590,
  [RoomKitScene.education]: 192591,
};

const electronSceneEntryMetricKeys: Record<RoomKitScene, number> = {
  [RoomKitScene.conference]: 192592,
  [RoomKitScene.education]: 192593,
};

export async function reportSceneEntry(scene: RoomKitScene): Promise<void> {
  try {
    const key = (isElectron ? electronSceneEntryMetricKeys : sceneEntryMetricKeys)[scene];
    const request = JSON.stringify({
      api: 'LoginModule.keyMetricsStats',
      params: { key },
    });
    await atomicState.room.callExperimentalAPI(request);
  } catch (error) {
    console.warn('Report count failed:', error);
  }
}
