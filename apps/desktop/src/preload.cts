import { contextBridge, ipcRenderer } from "electron";
import type {
  DesktopBridge,
  DesktopConfigView,
  DesktopDiagnostics,
} from "./contracts.ts" with { "resolution-mode": "import" };
import type { DesktopConfig, TargetConfig } from "@feqa/contracts" with {
  "resolution-mode": "import",
};

const bridge: DesktopBridge = {
  getDiagnostics: (): Promise<DesktopDiagnostics> =>
    ipcRenderer.invoke("desktop:diagnostics"),
  getConfig: (): Promise<DesktopConfigView> =>
    ipcRenderer.invoke("desktop:config:get"),
  saveConfig: (config: DesktopConfig): Promise<DesktopConfigView> =>
    ipcRenderer.invoke("desktop:config:save", config),
  setApiKey: (value: string): Promise<void> =>
    ipcRenderer.invoke("desktop:secret:set", value),
  clearApiKey: (): Promise<void> => ipcRenderer.invoke("desktop:secret:clear"),
  setLangfuseKeys: (publicKey: string, secretKey: string): Promise<void> =>
    ipcRenderer.invoke("desktop:langfuse:set", publicKey, secretKey),
  clearLangfuseKeys: (): Promise<void> =>
    ipcRenderer.invoke("desktop:langfuse:clear"),
  testAiConnection: (): Promise<string> =>
    ipcRenderer.invoke("desktop:ai:test"),
  testTarget: (target: TargetConfig): Promise<string> =>
    ipcRenderer.invoke("desktop:target:test", target),
  exportConfig: (): Promise<string> =>
    ipcRenderer.invoke("desktop:config:export"),
  exportDiagnostics: (): Promise<string> =>
    ipcRenderer.invoke("desktop:diagnostics:export"),
  clearHistory: (): Promise<boolean> =>
    ipcRenderer.invoke("desktop:history:clear"),
};

contextBridge.exposeInMainWorld("feqaDesktop", bridge);
