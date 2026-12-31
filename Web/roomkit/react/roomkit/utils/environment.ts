/**
 * Environment detection kept local so published bundles never depend on
 * source-only subpaths of `@tencentcloud/tuiroom-engine-js`
 * (the npm package ships no `src/` directory).
 * Semantics match the engine's `src/utils/environment.ts`.
 */
export const isElectron
  = typeof navigator !== 'undefined' && navigator?.userAgent?.toLowerCase().indexOf(' electron/') > -1;
