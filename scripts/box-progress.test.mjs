import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createRenderer, h, nextTick, ref } from 'vue';
import { createServer } from 'vite';
import { boxKey, parseBox } from '../docs/.vitepress/theme/utils/box.mjs';
import { boxProgress } from '../docs/.vitepress/theme/utils/boxProgress.mjs';
import { powerRanking, filterRanking, searchRanking } from '../docs/.vitepress/theme/utils/powerRanking.mjs';

const read = save => parseBox(JSON.stringify(save));
const mon = (id, overrides = {}) => ({ id, shiny: true, level: 100, rank: 5, taste: { up: { atk: 25 } }, ...overrides });

test('a single Shiny individual must reach all caps, even when another copy is stronger', () => {
  const mons = [
    mon(289, { shiny: false }), mon(289, { rank: 4 }), mon(289, { level: 99 }),
    mon(143, { taste: { up: { atk: 24.999 } } }), mon(382, { taste: { up: { spa: 25 } } }),
    mon(555, { taste: { up: { atk: 17.0377, def: 2 } } }), mon(248, { shiny: false })
  ];
  for (const copies of [mons, mons.toReversed()]) {
    const { training, caught } = boxProgress(read({ mons: copies }));
    assert.equal(training.get(289).shiny, true);
    assert.equal(training.get(289).level, 99);
    assert.equal(training.get(289).done, false);
    assert.equal(training.get(143).done, false);
    assert.equal(training.get(143).tastes[0].percent, 19.9);
    assert.equal(training.get(248).done, false);
    assert.equal(training.get(382).done, true);
    assert.deepEqual(training.get(382).tastes, [{ key: 'spa', percent: 20 }]);
    assert.equal(training.get(555).tastes.length, 2);
    assert.equal(training.get(555).tastes[0].percent, 16.2);
    for (const id of [55501, 72481, 73821]) assert.ok(!caught.has(id) && !training.has(id));
  }
});

test('old Box, raw saves and packed saves distinguish ownership, history and seen-only slots', () => {
  const raw = { mons: [mon(289)], under: { slots: [{ mons: [mon(143)] }] },
    pension: { mons: [{ mon: mon(382) }] }, dex: { 1: { caught: 1 }, 2: { caught: 0 }, 3: { shiny: 1 } }, seen: { 4: true } };
  const box = read(raw);
  const packed = read({ ...raw, mons: undefined, fmt: 2, mz: { dx: 1, m: raw.mons },
    dex: { 1: [1], 2: [0], 3: [null, null, null, 1] } });
  assert.deepEqual(packed, box);
  assert.deepEqual(read(box), box);
  assert.deepEqual(boxProgress(box).caught, new Set([1, 3, 143, 289, 382]));
  const legacy = boxProgress(read({ ...box, caughtDex: undefined }));
  assert.deepEqual(legacy.caught, new Set([3, 143, 289, 382]));
  assert.deepEqual([...legacy.training.keys()], [289, 143, 382]);
  assert.throws(() => read({ ...box, caughtDex: ['1'] }));
  assert.deepEqual(boxProgress(null).caught, new Set());
});

test('hiding a trained leader keeps second place and its original score', () => {
  const rows = powerRanking({ type: 'normal', stabOnly: true });
  const { training } = boxProgress(read({ mons: [mon(289)] }));
  assert.equal(rows[0].mon.id, 289);
  const visible = filterRanking(rows, { hideDone: true }, training);
  assert.deepEqual([visible[0].mon.id, visible[0].rank], [486, 2]);
  assert.deepEqual(visible, rows.slice(1));
});

test('roster filters rerank before completed entries are hidden in either ranking', () => {
  const { training } = boxProgress(read({ mons: [mon(289), mon(143, { shiny: false })] }));
  const filters = { excludeMega: true, excludeLegend: true, rarity: 'rare' };
  for (const mode of ['overall', 'damage']) {
    const rows = powerRanking({ type: 'all', stabOnly: true, mode });
    const ranked = filterRanking(rows, filters, training);
    assert.ok(ranked.every((row, i) => row.rank === i + 1));
    const visible = filterRanking(rows, { ...filters, hideDone: true }, training);
    assert.equal(visible.length, ranked.length - 1);
    assert.deepEqual(visible, ranked.filter(row => row.mon.id !== 289));
    assert.deepEqual(searchRanking(visible, '#143'), searchRanking(ranked, '#143'));
    assert.deepEqual(filterRanking(rows, { hideDone: true }, new Map()), rows);
  }
});

test('Box updates refresh both views while browser filters and manual marks stay independent', async t => {
  const server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, ssr: { noExternal: ['vitepress'] },
    server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true },
    plugins: [{ name: 'progress-locale', enforce: 'pre',
      resolveId(id) { if (id === 'vitepress') return '\0vitepress'; },
      load(id) { if (id === '\0vitepress') return "export const useData=()=>({lang:{value:'zh-CN'}})"; }
    }]
  });
  t.after(() => server.close());
  const utils = '/docs/.vitepress/theme/utils/';
  const { provideDexProgress, useDexProgress } = await server.ssrLoadModule(utils + 'dexProgress.ts');
  const { rememberFilters } = await server.ssrLoadModule(utils + 'rememberFilters.ts');
  const data = new Map([['pc-dex-caught', '[1]'], ['preferences', '{"mode":"bad","hideDone":"yes"}'],
    [boxKey, JSON.stringify(read({ mons: [mon(289)] }))]]);
  const storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  globalThis.window = Object.assign(new EventTarget(), { localStorage: storage });
  let again;
  t.after(() => {
    again?.app.unmount();
    delete globalThis.window;
    if (old) Object.defineProperty(globalThis, 'localStorage', old);
    else delete globalThis.localStorage;
  });
  const renderer = createRenderer({ createComment: () => ({}), insert() {}, remove() {}, parentNode() {}, nextSibling() {} });
  function mount() {
    const mode = ref('overall'), hideDone = ref(false);
    let progress;
    const child = { setup() {
      progress = useDexProgress();
      rememberFilters('preferences', { mode, hideDone }, { mode: ['overall', 'damage'] });
      return () => null;
    } };
    const app = renderer.createApp({ setup() { provideDexProgress(); return () => h(child); } });
    app.mount({});
    return { app, progress, mode, hideDone };
  }
  const { app, progress, mode, hideDone } = mount();
  assert.equal(mode.value, 'overall');
  assert.equal(hideDone.value, false);
  assert.deepEqual(progress.caught.value, new Set([1, 289]));
  progress.toggleDexCaught(289);
  progress.setDexCaught([289, 143], true);
  assert.equal(progress.exportDexProgress(), '[1,143]');
  mode.value = 'damage';
  hideDone.value = true;
  await nextTick();
  app.unmount();
  again = mount();
  assert.equal(again.mode.value, 'damage');
  assert.equal(again.hideDone.value, true);
  const current = again.progress;
  data.set(boxKey, JSON.stringify(read({ mons: [mon(382)] })));
  window.dispatchEvent(new Event(boxKey));
  assert.deepEqual(current.caught.value, new Set([1, 143, 382]));
  assert.ok(current.training.value.get(382).done);
  data.delete(boxKey);
  window.dispatchEvent(Object.assign(new Event('storage'), { key: boxKey }));
  assert.deepEqual(current.caught.value, new Set([1, 143]));
  assert.equal(current.training.value.size, 0);
});
