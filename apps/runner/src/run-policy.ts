export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export class RateLimiter {
  private readonly attempts = new Map<string, number[]>();

  constructor(
    private readonly maxRuns: number,
    private readonly windowMs: number,
  ) {}

  consume(key: string, now = Date.now()): RateLimitDecision {
    const earliest = now - this.windowMs;
    const recent = (this.attempts.get(key) ?? []).filter(
      (timestamp) => timestamp > earliest,
    );
    if (recent.length >= this.maxRuns) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((recent[0]! + this.windowMs - now) / 1000),
      );
      this.attempts.set(key, recent);
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }
    recent.push(now);
    this.attempts.set(key, recent);
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRuns - recent.length),
      retryAfterSeconds: 0,
    };
  }
}
