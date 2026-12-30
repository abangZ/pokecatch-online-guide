<script setup lang="ts">
import { computed, ref } from 'vue';
import { withBase } from 'vitepress';
import plan from '../../data/core-endgame.json';
import { useLocale } from '../utils/i18n';
import CoreTeam from './CoreTeam.vue';

const props = defineProps<{ foe: number; tier: number }>();
const { t, tf, pokeName, typeName, localePath } = useLocale();
const mode = ref<'elite' | 'bloc' | 'candy'>('elite');
const foe = ref(props.foe);
const tier = ref(props.tier);
const boss = ref(plan.bloc[0].target);
const candy = ref(plan.candy[0].target);
const foes = [...new Set(plan.elite.map(row => row.target))].sort((a, b) => a - b);
const bosses = [...new Set(plan.bloc.map(row => row.target))];
const types = [...new Set(plan.candy.map(row => row.target))];
const tiers = ['I', 'II', 'III', 'IV', 'V'];
const elite = computed(() => plan.elite.find(row => row.target === foe.value && row.rank === tier.value)!);
const extra = computed(() => plan.optional.find(row => row.target === foe.value && row.rank === tier.value));
const resources = computed(() => mode.value === 'bloc'
  ? plan.bloc.filter(row => row.target === boss.value)
  : plan.candy.filter(row => row.target === candy.value));
const pct = (rate: number) => (100 * rate).toFixed(2) + '%';
</script>

<template>
  <section class="core-teams" :aria-label="t('实测配队', 'Tested teams')">
    <div class="team-filter">
      <div class="pc-seg" role="group" :aria-label="t('玩法', 'Mode')">
        <button v-for="item in (['elite', 'bloc', 'candy'] as const)" :key="item" type="button" class="pc-seg-btn"
          :class="{active: mode === item}" :aria-pressed="mode === item" @click="mode = item">
          {{ item === 'elite' ? t('精英挑战', 'Elite') : item === 'bloc' ? t('方块首领', 'Pokéblock Boss') : t('糖果工厂', 'Factory') }}
        </button>
      </div>
      <a :href="withBase(localePath('/guide/underground#core-teams'))">{{ t('地下十队', 'Underground teams') }} →</a>
    </div>
    <p>{{ t('按数字顺序上场。均为普通色 Lv.100，R0 无口味，R5 按本体较高的攻击项加成 20%，相同选特攻。点击队员查图鉴。',
      'Follow the numbered order. All are regular Lv. 100. R0 has no Taste. R5 adds 20% to the stronger attack of the base Pokémon, using SpA on ties. Select a teammate to open its Pokédex entry.') }}</p>
    <template v-if="mode === 'elite'">
      <div class="team-filter">
        <select class="pc-select" v-model="foe" :aria-label="t('精英首领', 'Elite opponent')">
          <option v-for="id in foes" :value="id" :key="id">#{{ id }} {{ pokeName(id) }}</option>
        </select>
        <div class="pc-seg" role="group" :aria-label="t('挑战阶级', 'Elite tier')">
          <button v-for="(name, index) in tiers" type="button" :key="name" class="pc-seg-btn"
            :class="{ active: tier === index + 1 }" :aria-pressed="tier === index + 1" @click="tier = index + 1">{{ name }}</button>
        </div>
      </div>
      <p class="footnote">{{ tf('共 {n} 种首领形态、{m} 场精英挑战。全队满练 R5，胜率来自独立的整队复测。',
        '{n} foe forms and {m} Elite stages. Win rates come from separate tests with all six at max R5.', { n: foes.length, m: plan.elite.length }) }}</p>
      <article v-for="row in (extra ? [elite, extra] : [elite])" :key="row.ids.join()">
        <header>
          <strong>{{ row === elite ? t('96 只核心', 'Core roster') : t('额外培养月亮伊布', 'Optional Umbreon') }}</strong>
          <b>{{ t('胜率', 'Win rate') }} {{ pct(row.wins / row.n) }}</b>
          <span>{{ row.wins.toLocaleString('en-US') }} / {{ row.n.toLocaleString('en-US') }} · {{ t('95% 置信下限', '95% lower bound') }} {{ pct(row.lower) }}</span>
        </header>
        <CoreTeam :ids="row.ids" />
      </article>
      <a :href="withBase(localePath('/guide/legendary-challenges?boss=' + foe + '&diff=' + tier))">
        {{ t('查看首领规则和其他阵容', 'Boss rules and other teams') }} →
      </a>
    </template>
    <template v-else>
      <select v-if="mode === 'bloc'" class="pc-select" v-model="boss" :aria-label="t('方块首领', 'Pokéblock Boss')">
        <option v-for="id in bosses" :value="id" :key="id">#{{ id }} {{ pokeName(id) }}</option>
      </select>
      <select v-else class="pc-select" v-model="candy" :aria-label="t('工厂属性', 'Factory type')">
        <option v-for="key in types" :value="key" :key="key">{{ typeName(key) }}</option>
      </select>
      <p class="footnote">{{ mode === 'bloc'
        ? t('按一周 5 天单味、2 天混合口味折算每战均值。彩虹糖已计入合计。', 'Per-battle means use five single-flavor days and two mixed days. Totals include rainbow candy.')
        : t('每趟只计经验糖提供的经验，神奇糖果单列。', 'XP counts only Exp. Candy per run. Rare Candy is listed separately.') }}</p>
      <article v-for="row in resources" :key="row.rank">
        <header>
          <strong>R{{ row.rank }}</strong>
          <b>{{ mode === 'bloc' ? t('方块与彩虹糖', 'Blocks + rainbow candy') : t('糖果经验', 'Candy XP') }}
            {{ row.value.toLocaleString('en-US', { maximumFractionDigits: 2 }) }}</b>
          <span>{{ mode === 'bloc' ? t('其中彩虹糖', 'Rainbow candy') : t('神奇糖果', 'Rare Candy') }} {{ row.secondary.toFixed(2) }}</span>
        </header>
        <CoreTeam :ids="row.ids" :rank="row.rank" />
      </article>
    </template>
  </section>
</template>

<style scoped>
.core-teams { container:core-team / inline-size; font-size:14px; line-height:1.6; }
.core-teams p { margin:10px 0; line-height:1.6; }
.team-filter, header { display:flex; align-items:center; flex-wrap:wrap; gap:8px 12px; }
.core-teams select { max-width:100%; }
.core-teams article { margin:12px 0; border:1px solid var(--keyline); border-radius:var(--pc-r-lg); padding:12px; }
.core-teams b, .core-teams a { color:var(--accent); font-weight:700; }
.core-teams header { margin-bottom:10px; font-variant-numeric:tabular-nums; }
.core-teams header span, .footnote { color:var(--vp-c-text-2); font-size:13px; }
.team-filter .pc-seg { max-width:100%; flex-wrap:wrap; }
@media (max-width:600px) {
  .team-filter .pc-seg-btn { padding:7px 10px; white-space:normal; }
}
</style>
