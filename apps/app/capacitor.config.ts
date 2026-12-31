import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.tokenlens.app",
  appName: "余量 TokenLens",
  webDir: "dist",
  server: { androidScheme: "https" },
  android: { allowMixedContent: true },
  plugins: {
    CapacitorHttp: { enabled: true },
  },
};

export default config;
