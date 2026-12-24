import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import type { AllowedTarget } from "./action-policy.js";

export class NetworkPolicyError extends Error {
  constructor(
    message: string,
    readonly ruleId: string,
  ) {
    super(message);
    this.name = "NetworkPolicyError";
  }
}

function ipv4Parts(address: string): number[] {
  return address.split(".").map(Number);
}

export function isPrivateAddress(rawAddress: string): boolean {
  const address = rawAddress.toLowerCase();
  if (address.startsWith("::ffff:")) {
    return isPrivateAddress(address.slice("::ffff:".length));
  }
  if (isIP(address) === 6) {
    return (
      address === "::" ||
      address === "::1" ||
      address.startsWith("fc") ||
      address.startsWith("fd") ||
      address.startsWith("fe8") ||
      address.startsWith("fe9") ||
      address.startsWith("fea") ||
      address.startsWith("feb") ||
      address.startsWith("ff")
    );
  }
  if (isIP(address) !== 4) return true;
  const [a = 0, b = 0] = ipv4Parts(address);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19 || b === 51)) ||
    (a === 203 && b === 0)
  );
}

export async function assertTargetUrlAllowed(
  target: AllowedTarget,
  rawUrl: string,
): Promise<void> {
  const url = new URL(rawUrl);
  const hostname = url.hostname.toLowerCase();
  const allowPrivate =
    target.allowPrivateNetwork || target.id === "demo-inventory";
  if (!allowPrivate) {
    if (
      hostname === "localhost" ||
      hostname.endsWith(".localhost") ||
      hostname.endsWith(".local") ||
      hostname.endsWith(".internal")
    ) {
      throw new NetworkPolicyError(
        `Private hostname ${hostname} is not allowed`,
        "network.private_address",
      );
    }
    let addresses: string[];
    if (isIP(hostname)) {
      addresses = [hostname];
    } else {
      try {
        addresses = (await lookup(hostname, { all: true, verbatim: true })).map(
          (entry) => entry.address,
        );
      } catch (error) {
        throw new NetworkPolicyError(
          `DNS lookup failed for ${hostname}: ${error instanceof Error ? error.message : String(error)}`,
          "network.dns",
        );
      }
    }
    if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
      throw new NetworkPolicyError(
        `Private or unresolved address for ${hostname} is not allowed`,
        "network.private_address",
      );
    }
  }
}

export async function probeAllowedTarget(
  target: AllowedTarget,
): Promise<{ status: number }> {
  await assertTargetUrlAllowed(target, target.baseUrl);
  const response = await fetch(target.baseUrl, {
    redirect: "manual",
    signal: AbortSignal.timeout(target.timeoutMs ?? 10_000),
  });
  return { status: response.status };
}
