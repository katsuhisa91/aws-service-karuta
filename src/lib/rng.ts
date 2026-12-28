const FNV_PRIME = 16777619;

/**
 * Seeded 32-bit string hash: FNV-1a followed by the murmur3 finalizer.
 * migrations/20261226000000_init_karuta_schema.sql implements the same function as
 * private.karuta_hash so the server derives the same daily deck. Change both or neither.
 */
export function hash32(input: string): number {
  let h = 2166136261;
  for (const byte of new TextEncoder().encode(input)) {
    h = Math.imul(h ^ byte, FNV_PRIME);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909);
  h ^= h >>> 16;
  return h >>> 0;
}

export type Rng = () => number;

/** mulberry32: small, fast, and good enough for shuffling cards. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
