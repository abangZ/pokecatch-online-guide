import type { RarityKey } from './rarity';

export const scoreModes = ['underground', 'boss', 'factory', 'elite'] as const;
export type ScoreMode = typeof scoreModes[number];
export type SortKey = 'overall' | ScoreMode;
export type ScorePolicy = 'score' | 'stableScore';
export type Teammates = 'both' | 'r0' | 'r5';
export type Weights = Record<ScoreMode, number>;
export interface CaveResult {
  before: number;
  after: number;
  minutesBefore: number;
  minutesAfter: number;
  uncertain: boolean;
}
export interface Measurement {
  before: number;
  after: number;
  count: number;
  gain: number;
  se: number;
  lowerGain: number;
  uncertain: boolean;
  score: number;
  stableScore: number;
  caves?: Record<string, CaveResult>;
  contexts?: Partial<Record<'r0' | 'r5', Measurement>>;
}
export type Priority = { rarity: RarityKey } & Partial<Record<ScoreMode, Measurement>>;
export const defaultWeights: Weights = { underground: 35, boss: 20, factory: 10, elite: 35 };

export function withTeammates(row: Priority, teammates: Teammates): Priority {
  if (teammates === 'both') return row;
  const selected: Priority = { rarity: row.rarity, elite: row.elite };
  for (const mode of ['underground', 'boss', 'factory'] as const) {
    selected[mode] = row[mode]?.contexts?.[teammates];
  }
  return selected;
}

export function priorityScore(row: Priority, sort: SortKey, weights: Weights, policy: ScorePolicy = 'score'): number | null {
  if (sort !== 'overall') return row[sort]?.[policy] ?? null;
  if (!scoreModes.some(mode => row[mode])) return null;
  // Keep one denominator across the entire roster, even after filtering.
  const total = scoreModes.reduce((sum, mode) => sum + weights[mode], 0);
  if (!total) return null;
  return scoreModes.reduce((sum, mode) => sum + weights[mode] * (row[mode]?.[policy] ?? 0), 0) / total;
}

// These trials use Elite I–V. Shiny encounters can add a roster entry
// without a corresponding measurement, so never infer a zero score.
export function matchPriority(
  members: { key: number }[],
  measurements: { version: string; runs: Weights; themes: string[]; rows: Record<string, unknown> }
) {
  const rows = measurements.rows as Record<number, Priority>;
  if (Object.keys(rows).length !== members.length) throw new Error('Core priority roster mismatch');
  for (const { key } of members) {
    if (!rows[key]?.rarity) throw new Error('Missing priority for #' + key);
    for (const mode of scoreModes) {
      const result = rows[key][mode];
      if (!result) continue;
      const contexts = Object.values(result.contexts ?? {});
      if (mode !== 'elite' && contexts.reduce((n, r) => n + r.count, 0) !== result.count) {
        throw new Error(`Missing ${mode} scenarios for #${key}`);
      }
      for (const r of [result, ...contexts]) {
        if (!(r.count > 0 && r.se >= 0 &&
          [r.score, r.stableScore].every(score => score >= 0 && score <= 100))) {
          throw new Error(`Invalid ${mode} score for #${key}`);
        }
        if (mode === 'underground' && measurements.themes.some(theme => !r.caves?.[theme])) {
          throw new Error('Missing cave measurements for #' + key);
        }
      }
    }
  }
  return { ...measurements, rows };
}
