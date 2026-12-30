import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { coreTraining } from '../docs/.vitepress/theme/utils/coreTraining.mjs';
import { coreDispatch, validCoreDay } from '../docs/.vitepress/theme/utils/undergroundCore.mjs';
import { readCorePool } from './elite-core-preference.mjs';

const read = key => JSON.parse(readFileSync(new URL('../docs/.vitepress/data/' + key + '.json', import.meta.url)));
const plan = read('core-endgame');
const mine = read('underground-core');
const score = read('core-priority');
const route = read('growth-route');
const rules = read('box-rules');
const dex = read('pokemon-index');
const body = id => plan.forms[id] ?? id;
const roles = [...plan.endgame, ...plan.battle, ...plan.gate];
const endgame = new Set(plan.endgame);
const used = rows => new Set(rows.flatMap(row => row.ids.map(body)));

test('the four replacements share one 96-member ledger, with Umbreon outside it', () => {
  assert.deepEqual(plan.swaps, [[332, 471], [154, 435], [65, 282], [620, 460]]);
  assert.deepEqual([plan.endgame.length, plan.battle.length, plan.gate.length], [72, 12, 12]);
  assert.equal(new Set(roles).size, 96);
  assert.deepEqual(new Set(Object.values(plan.forms)), endgame);
  assert.equal(Object.keys(plan.forms).length, 81);
  const preferred = readCorePool();
  assert(preferred.has(604) && !preferred.has(197));
  for (const [out, incoming] of plan.swaps) assert(!preferred.has(out) && endgame.has(incoming));
  for (const [id, key] of Object.entries(plan.forms)) {
    const m = dex[id];
    const shared = m.formEn?.startsWith('Mega') && !m.legendary && !m.mythical;
    assert.equal(key, shared ? rules.forms[id] : +id, '#' + id);
  }
  const roster = [282, 460, 471, 435, 197].map(key => ({ key, role: 'endgame' }));
  const mons = [72821, 74601, 471, 435, 197].map(id => ({
    id, shiny: true, level: 100, rank: 5, up: { [id === 435 || id === 197 ? 'atk' : 'spa']: rules.taste.max }
  }));
  const progress = coreTraining(roster, mons);
  assert(roster.every(({ key }) => progress.get(key).done));
  assert.equal(coreTraining(roster, mons.slice(0, 4)).get(197).done, false);
});

function verifyLineups(rows, count, ranks, size, extra = false) {
  assert.equal(rows.length, count * ranks.length);
  assert.equal(new Set(rows.map(row => row.target)).size, count);
  assert.equal(new Set(rows.map(row => row.target + '/' + row.rank)).size, rows.length);
  for (const { target, rank, ids, n } of rows) {
    assert(ranks.includes(rank) && n > 0);
    assert.equal(ids.length, size);
    assert.equal(new Set(ids.map(body)).size, size);
    assert.equal(new Set(ids.map(id => rules.singles[id] ?? id)).size, size);
    assert.equal(ids.includes(197), extra);
    for (const id of ids) assert(dex[id] && (id === 197 || Object.hasOwn(plan.forms, id)), target + '/' + rank);
  }
}

test('each Elite tier passes the Wilson floor with the chosen four and no extra slots', () => {
  verifyLineups(plan.elite, 63, [1, 2, 3, 4, 5], 6);
  verifyLineups(plan.optional, 1, [1, 2, 3, 4, 5], 6, true);
  for (const { wins, n, lower, ids } of [...plan.elite, ...plan.optional]) {
    assert(ids.filter(id => dex[id].legendary || dex[id].mythical).length <= 1);
    const p = wins / n, z = 1.96;
    const bound = (p + z*z/(2*n) - z*Math.sqrt((p*(1-p) + z*z/(4*n))/n))/(1 + z*z/n);
    assert(Number.isInteger(wins) && wins <= n && bound >= 0.60);
    assert(Math.abs(bound - lower) < 1e-7);
  }
  for (const row of plan.optional) {
    assert.equal(row.target, 720);
    const main = plan.elite.find(t => t.target === row.target && t.rank === row.rank);
    assert.equal(row.n, main.n);
    assert(row.wins > main.wins);
  }
  verifyLineups(plan.bloc, 16, [0, 5], 10);
  verifyLineups(plan.candy, 18, [0, 5], 6);
  const resources = used([...plan.bloc, ...plan.candy, ...mine.teams.map(ids => ({ ids }))]);
  assert.deepEqual([...endgame].filter(id => !resources.has(id)), [435, 460]);
  assert.deepEqual(new Set([...resources, ...used(plan.elite)]), endgame);
});

test('four bays use the first available team in cave order, including repeated caves between waves', () => {
  assert.deepEqual([mine.from, mine.days, mine.slots], [150, 384, 4]);
  assert.deepEqual(new Set(Object.keys(mine.order)), new Set(read('win-targets').underground.themes.map(t => t.key)));
  assert.equal(mine.teams.length, 10);
  assert.equal(new Set(mine.teams.flat().map(body)).size, 30);
  for (const ids of mine.teams) {
    assert.equal(ids.length, 3);
    assert(ids.every(id => endgame.has(body(id))));
  }
  for (const order of Object.values(mine.order)) assert.deepEqual([...order].sort((a, b) => a - b), mine.teams.map((_, i) => i));
  const caves = ['ancient', 'galleries', 'lush', 'industrial'];
  const first = coreDispatch([], caves);
  assert.deepEqual(first.map(t => t.team), [8, 9, 4, 7]);
  assert.deepEqual(coreDispatch([], ['ancient', '', 'lush', 'industrial']), first.slice(0, 1));
  const last = coreDispatch([...caves, ...caves], ['hideout', 'meteor']);
  assert.deepEqual(last.slice(0, 4), first);
  assert.equal(new Set(last.map(t => t.team)).size, 10);
  assert.deepEqual(last.map(t => t.bay), [1, 2, 3, 4, 1, 2, 3, 4, 1, 2]);
  assert.deepEqual(coreDispatch(last.map(t => t.cave), []), last);
  assert(!validCoreDay(caves, ['dark', 'dark', '', '']));
  assert(!validCoreDay([''], caves));
  assert(!validCoreDay([], ['future', '', '', '']));
  assert(!validCoreDay([], null));
  assert(!validCoreDay([...caves, ...caves], caves));
});

test('the scores, dispatch teams and route come from the same engine and current lineups', () => {
  for (const other of [score, mine, route.v7Meta.simulation]) {
    assert.equal(other.sha256, plan.sha256);
    assert.equal(other.build, plan.build);
  }
  assert.equal(score.rosterVersion, plan.version);
  assert.equal(score.rosterBuild, plan.build);
  assert.equal(score.undergroundFrom, mine.from);
  assert.equal(score.eliteTeams, plan.elite.length);
  assert.deepEqual(new Set(Object.keys(score.rows).map(Number)), new Set(roles));
  const groups = {
    elite: plan.elite, factory: plan.candy, boss: plan.bloc,
    underground: mine.teams.map(ids => ({ ids }))
  };
  for (const [mode, rows] of Object.entries(groups)) {
    const appearances = id => rows.filter(t => t.ids.map(body).includes(id)).length;
    const scale = mode === 'underground' ? Object.keys(mine.order).length * 2 : 1;
    assert.equal(score.coverage[mode].members, used(rows).size);
    for (const id of roles) {
      assert.equal(score.rows[id][mode]?.count ?? 0, appearances(id) * scale, mode + ' #' + id);
    }
  }
});

test('the four can finish after all six Leagues with no required Umbreon or skipped rank payment', () => {
  const start = ['regularIds', 'legendIds', 'benchLegendIds'].flatMap(k => route.prerequisites[k].map(m => m.id));
  assert(!start.includes(197));
  assert(!route.actions.some(a => a.id === 197));
  assert(!route.eliteClears.some(b => [...b.builds, ...(b.capture?.builds ?? [])].some(m => m.id === 197)));
  for (const snap of route.stageSnapshots) {
    for (const mode of ['ugDetails', 'blocDetails', 'candyDetails']) {
      for (const entry of snap[mode]) assert(!entry.ids.includes(197));
    }
  }
  const end = route.stages.at(-1);
  const four = [471, 435, 282, 460];
  assert.equal(end.beforeKpi.eliteLeagueCleared, 30);
  assert.deepEqual(new Set(end.summary.r5Reached), new Set(four));
  assert.deepEqual(new Set(end.summary.maxTasteReached), new Set(four));
  const finalRanks = route.actions.filter(a => a.kind === 'rank' && a.eventIndex >= end.startEventIndex);
  assert.equal(finalRanks.reduce((n, a) => n + a.toRank, 0), 57);
  for (const id of four) {
    assert(start.includes(id));
    const ranks = route.actions.filter(a => a.kind === 'rank' && a.id === id);
    assert.deepEqual(ranks.map(a => a.toRank), [1, 2, 3, 4, 5]);
    assert(ranks.every(a => a.rawCount === 1 && a.relevelCost.expM > 0));
    const taste = route.actions.find(a => a.kind === 'taste' && a.id === id && a.toTasteLv === 5);
    assert.equal(taste.main, id === 435 ? 'atk' : 'spa');
  }
});
