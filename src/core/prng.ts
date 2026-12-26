// Deterministic Mulberry32 PRNG for Daily Seeded Breach & Monte-Carlo Balance Sim

export class SeededPRNG {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
    if (this.state === 0) {
      this.state = 0x9e3779b9;
    }
  }

  /** Returns the current internal uint32 PRNG state */
  getState(): number {
    return this.state;
  }

  /** Creates an independent clone at the exact same internal state */
  clone(): SeededPRNG {
    const copy = new SeededPRNG(1);
    copy.state = this.state;
    return copy;
  }

  /** Returns a float in [0, 1) */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns an integer in [min, max] inclusive */
  int(min: number, max: number): number {
    if (max <= min) return min;
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** Returns a float in [min, max) */
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** Picks a random element from a non-empty array */
  pick<T>(arr: readonly T[]): T {
    const idx = Math.floor(this.next() * arr.length);
    return arr[Math.min(idx, arr.length - 1)] as T;
  }

  /** Weighted pick from items with positive weight */
  weightedPick<T>(items: readonly { item: T; weight: number }[]): T | null {
    let total = 0;
    for (let i = 0; i < items.length; i++) {
      const w = items[i]?.weight ?? 0;
      if (w > 0) total += w;
    }
    if (total <= 0) return null;
    let roll = this.next() * total;
    for (let i = 0; i < items.length; i++) {
      const entry = items[i];
      if (!entry || entry.weight <= 0) continue;
      roll -= entry.weight;
      if (roll <= 0) return entry.item;
    }
    return items[items.length - 1]?.item ?? null;
  }

  /** Hash an ISO date string like "2026-12-25" into a deterministic uint32 seed */
  static hashString(str: string): number {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
}
