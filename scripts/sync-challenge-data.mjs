// Refresh only the challenge fields. Keep the upstream simulator, reference
// samples and other modes on their original, matching build identities.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { challengeRules, combatRules, pinBattleClock, zoneRules } from './win-battle-rules.mjs';

const file = name => new URL('../docs/.vitepress/data/' + name + '.json', import.meta.url);
const read = name => JSON.parse(readFileSync(file(name)));
const plain = obj => JSON.parse(JSON.stringify(obj));
const targets = read('win-targets');
const rules = read('win-rules');
const mega = read('mega-guide');
const { version, build, app } = read('elite-full');
const engine = process.argv[2] ? pathToFileURL(resolve(process.argv[2])) : new URL('../../sim/core/engine.mjs', import.meta.url);
const { createEngine } = await import(engine.href);
const { g, clock, manifest } = await createEngine({ fast: false, autoUpdate: false });
assert.equal(manifest.sha256, app, 'Expected the verified game bundle used by elite-full');
assert.equal(g.CONFIG.VERSION, version);
const instant = '2026-12-20T12:00:00+08:00';
clock?.(Date.parse(instant));
pinBattleClock(g, instant);

// The upstream jointSwitch flag is a version allowlist, not a game constant.
const { battle, ...combat } = plain(combatRules(g));
for (const [key, value] of Object.entries(combat)) assert.deepEqual(value, rules[key], key);
assert.equal(battle.scopedNight, rules.battle.scopedNight);
assert.equal(battle.trainerChance, rules.battle.trainerChance);
const zones = plain(zoneRules(g, combat.stats));
assert.deepEqual(zones.shinyTargets, targets.shinyTargets);
const source = { version, build, sha256: app };
const { Game, LegendZones, CONFIG } = g;
const { TIERS } = CONFIG.ELITE;
for (const z of zones.zones.filter(row => LegendZones.get(row.id).chromaOf)) {
  const base = zones.zones.find(row => row.id === LegendZones.get(z.id).chromaOf);
  assert.deepEqual(plain(LegendZones.eliteKnobs(z.id, z.id, 5, true)), base.chroma);
}
Object.assign(targets, zones, challengeRules(g, source));

const slots = 1 + CONFIG.ENEMY_HP_PER_ALLY * (CONFIG.TEAM_SIZE - 1);
for (const boss of mega.legendRaids) {
  const id = boss.foeId;
  const z = zones.extraZones.find(row => row.id === id && row.mega);
  assert.equal(z.weather, boss.weather);
  assert.deepEqual(z.damage, boss.weatherDamage);
  for (const stage of [...TIERS, 'chroma']) {
    const shiny = stage === 'chroma';
    const tier = shiny ? 5 : stage;
    const { hp } = shiny ? z.chroma : z.tiers[tier - 1];
    const state = Game.freshState();
    state.adv = { zone: { id, elite: tier, ...(shiny && { chroma: 2 }) } };
    boss.hps[stage] = Game.sandbox(state, () => Game.maxHp({
      id, level: CONFIG.MAX_LEVEL, rank: tier, elite: tier, foe: true, shiny,
      ...(shiny && { sb: targets.chromaBonus }), hpMult: slots * hp
    }));
  }
}
mega.legendHpSource = source;
for (const [name, data] of [['win-targets', targets], ['mega-guide', mega]]) {
  writeFileSync(file(name), JSON.stringify(data) + '\n');
}
console.log('Updated challenges', version, zones.shinyTargets.length, 'Mega raids', mega.legendRaids.length);
