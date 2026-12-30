import rules from '../../data/box-rules.json' with {type:'json'};
import dex from '../../data/pokemon-index.json' with {type:'json'};
import db from '../../data/win-rules.json' with {type:'json'};
import {tasteBoost} from './winStats.mjs';

const isLegend = id => dex[id].legendary || dex[id].mythical;

// The Dex also groups distinct battle forms (Zen Mode, Wash Rotom) by species.
// Only share reversible ordinary Megas and cosmetic variants in this roster.
function trainingKey(id) {
  const form = dex[id].formEn;
  return !isLegend(id) && (form?.startsWith('Mega') || form === 'Female')
    ? rules.forms[id] ?? id : id;
}

// The reversible form and the Box entry must recommend the same Taste.
export function coreTaste(id) {
  const {atk, spa} = db.stats[trainingKey(id)].base;
  return atk > spa ? 'atk' : 'spa';
}

function goalFor({key, role, note}) {
  if (role === 'gate') return {level: 0, rank: 0};
  if (role === 'battle') {
    const rank = Number(note.match(/R(\d+)/)?.[1]);
    if (!Number.isInteger(rank)) throw new Error('Missing battle rank for #' + key);
    return key === 226
      ? {level: 100, rank, taste: 'spa', dislike: 'atk'}
      : {level: 100, rank};
  }
  return {level: 100, rank: db.maxRank, taste: coreTaste(key)};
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

export function coreTraining(roster, mons, shinyDex = []) {
  const byKey = new Map();
  const registered = new Set(shinyDex.map(trainingKey));
  for (const mon of mons) {
    if (!mon.shiny && !isLegend(mon.id)) continue;
    const key = trainingKey(mon.id);
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(mon);
  }
  return new Map(roster.map(member => {
    const goal = goalFor(member);
    const candidates = byKey.get(member.key) ?? [];
    // A completed regular legend counts. Otherwise track the Shiny if owned.
    const best = candidates.map(m => checkMon(m, goal))
      .sort((a, b) => Number(b.done) - Number(a.done) || Number(b.shiny) - Number(a.shiny) ||
        a.remaining - b.remaining || (b.rank ?? goal.rank) - (a.rank ?? goal.rank) ||
        b.points - a.points || (b.level ?? goal.level) - (a.level ?? goal.level))[0];
    const shinyState = candidates.some(m => m.shiny) ? 'owned' : registered.has(member.key) ? 'registered' : 'missing';
    return [member.key, {shinyState, shinyOnly: !isLegend(member.key),
      ...(best ?? {done: false, missing: true})}];
  }));
}
