<script setup>
import { computed, onMounted, ref } from 'vue';
import { withBase } from 'vitepress';
import plan from '../../data/underground-core.json';
import { useLocale } from '../utils/i18n';
import { caveNames, caveNamesEn, caveTypes } from '../utils/undergroundThemes.mjs';
import { baysLeft, coreCaves, coreDayKey, coreDispatch, validCoreDay } from '../utils/undergroundCore.mjs';
import CoreTeam from './CoreTeam.vue';
import UndergroundTypes from './UndergroundTypes.vue';

const { isEn, t, tf, localePath } = useLocale();
const name = key => isEn.value ? caveNamesEn[key] : caveNames[key];
const letter = i => String.fromCharCode(65 + i);
const blank = count => Array(baysLeft(count)).fill('');
const sent = ref([]);
const draft = ref(blank(0));
const confirmReset = ref(false);
const unsaved = ref(false);
const trips = computed(() => coreDispatch(sent.value, draft.value));
const ready = computed(() => draft.value.length && !draft.value.includes(''));
const wave = computed(() => 1 + Math.floor(sent.value.length / plan.slots));
const delta = (plan.shards - plan.priorShards).toFixed(1);

onMounted(() => {
  try {
    const day = JSON.parse(sessionStorage.getItem(coreDayKey) || 'null');
    if (day && validCoreDay(day.sent, day.draft)) {
      sent.value = day.sent;
      draft.value = day.draft;
    }
  } catch {
    unsaved.value = true;
  }
});
function save() {
  confirmReset.value = false;
  try {
    if (sent.value.length || draft.value.some(Boolean)) {
      sessionStorage.setItem(coreDayKey, JSON.stringify({ sent: sent.value, draft: draft.value }));
    } else sessionStorage.removeItem(coreDayKey);
    unsaved.value = false;
  } catch {
    unsaved.value = true;
  }
}
function record() {
  if (!ready.value) return;
  sent.value = [...sent.value, ...draft.value];
  draft.value = blank(sent.value.length);
  save();
}
function undo() {
  if (!sent.value.length) return;
  const start = Math.floor((sent.value.length - 1) / plan.slots) * plan.slots;
  draft.value = sent.value.slice(start);
  sent.value = sent.value.slice(0, start);
  save();
}
function reset() {
  sent.value = [];
  draft.value = blank(0);
  save();
}
</script>

<template>
  <section class="mine" :aria-label="t('核心十队', 'Ten core teams')">
    <header>
      <strong>{{ t('四坑派遣 · 4 + 4 + 2', 'Four bays · 4 + 4 + 2') }}</strong>
      <span>{{ tf('日均 {n} 真碎片', '{n} shards/day', { n: plan.shards.toFixed(1) }) }}</span>
      <span>{{ tf('日均 {n} 分钟', '{n} min/day', { n: Math.round(plan.minutes) }) }}</span>
    </header>
    <p>{{ tf('从第 {floor} 层出发，按坑位从左到右选洞。每波全部收回后再填新洞，最后一波只用前两坑。30 只全自有，每队每天用一次。',
      'Start at floor {floor} and select caves in bay order. Collect the whole wave before filling new caves. Use the first two bays for the last wave. All 30 are owned, each team goes once.', { floor: plan.from }) }}</p>
    <details>
      <summary>{{ t('队伍练度与日均收益', 'Builds and daily averages') }}</summary>
      <p>{{ tf('普通色 Lv.100、R5，本体物攻较高练辣，否则练涩，主攻 +20%。同一游戏版本下，新旧各模拟 {n} 天。新队日均 {eq} 等效碎片，其中真碎片比旧队多 {gain}，95% 置信区间为 +{low} 至 +{high}。收完十趟平均多用 {time} 分钟。',
        'Regular Lv. 100 R5 with +20% Atk if base Atk is higher, otherwise SpA. Both plans ran for {n} days on the same build. The new teams averaged {eq} shard equivalents per day, with {gain} more actual shards (95% interval +{low} to +{high}). Ten trips took {time} more minutes on average.', {
        n: plan.days, eq: Math.round(plan.equivalent).toLocaleString('en-US'), gain: delta,
        low: plan.ci[0].toFixed(1), high: plan.ci[1].toFixed(1), time: (plan.minutes - plan.priorMinutes).toFixed(1)
      }) }}</p>
      <p>{{ t('每个坑按该洞的实测等效碎片排序，选择今天还没派过的第一队。等效碎片含晶洞按宝石商店价的折算，不能全部用来消费。这里的日均值是整套方案的统计，实际收益随洞窟变化。',
        'For each bay, use the first unused team ranked by tested shard equivalents in that cave. Equivalents include geodes at gem shop prices. Only actual shards can be spent. Averages describe the full plan. Cave draws affect each day.') }}</p>
      <a :href="withBase(localePath('/guide/core-growth'))">{{ t('查每只成员的逐洞收益', 'Compare individual cave gains') }} →</a>
    </details>
    <div class="dispatch">
      <div class="action-bar" role="status">
        <strong v-if="draft.length">{{ tf('第 {n} 波', 'Wave {n}', { n: wave }) }}</strong>
        <strong v-else>{{ t('十趟已记录', 'All ten trips logged') }}</strong>
        <span>{{ t('已派遣', 'Dispatched') }} {{ sent.length }} / {{ plan.teams.length }}</span>
      </div>
      <div v-if="draft.length" class="bays">
        <div v-for="(cave, i) in draft" :key="wave + '-' + i" class="bay">
          <label>
            <span>{{ tf('坑位 {n}', 'Bay {n}', { n: i + 1 }) }}</span>
            <select v-model="draft[i]" class="pc-select" @change="save">
              <option value="">{{ t('选择洞窟', 'Select cave') }}</option>
              <option v-for="key in coreCaves" :value="key" :key="key" :disabled="key !== cave && draft.includes(key)">{{ name(key) }}</option>
            </select>
          </label>
          <template v-if="trips[sent.length + i]">
            <div class="pick">
              <strong>{{ tf('{id} 队', 'Team {id}', { id: letter(trips[sent.length + i].team) }) }}</strong>
              <UndergroundTypes :types="caveTypes[cave]" />
            </div>
            <CoreTeam :ids="plan.teams[trips[sent.length + i].team]" />
          </template>
          <small v-else-if="cave">{{ t('请先选前面的洞窟', 'Fill earlier bays first') }}</small>
        </div>
      </div>
      <div class="action-bar">
        <button v-if="draft.length" class="record" type="button" :disabled="!ready" @click="record">
          {{ t('记录本波派遣', 'Log this wave') }}
        </button>
        <button v-if="sent.length" type="button" @click="undo">{{ t('撤回上一波', 'Undo last wave') }}</button>
        <button v-if="!confirmReset && (sent.length || draft.some(Boolean))" type="button" @click="confirmReset = true">
          {{ t('重新开始', 'Start over') }}
        </button>
        <template v-if="confirmReset">
          <button type="button" @click="reset">{{ t('确认清空本轮', 'Clear this day') }}</button>
          <button type="button" @click="confirmReset = false">{{ t('取消', 'Cancel') }}</button>
        </template>
      </div>
      <small>{{ unsaved ? t('浏览器未保存进度。', 'Progress could not be saved.')
        : t('仅在本标签页记录。新的一天请点「重新开始」。', 'Saved in this tab. Start over for a new day.') }}</small>
    </div>
    <div class="action-bar"><strong>{{ t('十队名单与出战顺序', 'Teams and battle order') }}</strong></div>
    <div class="roster">
      <article v-for="(ids, i) in plan.teams" :key="i" class="team-card">
        <div class="pick">
          <strong>{{ tf('{id} 队', 'Team {id}', { id: letter(i) }) }}</strong>
          <template v-for="trip in trips.slice(0, sent.length)" :key="trip.team">
            <span v-if="trip.team === i">{{ tf('第 {w} 波 · 坑位 {b}', 'Wave {w} · Bay {b}', { w: trip.wave, b: trip.bay }) }} · {{ name(trip.cave) }}</span>
          </template>
        </div>
        <CoreTeam :ids="ids" />
      </article>
    </div>
  </section>
</template>

<style scoped>
.mine { font-size:14px; font-variant-numeric:tabular-nums; }
.mine p { line-height:1.65; margin:8px 0; }
.mine details { margin:8px 0 14px; }
.mine summary, .mine a { cursor:pointer; color:var(--accent); font-weight:650; }
.mine header, .action-bar, .pick { display:flex; align-items:center; flex-wrap:wrap; gap:6px 12px; }
.mine header { margin-top:14px; padding:12px; background:var(--tint); border-radius:var(--pc-r-md); }
.mine header span, .pick strong { font-weight:700; color:var(--ug-good); }
.action-bar { justify-content:flex-start; margin:10px 0; }
.action-bar strong { font-size:16px; }
.dispatch { padding:2px 12px 12px; margin-bottom:20px; border:1px solid var(--keyline); border-radius:var(--pc-r-lg); }
.bays, .roster { display:grid; gap:10px; grid-template-columns:repeat(2,minmax(0,1fr)); }
.bay, .team-card { padding:10px; border:1px solid var(--keyline); border-radius:var(--pc-r-md); }
.bay label { display:flex; flex-wrap:wrap; gap:6px 10px; align-items:center; font-weight:650; }
.bay select { flex:1; max-width:100%; min-height:38px; }
.pick { margin:6px 0; }
.pick span { color:var(--ug-tone); font-size:13px; }
.team-card .pick { margin-top:0; }
.action-bar button { border:1px solid var(--keyline); min-height:38px; padding:5px 11px; color:var(--ug-tone); cursor:pointer; border-radius:var(--pc-r-md); font-weight:650; }
.action-bar .record { color:white; background:#125883; }
.action-bar button:disabled { opacity:.5; cursor:default; }
.mine small { font-size:13px; color:var(--vp-c-text-2); }
@container underground (max-width:690px) { .bays, .roster { grid-template-columns:1fr; } }
</style>
