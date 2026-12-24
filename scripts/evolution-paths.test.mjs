import assert from 'node:assert/strict';
import test from 'node:test';
import dex from '../docs/.vitepress/data/pokedex-full.json' with { type: 'json' };
import { buildEvolutionPaths } from '../docs/.vitepress/theme/utils/evolutionPaths.ts';

const pathsFor = buildEvolutionPaths(dex.list);
const ids = path => path.map(stage => stage.id);

test('every stage shows the full chain with the condition on the incoming step', () => {
  for (const id of [1, 2, 3]) {
    const [path] = pathsFor(id);
    assert.deepEqual(ids(path), [1, 2, 3]);
    assert.deepEqual(path.map(stage => stage.via?.cond), [undefined, 'Lv.16', 'Lv.32']);
  }
  const [aurorus] = pathsFor(699);
  assert.deepEqual(ids(aurorus), [698, 699]);
  assert.equal(aurorus[1].via.cond, 'Lv.39 · 夜晚');
  assert.match(aurorus[1].via.condEn, /Night/);
  assert.deepEqual(pathsFor(70031), []); // Mega Venusaur is a separate form.
});

test('branching families keep the selected path first and preserve item sources', () => {
  const eevee = pathsFor(700);
  assert.equal(eevee.length, 8);
  assert.deepEqual(ids(eevee[0]), [133, 700]);
  assert.ok(eevee.every(path => path[1].via.itemSource.first.en));
  assert.deepEqual(pathsFor(267).map(ids), [[265, 266, 267], [265, 268, 269]]);
  assert.equal(pathsFor(66601).length, 18);
  assert.deepEqual(pathsFor(414).filter(path => path.at(-1).id === 414).map(ids),
    [[412, 414], [41201, 414], [41202, 414]]);
});

test('every listed evolution is reachable from either end without inventing links', () => {
  for (const mon of dex.list) {
    const paths = pathsFor(mon.id);
    if (!mon.evoFrom && !mon.evoTo.length) assert.deepEqual(paths, []);
    else assert.ok(ids(paths[0]).includes(mon.id));
    for (const link of mon.evoTo) {
      for (const id of [mon.id, link.id]) {
        assert.ok(pathsFor(id).some(path => path.some((stage, i) =>
          stage.via === link && path[i - 1].id === mon.id)), `${mon.id} → ${link.id}`);
      }
    }
  }
});
