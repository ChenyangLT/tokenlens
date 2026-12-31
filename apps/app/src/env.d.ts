/// <reference types="vite/client" />

interface DesktopBridge {
  invoke(method: string, ...args: any[]): Promise<any>;
  onUpdate(cb: (data: import("@tokenlens/core").AppDataView) => void): () => void;
  openExternal(url: string): Promise<void>;
  platform: string;
  versions?: { app?: string; electron?: string; chrome?: string };
  windowControls: {
    openDashboard(): void;
    openWidget(): void;
    hideWidget(): void;
    togglePin(pinned: boolean): void;
    setWidgetHeight(height: number): void;
    quit(): void;
    minimize(): void;
    setWidgetCompact?(compact: boolean): void;
    refresh?(): void;
  };
}

interface Window {
  tokenlensDesktop?: DesktopBridge;
}
