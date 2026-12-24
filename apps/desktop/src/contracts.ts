import type { DesktopConfig, TargetConfig } from "@feqa/contracts";

export interface DesktopDiagnostics {
  version: string;
  services: Array<{
    name: string;
    running: boolean;
    recentLog: string[];
  }>;
}

export interface DesktopConfigView {
  config: DesktopConfig;
  apiKeyConfigured: boolean;
  langfuseConfigured: boolean;
}

export interface DesktopBridge {
  getDiagnostics: () => Promise<DesktopDiagnostics>;
  getConfig: () => Promise<DesktopConfigView>;
  saveConfig: (config: DesktopConfig) => Promise<DesktopConfigView>;
  setApiKey: (value: string) => Promise<void>;
  clearApiKey: () => Promise<void>;
  setLangfuseKeys: (publicKey: string, secretKey: string) => Promise<void>;
  clearLangfuseKeys: () => Promise<void>;
  testAiConnection: () => Promise<string>;
  testTarget: (target: TargetConfig) => Promise<string>;
  exportConfig: () => Promise<string>;
  exportDiagnostics: () => Promise<string>;
  clearHistory: () => Promise<boolean>;
}
