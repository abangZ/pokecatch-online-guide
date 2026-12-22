import rules from '../../data/box-rules.json' with {type:'json'};
import dex from '../../data/pokemon-index.json' with {type:'json'};
import db from '../../data/win-rules.json' with {type:'json'};
import {tasteBoost} from './winStats.mjs';

// Keep independently caught legends (including Primal and Kyurem forms)
// separate. Ordinary Megas and cosmetic variants can train as their base.
function trainingKey(id) {
  return dex[id]?.legendary || dex[id]?.mythical ? id : rules.forms[id] ?? id;
}

function goalFor({key, role, note}) {
  if (role === 'gate') return {level: 0, rank: 0};
  if (role === 'battle') {
    const rank = Number(note.match(/R(\d+)/)?.[1]);
    if (!Number.isInteger(rank)) throw new Error('Missing battle rank for #' + key);
    return key === 226
      ? {level: 100, rank, shiny: true, taste: 'spa', dislike: 'atk'}
      : {level: 100, rank, shiny: false};
  }
  // Same target as the core priority trials. Use the shared individual's stats.
  const {atk, spa} = db.stats[key].base;
  return {level: 100, rank: db.maxRank, taste: atk > spa ? 'atk' : 'spa'};
}

function checkMon(mon, goal) {
  const points = goal.taste ? mon.up[goal.taste] ?? 0 : 0;
  const level = mon.level < goal.level;
  const rank = mon.rank < goal.rank;
  const taste = !!goal.taste && points < rules.taste.max;
  const reroll = (goal.dislike && mon.h !== goal.dislike && (mon.h || points)) ||
    (taste && (mon.h === goal.taste || (!points && Object.keys(mon.up).length >= rules.taste.raised)));
  const remaining = Number(level) + Number(rank) + Number(taste || !!reroll);
  return {
    done: !remaining, shiny: mon.shiny, level: level ? mon.level : null,
    rank: rank ? mon.rank : null, target: goal.rank, taste: taste || reroll ? goal.taste : null,
    percent: Math.floor(tasteBoost(points) * 1000) / 10, reroll: !!reroll,
    remaining, points
  };
}

export function coreTraining(roster, mons) {
  const byKey = new Map();
  for (const mon of mons) {
    const key = trainingKey(mon.id);
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(mon);
  }
  return new Map(roster.map(member => {
    const goal = goalFor(member);
    const candidates = byKey.get(member.key) ?? [];
    // Choose one actual individual, never combine rank and taste from two copies.
    const best = candidates.filter(m => goal.shiny === undefined || m.shiny === goal.shiny)
      .map(m => checkMon(m, goal))
      .sort((a, b) => a.remaining - b.remaining || (b.rank ?? goal.rank) - (a.rank ?? goal.rank) ||
        b.points - a.points || (b.level ?? goal.level) - (a.level ?? goal.level))[0];
    return [member.key, best ?? {done: false, missing: true, shiny: goal.shiny}];
  }));
}
