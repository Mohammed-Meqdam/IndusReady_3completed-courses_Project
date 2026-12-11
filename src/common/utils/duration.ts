const UNIT_SECONDS = { s: 1, m: 60, h: 3600, d: 86400 } as const;

/**
 * Converts '30s' | '15m' | '12h' | '7d' to seconds. The same value then drives
 * the JWT expiry, the cookie maxAge and the stored session expiry, so they can
 * never drift apart. The format is validated at startup (env.validation.ts).
 */
export function durationToSeconds(value: string): number {
  const match = /^(\d+)([smhd])$/.exec(value);
  if (!match) throw new Error(`Invalid duration "${value}" (expected e.g. 15m or 7d)`);
  return Number(match[1]) * UNIT_SECONDS[match[2] as keyof typeof UNIT_SECONDS];
}
