import { contextBridge, ipcRenderer } from "electron";

const bridge = {
  invoke(method: string, ...args: unknown[]): Promise<unknown> {
    return ipcRenderer.invoke("tl:invoke", method, args);
  },
  onUpdate(cb: (data: unknown) => void): () => void {
    const listener = (_event: unknown, data: unknown) => cb(data);
    ipcRenderer.on("tl:update", listener as any);
    return () => { ipcRenderer.removeListener("tl:update", listener as any); };
  },
  openExternal(url: string): Promise<void> {
    return ipcRenderer.invoke("tl:openExternal", url);
  },
  platform: process.platform,
  versions: {
    app: ipcRenderer.sendSync("tl:versionSync") as string,
    electron: process.versions.electron,
    chrome: process.versions.chrome,
  },
  windowControls: {
    openDashboard: () => ipcRenderer.send("tl:openDashboard"),
    openWidget: () => ipcRenderer.send("tl:openWidget"),
    hideWidget: () => ipcRenderer.send("tl:hideWidget"),
    togglePin: (pinned: boolean) => ipcRenderer.send("tl:togglePin", pinned),
    setWidgetHeight: (height: number) => ipcRenderer.send("tl:widgetHeight", height),
    quit: () => ipcRenderer.send("tl:quit"),
    minimize: () => ipcRenderer.send("tl:minimize"),
    setWidgetCompact: (compact: boolean) => ipcRenderer.send("tl:widgetCompact", compact),
    refresh: () => ipcRenderer.send("tl:refresh"),
  },
};

contextBridge.exposeInMainWorld("tokenlensDesktop", bridge);
