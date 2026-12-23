const sensitiveKeyPattern =
  /(authorization|cookie|token|secret|password|api[-_]?key|session|credential)/i;

export const REDACTED_VALUE = "[redacted]";

export function redactString(value: string): string {
  return value
    .replace(/\b(Bearer|Basic)\s+[^\s,;]+/gi, `$1 ${REDACTED_VALUE}`)
    .replace(
      /([?&](?:access_?token|api[-_]?key|token|secret|password|session)=)[^&#\s]+/gi,
      `$1${REDACTED_VALUE}`,
    );
}

export function redactUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    for (const key of url.searchParams.keys()) {
      if (sensitiveKeyPattern.test(key)) {
        url.searchParams.set(key, REDACTED_VALUE);
      }
    }
    return url.toString();
  } catch {
    return redactString(rawUrl);
  }
}

export function redactValue<T>(value: T): T {
  const seen = new WeakMap<object, unknown>();

  const visit = (input: unknown, depth: number): unknown => {
    if (depth > 12) return "[truncated]";
    if (typeof input === "string") return redactString(input);
    if (input === null || typeof input !== "object") return input;
    if (seen.has(input)) return "[circular]";

    if (Array.isArray(input)) {
      const output: unknown[] = [];
      seen.set(input, output);
      for (const entry of input) output.push(visit(entry, depth + 1));
      return output;
    }

    const output: Record<string, unknown> = {};
    seen.set(input, output);
    for (const [key, entry] of Object.entries(input)) {
      output[key] = sensitiveKeyPattern.test(key)
        ? REDACTED_VALUE
        : visit(entry, depth + 1);
    }
    return output;
  };

  return visit(value, 0) as T;
}

export function redactHeaders(
  headers: Record<string, string>,
): Record<string, string> {
  return redactValue(headers);
}
