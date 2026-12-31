import React from "react";
import { createRoot } from "react-dom/client";
import { AppProvider } from "./store";
import App from "./App";
import "./styles.css";

const container = document.getElementById("root");
if (!container) throw new Error("Root element #root not found");

createRoot(container).render(
  <React.StrictMode>
    <AppProvider>
      <App />
    </AppProvider>
  </React.StrictMode>,
);

// 原生 App 内的资源随安装包更新，不走 Service Worker，避免旧缓存残留
const isNativeShell = Boolean(
  (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.(),
);

if (
  "serviceWorker" in navigator &&
  import.meta.env.PROD &&
  !("tokenlensDesktop" in window) &&
  location.protocol !== "file:" &&
  !isNativeShell
) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      /* 离线缓存注册失败不影响使用 */
    });
  });
}
