/// <reference types="vite/client" />

interface DesktopBridge {
  invoke(method: string, ...args: any[]): Promise<any>;
  onUpdate(cb: (data: import("@tokenlens/core").AppDataView) => void): () => void;
  onWidgetVisibility?(cb: (visible: boolean) => void): () => void;
  isWidgetVisible?(): boolean;
  openExternal(url: string): Promise<void>;
  platform: string;
  versions?: { app?: string; electron?: string; chrome?: string };
  windowControls: {
    openDashboard(): void;
    openWidget(): void;
    hideWidget(): void;
    setWidgetEnabled?(enabled: boolean): void;
    resetWidgetPosition?(): void;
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
  /** Android 原生返回键回调：由 App 注册，返回 "handled" 或 "exit"。 */
  __tokenlensHandleBack?: () => string;
}
