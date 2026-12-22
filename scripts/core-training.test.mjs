import test from 'node:test';
import assert from 'node:assert/strict';
import {coreTraining} from '../docs/.vitepress/theme/utils/coreTraining.mjs';
import {parseBox} from '../docs/.vitepress/theme/utils/box.mjs';

const end = key => ({key, role: 'endgame'});
const battle = (key, note) => ({key, role: 'battle', note});
const mon = (id, up = {}, overrides = {}) => ({id, rank: 5, level: 100, taste: {up}, ...overrides});
function check(member, ...mons) {
  return coreTraining([member], parseBox(JSON.stringify({mons})).mons).get(member.key);
}

test('endgame requires one individual with level, rank and the correct capped attack', () => {
  const goal = end(382);
  assert.equal(check(goal, mon(382, {spa:25}, {shiny:true})).done, true);
  assert.equal(check(goal, mon(382, {atk:25})).taste, 'spa');
  assert.equal(check(goal, mon(382, {spa:24.999})).done, false);
  assert.equal(check(goal, mon(382, {spa:25}, {level:99})).level, 99);
  const mixed = check(goal, mon(382, {spa:25}, {rank:3}), mon(382, {spa:17.0377}));
  assert.equal(mixed.done, false);
  assert.equal(mixed.percent, 16.2);
  const both = check(end(250), mon(250, {}, {rank:0}));
  assert.equal(both.rank, 0);
  assert.equal(both.taste, 'atk');
  assert.equal(check(goal, mon(382, {def:4,spe:2})).reroll, true);
  assert.equal(check(goal, mon(382, {}, {taste:{h:'spa'}})).reroll, true);
});

test('ordinary Megas share progress while Primal, legendary Mega and fusion forms are separate', () => {
  assert.ok(check(end(248), mon(72481, {atk:25}, {shiny:true})).done);
  assert.ok(check(end(3), mon(3, {spa:25}, {shiny:true})).done);
  assert.ok(check(end(382), mon(73821, {spa:25})).missing);
  assert.ok(check(end(73821), mon(382, {spa:25})).missing);
  assert.ok(check(end(71501), mon(71502, {spa:25})).missing);
  assert.ok(check(end(64601), mon(64602, {spa:25})).missing);
});

test('Zen Mode and Wash Rotom retain their own individuals and Dex entries', () => {
  const zen = end(55501);
  const result = check(zen, mon(55501, {}, {level:29, rank:0}), mon(55501, {spa:25}, {shiny:true}));
  assert.ok(result.done && result.shiny);
  assert.equal(result.shinyState, 'owned');
  assert.ok(check(zen, mon(555, {atk:25}, {shiny:true})).missing);
  assert.ok(check(end(47902), mon(47902, {spa:25}, {shiny:true})).done);
  const rotom = coreTraining([end(47902)], [], [479,47901]).get(47902);
  assert.equal(rotom.shinyState, 'missing');
});

test('unfinished Hoopa Unbound tracks the Shiny, but a trained regular legend still counts', () => {
  const regular = mon(72001, {}, {rank:0});
  const shiny = mon(72001, {}, {shiny:true, level:59, rank:3});
  for (const copies of [[regular,shiny], [shiny,regular]]) {
    const result = check(end(72001), ...copies, mon(720, {spa:25}, {shiny:true}));
    assert.deepEqual([result.shinyState,result.shiny,result.level,result.rank,result.taste],
      ['owned',true,59,3,'spa']);
    assert.equal(result.done, false);
  }
  const trained = check(end(72001), shiny, mon(72001, {spa:25}));
  assert.ok(trained.done && !trained.shiny);
  assert.equal(trained.shinyState, 'owned');
});

test('ignore regular non-legends in all pools, even with a Shiny Dex record', () => {
  for (const member of [end(248), battle(625,'普通 R5'), {role:'gate', key:132}]) {
    const regular = mon(member.key, {atk:25});
    const missing = check(member, regular);
    assert.ok(missing.missing && missing.shinyOnly && !missing.done);
    assert.equal(missing.shinyState, 'missing');
    const box = parseBox(JSON.stringify({mons:[regular], dex:{[member.key]:{shiny:true}}}));
    const logged = coreTraining([member],box.mons,box.shinyDex).get(member.key);
    assert.equal(logged.shinyState, 'registered');
    assert.ok(logged.missing && !logged.done);
    assert.equal(logged.rank, undefined);
  }
  const progress = check(end(248), mon(248,{atk:25}), mon(72481, {}, {shiny:true,level:28,rank:1}));
  assert.deepEqual([progress.done,progress.level,progress.rank,progress.taste], [false,28,1,'atk']);
});

test('prerequisites honor rank, Shiny Mantine taste and ownership only', () => {
  assert.ok(check({role:'gate', key:132}, mon(132, {}, {shiny:true,level:1,rank:0})).done);
  assert.ok(check(battle(646,'普通 R0'), mon(646, {}, {rank:0})).done);
  assert.ok(check(battle(625,'普通 R5'), mon(625, {}, {shiny:true})).done);
  const goal = battle(226,'异色 R5，涩／嫌辣');
  assert.ok(check(goal, mon(226, {spa:25})).missing);
  const mantine = h => mon(226, {}, {shiny:true, taste:{up:{spa:25},h}});
  assert.ok(check(goal, mantine('spe')).reroll);
  assert.ok(check(goal, mantine('')).reroll);
  assert.ok(check(goal, mantine('atk')).done);
});

test('members in Day Care and Underground count even when absent from the main roster', () => {
  const box = parseBox(JSON.stringify({mons:[], pension:{mons:[{mon:mon(250,{atk:25})}]},
    under:{slots:[{mons:[mon(382,{spa:25})]}]}}));
  const result = coreTraining([end(250),end(382)], box.mons);
  assert.ok(result.get(250).done && result.get(382).done);
});
