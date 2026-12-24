import type { DesktopConfig, TargetConfig } from "@feqa/contracts";

export interface WebDesktopBridge {
  getConfig: () => Promise<{
    config: DesktopConfig;
    apiKeyConfigured: boolean;
    langfuseConfigured: boolean;
  }>;
  saveConfig: (config: DesktopConfig) => Promise<{
    config: DesktopConfig;
    apiKeyConfigured: boolean;
    langfuseConfigured: boolean;
  }>;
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

export function getDesktopBridge(): WebDesktopBridge | undefined {
  return (window as unknown as { feqaDesktop?: WebDesktopBridge }).feqaDesktop;
}
