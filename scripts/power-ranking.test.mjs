import test from 'node:test';
import assert from 'node:assert/strict';
import { powerRanking, searchRanking } from '../docs/.vitepress/theme/utils/powerRanking.mjs';
import meta from '../docs/.vitepress/data/meta.json' with { type: 'json' };
import dex from '../docs/.vitepress/data/pokemon-index.json' with { type: 'json' };

test('Normal scores match the reference examples even when newer forms change their ranks', () => {
  const rows = powerRanking();
  for (const [id, move, damage, bulk, score] of [
    [289, 'mega-kick', 49988, 187486, 100],
    [493, 'judgment', 32741, 235690, 82.3],
    [143, 'double-edge', 34607, 206004, 76.1],
    [626, 'head-charge', 34607, 160875, 59.4],
    [648, 'hyper-voice', 32032, 173564, 59.3]
  ]) {
    const row = rows.find(r => r.mon.id === id);
    assert.deepEqual([row.move.key, Math.round(row.damage), Math.round(row.bulk), row.score],
      [move, damage, bulk, score], String(id));
  }
});

test('each move type ranks eligible forms once, with the best product worth 100', () => {
  const best = new Map();
  for (const type of Object.keys(meta.types)) {
    const rows = powerRanking({ type });
    assert.equal(rows[0].score, 100);
    assert.equal(new Set(rows.map(row => row.mon.id)).size, rows.length);
    for (const [i, row] of rows.entries()) {
      assert.equal(row.move.type, type);
      assert.ok(row.move.power > 0 && !row.move.blacklisted);
      assert.equal(row.stab, row.mon.types.includes(type));
      assert.ok(row.score >= 0 && row.score <= 100);
      assert.ok(i === 0 || row.overall <= rows[i - 1].overall);
      best.set(row.mon.id, Math.max(best.get(row.mon.id) ?? 0, row.damage));
    }
  }
  const all = powerRanking({ type: 'all' });
  assert.equal(all.length, Object.keys(dex).length - 1);
  assert.ok(!all.some(row => row.mon.id === 132));
  for (const row of all) assert.equal(row.damage, best.get(row.mon.id));
});

test('STAB filters moves before choosing the best one, and damage sorting preserves scores', () => {
  const rows = powerRanking({ type: 'all', stabOnly: true, mode: 'damage' });
  assert.ok(rows.every((row, i) => row.stab && (!i || row.damage <= rows[i - 1].damage)));
  const overall = powerRanking({ type: 'all', stabOnly: true });
  const byId = new Map(overall.map(row => [row.mon.id, row.score]));
  for (const row of rows) assert.equal(row.score, byId.get(row.mon.id));
  assert.ok(!powerRanking({ type: 'normal', stabOnly: true }).some(row => row.mon.id === 72481));
});

test('search preserves rank and score and supports bilingual names and form numbers', () => {
  const rows = powerRanking();
  const mega = rows.find(row => row.mon.id === 72481);
  for (const q of ['超级班基拉斯', ' Mega Tyranitar ', '#72481', '#248-m']) {
    assert.deepEqual(searchRanking(rows, q), [mega]);
  }
  assert.ok(searchRanking(rows, '248').includes(mega));
  assert.deepEqual(searchRanking(rows, '#132'), []);
});
