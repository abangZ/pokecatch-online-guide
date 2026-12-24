import rules from '../../data/box-rules.json' with { type: 'json' };
import battle from '../../data/win-rules.json' with { type: 'json' };
import { tasteBoost } from './winStats.mjs';

// Each slot represents exactly one form. Never combine stats across copies.
function preferred(a, b) {
  return Number(a.shiny) - Number(b.shiny) || a.rank - b.rank ||
    a.level - b.level || a.points - b.points;
}

export function boxProgress(box) {
  const training = new Map();
  const caught = new Set(box?.caughtDex);
  for (const id of box?.shinyDex ?? []) caught.add(id);
  for (const { id, shiny, rank, level, up } of box?.mons ?? []) {
    caught.add(id);
    const points = Math.max(0, ...Object.values(up));
    const done = shiny && rank === battle.maxRank && level === battle.cap && points === rules.taste.max;
    const candidate = { shiny, rank, level, points, done, up };
    const best = training.get(id);
    if (!best || preferred(candidate, best) > 0) training.set(id, candidate);
  }
  for (const status of training.values()) {
    status.tastes = Object.entries(status.up).sort((a, b) => b[1] - a[1]).map(([key, points]) => ({
      key, percent: Math.floor(tasteBoost(points) * 1000) / 10
    }));
  }
  return { training, caught };
}
