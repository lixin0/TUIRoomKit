import LibGenerateTestUserSig from './lib-generate-test-usersig-es.min';

const DEFAULT_EXPIRE_TIME = 604800;

export interface GenTestUserSigParams {
  userID: string;
  sdkAppID: number;
  secretKey: string;
  expireTime?: number;
}

export interface GenTestUserSigResult {
  sdkAppID: number;
  userID: string;
  userSig: string;
}

/**
 * Generate UserSig locally for development debugging only.
 * Do not use secretKey in client-side code in production.
 */
export function genTestUserSig({
  userID,
  sdkAppID,
  secretKey,
  expireTime = DEFAULT_EXPIRE_TIME,
}: GenTestUserSigParams): GenTestUserSigResult {
  const generator = new LibGenerateTestUserSig(sdkAppID, secretKey, expireTime);
  const userSig = generator.genTestUserSig(userID);

  return {
    sdkAppID,
    userID,
    userSig,
  };
}

export default genTestUserSig;
