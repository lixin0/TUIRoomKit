// Ambient types for Vite's build-time environment variables.
interface ImportMeta {
  readonly env: {
    /** Override SDKAppID at build time, e.g. VITE_SDKAPPID=1400xxxx npm run build */
    readonly VITE_SDKAPPID?: string;
  };
}
