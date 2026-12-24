import rules from '../../data/win-rules.json' with { type: 'json' };
import dex from '../../data/pokemon-index.json' with { type: 'json' };
import pokedex from '../../data/pokedex-full.json' with { type: 'json' };
import grid from '../../data/pokedex-grid.json' with { type: 'json' };
import { unit } from './winCombat.mjs';

// Use the same legal learnset, unboosted stats and battle HP as the simulator.
export function powerRanking({ type = 'normal', stabOnly = false, mode = 'overall' } = {}) {
  const rows = [];
  for (const { id, rarity, cat } of pokedex.list) {
    const mon = dex[id];
    const { stats, max, moves, types } = unit({ id: mon.id, level: 100 }, 0, rules.hpBoost);
    let best;
    for (const move of moves) {
      if (!move.power || (type !== 'all' && move.type !== type)) continue;
      const stab = types.includes(move.type);
      if (stabOnly && !stab) continue;
      // The reference ranking uses the displayed hit percentage (two decimal places).
      const accuracy = Math.round(move.accuracy * 10000) / 10000;
      const attack = move.cat === 'phys' ? stats.atk : stats.spa;
      const damage = attack * move.power * accuracy * (stab ? 1.5 : 1);
      if (!best || damage > best.damage) best = { move, accuracy, damage, stab };
    }
    if (!best) continue;
    const bulk = max * Math.sqrt(stats.def * stats.spd);
    rows.push({
      mon, rarity, mega: cat === 'mega', number: grid.dexNoById[id] ?? String(mon.num),
      ...best, bulk, overall: best.damage * bulk
    });
  }

  const peak = Math.max(0, ...rows.map(row => row.overall));
  const metric = mode === 'damage' ? 'damage' : 'overall';
  rows.sort((a, b) => b[metric] - a[metric] || b.overall - a.overall || a.mon.id - b.mon.id);
  return rows.map((row, index) => ({
    ...row, rank: index + 1, score: Math.round(row.overall / peak * 1000) / 10
  }));
}

// Roster filters set the ranks. Hiding completed entries and searching only affect visibility.
export function filterRanking(rows, { rarity = 'all', excludeLegend = false, excludeMega = false, hideDone = false }, training) {
  let ranked = rows;
  if (rarity !== 'all' || excludeLegend || excludeMega) {
    ranked = rows.filter(row =>
      (rarity === 'all' || row.rarity === rarity) &&
      (!excludeLegend || !(row.mon.legendary || row.mon.mythical)) &&
      (!excludeMega || !row.mega)
    ).map((row, index) => ({ ...row, rank: index + 1 }));
  }
  return hideDone ? ranked.filter(row => !training?.get(row.mon.id)?.done) : ranked;
}

export function searchRanking(rows, query) {
  const term = query.trim().toLowerCase();
  if (!term) return rows;
  const code = /^#?(\d+)(-\S+)?$/.exec(term);
  return rows.filter(({ mon, number }) => {
    if (!code) return mon.nameZh.toLowerCase().includes(term) || mon.nameEn.toLowerCase().includes(term);
    if (code[2]) return number.toLowerCase() === code[1].padStart(3, '0') + code[2];
    return mon.id === Number(code[1]) || mon.num === Number(code[1]);
  });
}
