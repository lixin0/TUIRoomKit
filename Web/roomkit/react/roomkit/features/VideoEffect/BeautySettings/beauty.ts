export interface BeautyLevels {
  beautyLevel: number;
  whitenessLevel: number;
  ruddinessLevel: number;
}

export const ZERO_BEAUTY: BeautyLevels = {
  beautyLevel: 0,
  whitenessLevel: 0,
  ruddinessLevel: 0,
};

export function isBeautyEnabled(levels: BeautyLevels): boolean {
  return levels.beautyLevel > 0 || levels.whitenessLevel > 0 || levels.ruddinessLevel > 0;
}

export function clampBeautyLevel(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function normalizeBeautyLevels(levels: Partial<BeautyLevels> | undefined): BeautyLevels {
  return {
    beautyLevel: clampBeautyLevel(levels?.beautyLevel ?? 0),
    whitenessLevel: clampBeautyLevel(levels?.whitenessLevel ?? 0),
    ruddinessLevel: clampBeautyLevel(levels?.ruddinessLevel ?? 0),
  };
}

export interface BaseBeautyLevels {
  smoothLevel: number;
  whitenessLevel: number;
  ruddyLevel: number;
}

// BaseBeautyStore accepts integer levels from 0 to 9.
export function toBaseBeautyState(levels: BeautyLevels): BaseBeautyLevels {
  const { beautyLevel, whitenessLevel, ruddinessLevel } = normalizeBeautyLevels(levels);
  return {
    smoothLevel: Math.round(beautyLevel * 9 / 100),
    whitenessLevel: Math.round(whitenessLevel * 9 / 100),
    ruddyLevel: Math.round(ruddinessLevel * 9 / 100),
  };
}

export function fromBaseBeautyState(state: Partial<BaseBeautyLevels> | undefined): BeautyLevels {
  return normalizeBeautyLevels({
    beautyLevel: Math.round((state?.smoothLevel ?? 0) * 100 / 9),
    whitenessLevel: Math.round((state?.whitenessLevel ?? 0) * 100 / 9),
    ruddinessLevel: Math.round((state?.ruddyLevel ?? 0) * 100 / 9),
  });
}
