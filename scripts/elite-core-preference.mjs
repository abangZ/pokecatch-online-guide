import { readFileSync } from 'node:fs';

// The guide lists both battle forms and their separately counted body keys.
export function readCorePool() {
  const plan = JSON.parse(readFileSync(new URL('../docs/.vitepress/data/core-endgame.json', import.meta.url), 'utf8'));
  const bodies = new Set([...plan.endgame, ...plan.battle, ...plan.gate]);
  const forms = Object.keys(plan.forms).map(Number);
  if (forms.length !== 81 || bodies.size !== 96 || Object.values(plan.forms).some(id => !bodies.has(id))) {
    throw new Error('Unexpected core roster');
  }
  return new Set([...bodies, ...forms]);
}

// A selection prior only. Never change the measured cost or restrict eligibility.
export function selectionScore(score, id, preferred) {
  return preferred?.has(id) ? score * 1.25 : score;
}

export function eliteFinalSeed(foeId, elite, i) {
  return (2400512143 + foeId * 5581 + elite * 157 + i * 93931) >>> 0;
}

// Roster identity is unordered. A measured build always keeps its battle order.
export function mergeEliteCandidates(regular, preferred, coreIds) {
  const groups = new Map();
  for (const [source, rows] of [['regular', regular], ['preferred', preferred]]) {
    for (const row of rows) {
      const { ids, monBuilds, _wins: wins, costScore } = row;
      if (!Number.isInteger(wins) || wins < 0 || wins > 100) throw new Error('Invalid final wins');
      if (wins < 2) continue;
      if (ids?.length !== 6 || new Set(ids).size !== 6 || monBuilds?.length !== 6 ||
          !Number.isFinite(costScore) || costScore < 0 || row.winRate !== wins) {
        throw new Error('Invalid elite result');
      }
      const key = [...ids].sort((a, b) => a - b).join(',');
      if (!groups.has(key)) groups.set(key, new Map());
      const variants = groups.get(key);
      const signature = JSON.stringify(ids.map((id, i) => {
        const b = monBuilds[i];
        return [id, b.r, Boolean(b.s), b.sd ?? 0, b.t, b.fixed ?? null];
      }));
      const previous = variants.get(signature);
      if (previous) {
        if (previous._wins !== wins || previous.costScore !== costScore) {
          throw new Error(`Conflicting measurements for ${key}`);
        }
        if (!previous.sources.includes(source)) previous.sources.push(source);
      } else {
        variants.set(signature, { ...row, sources: [source] });
      }
    }
  }
  const compare = (a, b) => a.costScore - b.costScore || b._wins - a._wins;
  return Array.from(groups, ([compKey, byBuild]) => {
    const variants = [...byBuild.values()].sort(compare);
    const coreCount = variants[0].ids.filter(id => coreIds.has(id)).length;
    return { compKey, coreCount, variants };
  }).sort((a, b) => compare(a.variants[0], b.variants[0]));
}
