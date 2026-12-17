import type { RarityKey } from './rarity';

export const scoreModes = ['underground', 'boss', 'factory', 'elite'] as const;
export type ScoreMode = typeof scoreModes[number];
export type SortKey = 'overall' | ScoreMode;
export type Weights = Record<ScoreMode, number>;
export interface Measurement {
  before: number;
  after: number;
  count: number;
  gain: number;
  uncertain: boolean;
  score: number;
}
export type Priority = { rarity: RarityKey } & Partial<Record<ScoreMode, Measurement>>;
export const defaultWeights: Weights = { underground: 35, boss: 20, factory: 10, elite: 35 };

export function priorityScore(row: Priority, sort: SortKey, weights: Weights): number | null {
  if (sort !== 'overall') return row[sort]?.score ?? null;
  if (!scoreModes.some(mode => row[mode])) return null;
  // Keep one denominator across the entire roster, even after filtering.
  const total = scoreModes.reduce((sum, mode) => sum + weights[mode], 0);
  if (!total) return null;
  return scoreModes.reduce((sum, mode) => sum + weights[mode] * (row[mode]?.score ?? 0), 0) / total;
}
