<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue';
import { withBase } from 'vitepress';
import { data as rosterData } from '../utils/corePools.data';
import { matchPriority, defaultWeights, priorityScore, scoreModes, withTeammates, type ScoreMode, type ScorePolicy, type SortKey, type Teammates } from '../utils/corePriority';
import { caveNames, caveNamesEn } from '../utils/undergroundNames.mjs';
import { RARITY_ORDER, rarityLabel, type RarityKey } from '../utils/rarity';
import { useBox } from '../utils/useBox';
import { coreTraining } from '../utils/coreTraining.mjs';
import CoreTrainingStatus from './CoreTrainingStatus.vue';
import { useCorePoolLabels } from './corePoolLabels';
import measurements from '../../data/core-priority.json';
import plan from '../../data/core-endgame.json';
import CoreEndgameTeams from './CoreEndgameTeams.vue';
import { useLocale } from '../utils/i18n';
import { openQuickDex } from '../utils/quickDex';
import { pokemonSpriteUrl } from '../utils/sprite';
import { getTypeTextColor } from '../utils/typeColor';
import dex from '../../data/pokemon-index.json';
import meta from '../../data/meta.json';

const { isEn, t, tf, pokeName, typeName, localePath } = useLocale();
const data = { ...rosterData, priority: matchPriority(rosterData.members, measurements) };
type Member = typeof data.members[number];
type Form = Member['forms'][number];
type Filter = 'all' | Member['role'];
const pool = ref<Filter>('all');
const rarity = ref<RarityKey | 'any'>('any');
const sort = ref<SortKey>('overall');
const view = ref<'scores' | 'teams' | 'starters'>('scores');
const views = ref<HTMLElement | null>(null);
const team = ref({ foe: 720, tier: 5 });
const hoopa = plan.elite.find(row => row.target === 720 && row.rank === 5)!;
const withUmbreon = plan.optional.find(row => row.rank === 5)!;
const rate = (row: typeof hoopa) => (100 * row.wins / row.n).toFixed(2) + '%';
onMounted(() => {
  if (window.location.hash === '#core-teams') view.value = 'teams';
});
const policy = ref<ScorePolicy>('score');
const teammates = ref<Teammates>('both');
const policies = {
  score: ['平均收益', 'Mean gain'],
  stableScore: ['稳健收益', 'Conservative gain']
} as const;
const weights = ref({ ...defaultWeights });
const sumWeights = computed(() => scoreModes.reduce((sum, mode) => sum + weights.value[mode], 0));
const availableRarities = RARITY_ORDER.filter(key => Object.values(data.priority.rows).some(row => row.rarity === key));
const scoreDialog = ref<HTMLDialogElement | null>(null);
const detail = ref<Member | null>(null);
const breakdown = computed(() => {
  if (!detail.value) return [];
  const row = withTeammates(data.priority.rows[detail.value.key], teammates.value);
  return scoreModes.flatMap(mode => {
    const result = row[mode];
    return result ? [{ mode, ...result }] : [];
  });
});
async function showScores(member: Member) {
  detail.value = member;
  await nextTick();
  scoreDialog.value?.showModal();
}
const eliteDialog = ref<HTMLDialogElement | null>(null);
const selected = ref<{ form: Form; role: Member['role'] } | null>(null);
const numerals = ['', 'I', 'II', 'III', 'IV', 'V'];
async function showElite(form: Form, role: Member['role']) {
  selected.value = { form, role };
  await nextTick();
  eliteDialog.value?.showModal();
}
// The separate Shiny archive is not part of the measured Elite coverage.
function stageLabel(form: Form): string {
  const regular = form.elite.reduce((n, row) => n + row.tiers.length, 0);
  const shiny = form.elite.filter(row => row.shiny).length;
  return [
    regular && t(`精英 ${regular}`, `Elite ${regular}`),
    shiny && t(`异色 ${shiny}`, `Shiny ${shiny}`)
  ].filter(Boolean).join(' · ');
}
async function openTeam(foe: number, tier: number) {
  eliteDialog.value?.close();
  team.value = { foe, tier };
  view.value = 'teams';
  await nextTick();
  views.value?.scrollIntoView({ block: 'start' });
}
function shinyLink(bossId: number) {
  return withBase(localePath('/guide/legendary-challenges?boss=' + bossId + '&diff=chroma'));
}
const query = ref('');
const types = meta.types as Record<string, { color: string }>;
const index = dex as Record<string, { nameZh: string; nameEn: string; types: string[] }>;
const activities = {
  underground: ['地下通道', 'Underground'],
  boss: ['宝可方块首领', 'Pokéblock Boss'],
  factory: ['糖果工厂', 'Candy Factory']
} as const;
const shortNames = {
  underground: ['地下', 'UG'], boss: ['方块', 'Boss'], factory: ['工厂', 'Factory']
} as const;
const localize = (pair: readonly [string, string]) => t(pair[0], pair[1]);
const labels = { ...activities, elite: ['精英挑战', 'Elite battles'], overall: ['综合', 'Overall'] } as const;
const units = {
  underground: ['每趟等效碎片', 'Shard equivalents per trip'], boss: ['方块与彩虹糖', 'Blocks + rainbow candy'],
  factory: ['糖果经验', 'Candy XP'], elite: ['胜率', 'Win rate']
} as const;
function metric(mode: ScoreMode, value: number) {
  if (mode === 'elite') return (value * 100).toFixed(1) + '%';
  return value.toLocaleString(isEn.value ? 'en-US' : 'zh-CN', { maximumFractionDigits: 2 });
}
function lift(mode: ScoreMode, before: number, after: number) {
  const change = after - before;
  if (mode !== 'elite' && !before) return '—';
  const value = mode === 'elite' ? change * 100 : change / before * 100;
  return (value > 0 ? '+' : '') + value.toFixed(1) + (mode === 'elite' ? t(' 个百分点', ' pp') : '%');
}
const { name, formNames, purpose } = useCorePoolLabels();
const roster = data.members.map(member => {
  const modes = [...new Set(member.forms.flatMap(form => form.modes))];
  const terms = member.forms.flatMap(({ id, name }) => [name, index[id].nameZh, index[id].nameEn, formNames[id] || '']);
  return { ...member, modes, priority: data.priority.rows[member.key], text: [...terms, index[member.key].nameZh, index[member.key].nameEn].join(' ').toLowerCase() };
});
const { box, error: boxError } = useBox();
const hideDone = ref(false);
// The optional goal follows the same Box criteria but has no rank or progress slot.
const training = computed(() => box.value
  ? coreTraining([...roster, { key: 197, role: 'endgame' }], box.value.mons, box.value.shinyDex)
  : null);
const showOptional = computed(() => {
  const term = query.value.trim().toLowerCase();
  return pool.value === 'all' && rarity.value === 'any' && ['overall', 'elite'].includes(sort.value)
    && !(hideDone.value && training.value?.get(197)?.done)
    && (!term || /^#?197$/.test(term) || [index[197].nameZh, index[197].nameEn].some(n => n.toLowerCase().includes(term)));
});
const endgame = roster.filter(m => m.role === 'endgame').sort((a, b) => b.modes.length - a.modes.length || b.forms.length - a.forms.length || a.key - b.key);
const battles = roster.filter(m => m.role === 'battle').sort((a, b) => Number(b.outside) - Number(a.outside));
const gates = roster.filter(m => m.role === 'gate');
const pools = computed(() => [
  { id: 'all', label: t('全部', 'All'), count: roster.length },
  { id: 'endgame', label: t('终局出战', 'Endgame'), count: endgame.length },
  { id: 'battle', label: t('前置出战', 'Unlock battles'), count: battles.length },
  { id: 'gate', label: t('持有或带队', 'Keep or bring'), count: gates.length }
] as const);
const hasProductionModes = computed(() => pool.value === 'all' || pool.value === 'endgame');
function selectPool(next: Filter) {
  pool.value = next;
  if (!hasProductionModes.value) sort.value = 'overall';
}
function reset() {
  selectPool('all');
  hideDone.value = false;
  rarity.value = 'any';
  sort.value = 'overall';
  teammates.value = 'both';
  query.value = '';
}
const matches = computed(() => {
  const search = query.value.trim().toLowerCase();
  const id = /^#?\d+$/.test(search) ? Number(search.replace('#', '')) : null;
  const groups = [
    { title: t('池 1 · 终局出战', 'Pool 1 · Endgame'), rows: endgame, hint: t('分数越高，越推荐优先培养', 'Higher scores get priority') },
    { title: t('池 2 · 前置出战', 'Pool 2 · Battle prerequisites'), rows: battles, hint: t('按获取路线标注进阶', 'Ranks for this route') },
    { title: t('池 2 · 只需持有或带队', 'Pool 2 · Ownership or party checks'), rows: gates, hint: t('这条获取路线无需专门培养', 'No training needed for this route') }
  ];
  return groups.map(group => ({
    ...group,
    rows: group.rows
      .map(member => ({ ...member, priority: withTeammates(member.priority, teammates.value) }))
      .filter(member => {
        if (pool.value !== 'all' && member.role !== pool.value) return false;
        if (rarity.value !== 'any' && member.priority.rarity !== rarity.value) return false;
        if (sort.value !== 'overall' && !member.priority[sort.value]) return false;
        return id === null ? member.text.includes(search) : member.key === id || member.forms.some(form => form.id === id);
      })
      .map(member => ({
        ...member, status: training.value?.get(member.key),
        score: priorityScore(member.priority, sort.value, weights.value, policy.value)
      }))
      .sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
  })).filter(group => group.rows.length);
});
const matchingCount = computed(() => matches.value.reduce((n, group) => n + group.rows.length, 0));
const completed = computed(() => matches.value.reduce((n, group) =>
  n + group.rows.filter(m => m.status?.done).length, 0));
const sections = computed(() => hideDone.value && training.value
  ? matches.value.map(group => ({ ...group, rows: group.rows.filter(m => !m.status.done) }))
      .filter(group => group.rows.length)
  : matches.value);
const total = computed(() => sections.value.reduce((count, section) => count + section.rows.length, 0));
</script>

<template>
  <div id="core-teams" ref="views" class="pc-seg core-switch" role="group" :aria-label="t('核心养成内容', 'Core training views')">
    <button class="pc-seg-btn" :class="{ active: view === 'scores' }" :aria-pressed="view === 'scores'" @click="view = 'scores'">
      {{ t('养成评分', 'Training scores') }} <span>v{{ data.priority.version }}</span>
    </button>
    <button class="pc-seg-btn" :class="{ active: view === 'teams' }" :aria-pressed="view === 'teams'" @click="view = 'teams'">
      {{ t('实测配队', 'Tested teams') }}
    </button>
    <button class="pc-seg-btn" :class="{ active: view === 'starters' }" :aria-pressed="view === 'starters'" @click="view = 'starters'">
      {{ t('8 + 4 起步方案', '8 + 4 starters') }}
    </button>
  </div>
  <CoreEndgameTeams v-if="view === 'teams'" v-bind="team" />
  <div v-if="view === 'starters'">
    <p class="reference-note">{{ t('这套起步方案保留原有的 6 种洞窟和 15 种开局。新版 12 种洞窟的实测收益见养成评分。',
      'This starter plan covers the original six caves and 15 openings. Training scores cover all 12 current caves.') }}</p>
    <slot />
  </div>
  <div v-show="view === 'scores'" class="core-growth">
    <div class="changes">
      <strong>{{ t('本期调入', 'New to the 96') }}</strong>
      <button v-for="[, id] in plan.swaps" :key="id" type="button" @click="reset(); query = String(id)">
        <img :src="pokemonSpriteUrl(id)" width="32" height="32" alt="" />{{ pokeName(id) }}
      </button>
      <a :href="withBase(localePath('/guide/growth-route'))">{{ t('养成路线', 'Growth Route') }} →</a>
      <a :href="withBase(localePath('/guide/underground#core-teams'))">{{ t('地下十队', 'Underground teams') }} →</a>
    </div>
    <div class="controls">
      <div class="pc-seg" role="group" :aria-label="t('核心池', 'Training pool')">
        <button v-for="item in pools" :key="item.id" type="button" class="pc-seg-btn"
          :class="{ active: pool === item.id }" :aria-pressed="pool === item.id" @click="selectPool(item.id)">
          {{ item.label }} <span>{{ item.count }}</span>
        </button>
      </div>
      <select v-if="hasProductionModes" v-model="sort" class="pc-select sort" :aria-label="t('按玩法筛选和排序', 'Filter and rank by mode')">
        <option value="overall">{{ t('综合评分 ↓', 'Overall score ↓') }}</option>
        <template v-for="mode in scoreModes" :key="mode">
          <option :value="mode">{{ localize(labels[mode]) }} ↓</option>
        </template>
      </select>
      <select v-if="hasProductionModes && sort !== 'elite'" v-model="teammates" class="pc-select" :aria-label="t('资源队友练度', 'Resource teammates')">
        <option value="both">{{ t('两档队友', 'Both team levels') }}</option>
        <option value="r0">{{ t('队友裸 R0', 'Bare R0 teammates') }}</option>
        <option value="r5">{{ t('队友满练 R5', 'Max R5 teammates') }}</option>
      </select>
      <select v-model="rarity" class="pc-select" :aria-label="t('筛选稀有度', 'Filter by rarity')">
        <option value="any">{{ t('全部稀有度', 'All rarities') }}</option>
        <option v-for="key in availableRarities" :key="key" :value="key">{{ rarityLabel(key, isEn) }}</option>
      </select>
      <input v-model="query" type="search" class="pc-input" :placeholder="t('搜索名称或编号', 'Name or ID')"
        :aria-label="t('搜索名称或编号', 'Search name or ID')" />
    </div>
    <div v-if="training" class="box-progress">
      <a :href="withBase(localePath('/tools/box'))">{{ t('我的 Box', 'My Box') }} →</a>
      <span role="status">{{ t('已完成', 'Complete') }} <strong>{{ completed }} / {{ matchingCount }}</strong></span>
      <progress :value="completed" :max="matchingCount || 1" :aria-label="t('养成进度', 'Training progress')" />
      <label><input type="checkbox" v-model="hideDone" /> {{ t('隐藏已完成', 'Hide completed') }}</label>
      <details class="criteria">
        <summary>{{ t('养成标准', 'Training goals') }}</summary>
        <p>{{ t('所有池的非传说成员只看 Box 里的异色。图鉴登记过但已不持有的异色不计入完成。传说、幻之宝可梦及其独立形态两种颜色均可完成，未完成时优先显示异色进度。',
          'Only owned Shinies count for non-legendaries in every pool. A Shiny Dex entry alone does not count. Legendary and Mythical Pokémon, including their separate forms, can qualify in either color. Unfinished cards prefer the Shiny.') }}</p>
        <p>{{ t('终局出战需要同一只达到 Lv.100、R5，主攻口味加成达到 20%。物攻较高练辣，否则练涩。普通超级进化和本体共用进度。',
          'Endgame requires one individual at Lv. 100, R5 and a 20% boost to the stronger attack (SpA on ties). Regular Mega forms share progress with their base form.') }}</p>
        <p>{{ t('前置出战按 Lv.100 和卡片要求的阶级与口味判断。持有或带队只检查符合条件的个体，不代表已完成解锁任务。',
          'Unlock battlers need Lv. 100 and the listed rank and taste. Ownership checks only confirm an eligible individual, not quest completion.') }}</p>
      </details>
    </div>
    <div v-else class="box-link">
      <span v-if="boxError" role="alert">{{ boxError }}</span>
      <a :href="withBase(localePath('/tools/box'))">{{ t('导入我的 Box，查看养成进度', 'Import My Box to track training') }} →</a>
    </div>
    <div class="scope">
      <div class="pc-seg policy" role="group" :aria-label="t('评分方式', 'Scoring method')">
        <button v-for="(label, key) in policies" :key="key" class="pc-seg-btn"
          :class="{ active: policy === key }" :aria-pressed="policy === key" @click="policy = key">
          {{ localize(label) }}
        </button>
      </div>
      <a class="ledger" :href="withBase(localePath('/guide/core-pokemon-pools'))">{{ t('对照形态与获取条件', 'Forms and unlock requirements') }} →</a>
      <span role="status">{{ tf('共 {n} 个成员', total === 1 ? '1 member' : '{n} members', { n: total }) }}</span>
      <button v-if="(training && hideDone) || query || pool !== 'all' || rarity !== 'any' || sort !== 'overall' || teammates !== 'both'" type="button" class="reset" @click="reset">
        {{ t('重置筛选', 'Reset filters') }}
      </button>
      <details class="rules scoring">
        <summary>{{ t('综合权重与评分', 'Weights & scoring') }} · v{{ data.priority.version }}</summary>
        <div class="weights">
          <label v-for="mode in scoreModes" :key="mode">
            <span>{{ localize(labels[mode]) }}</span>
            <output>{{ sumWeights ? Math.round(100 * weights[mode] / sumWeights) + '%' : '—' }}</output>
            <input type="range" v-model.number="weights[mode]" min="0" max="100" step="5"
              :aria-label="localize(labels[mode])" />
          </label>
        </div>
        <button class="reset" type="button" @click="weights = { ...defaultWeights }">{{ t('恢复默认权重', 'Restore default weights') }}</button>
        <div class="explanation">
          <p>{{ t('同一推荐阵容、站位和随机种子下，仅将目标从满级非异色 R0 无口味练到 R5，较高的攻击项加成 20%（同值取特攻）。假定已有出战形态，不计获取和培养成本。',
            'Same lineup, order and seeds. Only the target changes, from non-Shiny Lv. 100 R0 without Taste to R5 with +20% to its stronger attack (SpA on ties). Assumes forms are available and excludes costs.') }}</p>
          <p>{{ tf('地下 10 队各测 {n} 种洞窟，均从第 {floor} 层出发。每种洞窟等权，队友分别为裸 R0 和满练 R5。单趟收益为真碎片加晶洞对应宝石的商店价，派遣时间另列，不参与计分。',
            'All 10 teams start at floor {floor} in each of {n} equally weighted caves, with bare R0 and fully trained R5 teammates. Each trip counts shards plus geodes at gem shop prices. Time is shown separately.', { n: data.priority.themes.length, floor: measurements.undergroundFrom }) }}</p>
          <p>{{ t('方块与工厂按 R0 和 R5 两套名单及对应的队友练度测试。选择队友练度后，只统计该档出战的场景，精英分不变。方块按 5 个工作日和 2 个周末日加权，每颗彩虹糖和普通方块各算 1。工厂只计经验糖。',
            'Boss and Factory use the R0 and R5 lineups at their respective training levels. Selecting a level counts only those appearances and leaves Elite unchanged. Blocks and rainbow candies count equally, weighted for five weekdays and two weekend days. Factory counts XP candy only.') }}</p>
          <p>{{ tf('精英按 63 种首领形态的 I–V 阶逐场计分，队友为满练 R5。额外推荐和异色捕获不计分。每个场景的养成前后配对实测，精英各 {n} 场，其余各 {m} 场。',
            'All five tiers for each of 63 Elite foe forms count, with teammates at max R5. Optional teams and Shiny catches do not count. Each scenario uses {n} paired trials for Elite and {m} for other modes.', { n: data.priority.runs.elite, m: data.priority.runs.boss }) }}</p>
          <p>{{ t('平均收益将出战场景的平均增量相加。稳健收益再减去配对总增量的 1.96 倍标准误，减少偶然高收益的影响。两种算法都按各玩法第一名折算为 100 分，非正值记 0。综合分按上方权重加权，未出战项记 0。点分数查看明细。',
            'Mean gain sums the average gains across appearances. Conservative gain subtracts 1.96 standard errors of the paired total. Both scale the highest gain in each mode to 100 and floor nonpositive gains at zero. Overall scores use the weights above, with missing modes contributing zero. Select a score for details.') }}</p>
        </div>
      </details>
      <details class="rules">
        <summary>{{ t('入选规则', 'Selection') }} · {{ t('名单基准', 'Roster baseline') }} v{{ data.version }}</summary>
        <div class="explanation">
          <p>{{ t('池 1 有 72 只。地下十队占 30 只，方块首领新增 39 只，工厂再加水君，精英再加坦克臭鼬和暴雪王。',
            'Pool 1 has 72 members. Underground uses 30, Pokéblock Boss adds 39, Factory adds Suicune, and Elite adds Skuntank and Abomasnow.') }}</p>
          <p>{{ t('核心名单考虑难关覆盖，综合分衡量各项收益之和。超级暴雪王只在基格尔德 I–V 出战，综合排名靠后。主攻基格尔德时可先练它和冰伊布。',
            'The roster covers tough stages. Scores measure gains across modes. Mega Abomasnow only fights Zygarde I–V, so its overall rank is low. Train it alongside Glaceon if Zygarde is your next goal.') }}</p>
          <p>{{ t('普通超级进化和基础形态共用个体。独立捕获的传说超级进化、原始形态分别计算。两池共 96 个成员、105 个形态，普通和异色可能需要分别捕获。',
            'Regular Mega Evolutions share a slot with their base form. Separately caught legendary Megas and Primal forms count individually. The two pools cover 96 members and 105 forms. Regular and Shiny variants may require separate catches.') }}</p>
          <p>{{ t('池 2 沿用原名单的获取前置，假设已有 54 只满级、非异色、无口味的 R0 成员。新版养成路线有独立的开局清单，请按路线页准备。',
            'Pool 2 retains the original prerequisites, assuming 54 non-Shiny Lv. 100 R0 Pokémon without Taste. The updated Growth Route has its own starting checklist.') }}</p>
          <a :href="withBase(localePath('/guide/growth-route'))">{{ t('查看养成路线', 'View Growth Route') }}</a>
        </div>
      </details>
    </div>
    <aside v-if="showOptional" class="optional">
      <button type="button" class="extra-mon" @click="openQuickDex(197)">
        <img :src="pokemonSpriteUrl(197)" width="48" height="48" alt="" />
        <strong>{{ t('额外推荐', 'Optional') }} · {{ pokeName(197) }}</strong>
      </button>
      <span>{{ t('不计入 96 只和完成进度。Lv.100、R5、物攻 +20%。', 'Outside the 96 and progress total. Lv. 100, R5, Atk +20%.') }}</span>
      <button type="button" class="compare" @click="openTeam(720, 5)">
        {{ t('胡帕 V 胜率', 'Hoopa V win rate') }} {{ rate(hoopa) }} → {{ rate(withUmbreon) }} · {{ t('对比阵容', 'Compare teams') }}
      </button>
      <CoreTrainingStatus v-if="training" :status="training.get(197)" />
    </aside>
    <p v-if="policy === 'stableScore'" class="reference-note">{{ t('已按稳健收益排序。抽样波动越大，扣分越多。分数接近时可视为同档。',
      'Ranked by conservative gain. Noisier estimates receive a larger deduction. Treat similar scores as ties.') }}</p>
    <div v-if="!sumWeights && sort === 'overall'" role="alert" class="weight-warning">
      {{ t('请至少为一种玩法设置权重。', 'Assign weight to at least one mode.') }}
      <button class="reset" type="button" @click="weights = { ...defaultWeights }">{{ t('恢复默认权重', 'Restore default weights') }}</button>
    </div>
    <div v-if="!total && matchingCount" role="status" class="empty">
      {{ t('当前筛选下的成员都已完成。', 'All matching members are complete.') }}
      <button class="reset" type="button" @click="hideDone = false">{{ t('显示已完成', 'Show completed') }}</button>
    </div>
    <div v-else-if="!total && !showOptional" role="status" class="empty">{{ t('没有符合条件的成员。请换个名称、编号或重置筛选。', 'No matches. Try another name or ID, or reset the filters.') }}</div>
    <section v-for="group in sections" :key="group.title" :aria-label="group.title">
      <div class="pc-section-title" role="heading" aria-level="2">
        <span>{{ group.title }} <strong>{{ group.rows.length }}</strong></span>
        <span class="hint">{{ group.hint }}</span>
      </div>
      <p v-if="group.rows.some(m => m.key === 226)" class="risk">
        {{ t('原名单的异色捕获测试中，异色巨翅飞鱼队挑战异色原始固拉多 4,096 次，获胜 287 次、捕获 4 次。这组历史结果不计入评分。', 'In the original trials against Shiny Primal Groudon, the Shiny Mantine team won 287 times and made 4 catches in 4,096 attempts. These historical results do not affect scores.') }}
      </p>
      <div class="member-grid" :class="{ tracked: training, prerequisites: group.rows[0].role !== 'endgame' }">
        <div v-for="(m, pos) in group.rows" :key="m.key" class="member" :class="{ shared: m.forms.length > 1 }">
          <div class="member-forms">
            <span v-if="m.forms.length > 1" class="shared-note">{{ t('共用个体', 'Shared') }}</span>
            <div v-for="form in m.forms" :key="form.id" class="form"
              :style="{ '--type': types[index[form.id].types[0]].color }">
              <button type="button" class="dex-link" @click="openQuickDex(form.id)"
                :aria-label="tf('查看{name}图鉴', 'View {name} in Pokédex', { name: name(form) })">
                <span class="number">#{{ form.id }}</span>
                <span v-if="m.outside" class="outside">{{ t('起始池外', 'Not in start') }}</span>
                <span class="sprite"><img :src="pokemonSpriteUrl(form.id)" width="64" height="64" alt="" loading="lazy" /></span>
                <span class="name">{{ name(form) }}</span>
                <span class="types">
                  <span v-for="type in index[form.id].types" :key="type" class="pc-type-pill"
                    :style="{ backgroundColor: types[type].color, color: getTypeTextColor(type) }">{{ typeName(type) }}</span>
                </span>
                <span v-if="m.role === 'endgame' && form.modes.length" class="modes">
                  <span v-for="mode in form.modes" :key="mode" :class="{ selected: sort === mode }" :title="localize(activities[mode])">
                    {{ localize(shortNames[mode]) }}
                  </span>
                </span>
                <span v-else-if="m.role !== 'endgame'" class="purpose">{{ purpose(m, m.status?.shinyOnly) }}</span>
                <span v-else class="purpose">{{ t('精英专用', 'Elite only') }}</span>
              </button>
              <button v-if="form.elite.length" type="button" class="battle-tag" aria-haspopup="dialog"
                :aria-label="tf('查看{name}的{label}', 'View {name}: {label}', { name: name(form), label: stageLabel(form) })"
                @click="showElite(form, m.role)">
                {{ stageLabel(form) }}
                <span class="vpi-arrow-right" aria-hidden="true" />
              </button>
            </div>
          </div>
          <CoreTrainingStatus v-if="m.status" :status="m.status" :gate="m.role === 'gate'" />
          <button v-if="m.score !== null" type="button" class="score" aria-haspopup="dialog"
            :aria-label="name(m.forms[0]) + ' · ' + localize(labels[sort]) + ' ' + m.score.toFixed(1)"
            @click="showScores(m)">
            <span v-if="m.role === 'endgame'" class="place">{{ pos + 1 }}</span>
            <span>{{ sort === 'overall' ? localize(labels.overall) : sort === 'elite' ? t('精英', 'Elite') : localize(shortNames[sort]) }}</span>
            <strong>{{ m.score.toFixed(1) }}</strong>
            <span class="vpi-arrow-right" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
    <dialog ref="scoreDialog" class="elite-dialog" aria-labelledby="score-heading" @close="detail = null"
      @click.self="scoreDialog?.close()">
      <div v-if="detail" class="elite-content">
        <div class="elite-head">
          <img :src="pokemonSpriteUrl(detail.forms[0].id)" width="48" height="48" alt="" />
          <strong id="score-heading">{{ detail.forms.map(name).join(' / ') }} · {{ t('养满收益', 'Training gains') }}</strong>
          <button type="button" autofocus @click="scoreDialog?.close()">{{ t('关闭', 'Close') }}</button>
        </div>
        <div class="elite-list">
          <p>{{ t('满级 R0 无口味 → R5 主攻 +20%。数值为出战时的单场均值。', 'Lv. 100 R0 without Taste → R5 with +20% main attack. Values are per appearance.') }}</p>
          <p v-if="detail.role === 'endgame' && teammates !== 'both'">
            {{ tf('资源玩法仅计队友为 {tier} 的出战场景。精英队友始终为满练 R5。',
              'Resource modes count appearances with {tier} teammates only. Elite teammates are always at max R5.', { tier: teammates.toUpperCase() }) }}
          </p>
          <div v-for="row in breakdown" :key="row.mode" class="gain-row">
            <div>
              <strong>{{ localize(labels[row.mode]) }}</strong>
                <span class="hint">{{ tf(' · {n} 组', ' · {n} scenarios', { n: row.count }) }}</span>
              <strong class="points">{{ localize(policies[policy]) }} · {{ tf('{n} 分', '{n} pts', { n: row[policy].toFixed(1) }) }}</strong>
            </div>
            <div class="hint">
              <span>{{ localize(units[row.mode]) }} {{ metric(row.mode, row.before) }} → {{ metric(row.mode, row.after) }}</span>
              <strong>{{ lift(row.mode, row.before, row.after) }}</strong>
            </div>
            <small v-if="row.uncertain" class="hint">{{ t('样本中未见稳定提升', 'No clear gain in this sample') }}</small>
            <details v-if="row.caves" class="cave-results">
              <summary>{{ tf('查看 {n} 种洞窟的单趟实测', 'Compare all {n} caves per trip', { n: data.priority.themes.length }) }}</summary>
              <div class="cave-row cave-head">
                <span>{{ t('洞窟', 'Cave') }}</span>
                <span>{{ t('等效碎片', 'Shard eq.') }}</span>
                <span>{{ t('分钟', 'Minutes') }}</span>
              </div>
              <div v-for="(cave, key) in row.caves" :key="key" class="cave-row">
                <span>{{ isEn ? caveNamesEn[key] : caveNames[key] }}</span>
                <span>{{ Math.round(cave.before) }} → {{ Math.round(cave.after) }}{{ cave.uncertain ? '*' : '' }}</span>
                <span>{{ Math.round(cave.minutesBefore) }} → {{ Math.round(cave.minutesAfter) }}</span>
              </div>
              <small class="hint">{{ t('养成前 → 养成后。* 表示该洞窟的增量未超出抽样波动。', 'Before → after. * The gain is within sampling noise.') }}</small>
            </details>
          </div>
          <p>{{ t('单项分还计入出场次数。综合权重可在列表上方调整。', 'Mode scores include frequency. Adjust weights above the list.') }}</p>
        </div>
      </div>
    </dialog>
    <dialog ref="eliteDialog" class="elite-dialog" aria-labelledby="elite-heading" @close="selected = null"
      @click.self="eliteDialog?.close()">
      <div v-if="selected" class="elite-content">
        <div class="elite-head">
          <img :src="pokemonSpriteUrl(selected.form.id)" width="48" height="48" alt="" />
          <strong id="elite-heading">{{ name(selected.form) }} · {{ t('精英挑战', 'Elite Challenges') }}</strong>
          <button type="button" autofocus @click="eliteDialog?.close()">{{ t('关闭', 'Close') }}</button>
        </div>
        <p v-if="selected.role === 'gate'">{{ t('获取路线只要求持有或带队。以下精英阵容可选。', 'Only ownership or party presence is required for this route. These teams are optional.') }}</p>
        <p class="elite-summary">{{ stageLabel(selected.form) }}</p>
        <p>{{ t('选阶级查看核心实测配队。异色抓捕链接指向独立的捕获攻略，不计入评分。', 'Choose a tier to see the tested core team. Shiny capture links open a separate guide and do not count toward scores.') }}</p>
        <div class="elite-list">
          <div v-for="row in selected.form.elite" :key="row.bossId" class="elite-row">
            <span class="opponent"><img :src="pokemonSpriteUrl(row.bossId)" width="36" height="36" alt="" />{{ pokeName(row.bossId) }}</span>
            <span class="tiers">
              <button v-for="tier in row.tiers" type="button" :key="tier"
                :aria-label="tf('查看{boss}精英 {tier} 阵容', 'View {boss} Elite {tier} teams', { boss: pokeName(row.bossId), tier: numerals[tier] })"
                @click="openTeam(row.bossId, tier)">{{ numerals[tier] }}</button>
              <a v-if="row.shiny" class="shiny-link" :href="shinyLink(row.bossId)"
                :aria-label="tf('查看{boss}异色抓捕阵容', 'View Shiny {boss} capture teams', { boss: pokeName(row.bossId) })"
                @click="eliteDialog?.close()">{{ t('异色抓捕', 'Shiny capture') }}</a>
            </span>
          </div>
        </div>
      </div>
    </dialog>
  </div>
</template>

<style scoped>
.core-switch { margin-bottom: 14px; max-width: 100%; flex-wrap: wrap; scroll-margin-top: 100px; }
.changes, .optional { display:flex; align-items:center; flex-wrap:wrap; gap:6px 12px; margin:0 0 12px; }
.changes button, .extra-mon { display:inline-flex; gap:4px; align-items:center; }
.changes button, .changes a, .optional button { font-weight:650; color:var(--accent); cursor:pointer; }
.changes button:hover, .optional button:hover { text-decoration:underline; }
.changes img, .extra-mon img { image-rendering:pixelated; }
.optional { background:var(--tint); padding:6px 12px; border-radius:var(--pc-r-md); margin:10px 0; font-size:13px; line-height:1.55; }
.optional :deep(.training) { border-top:none; }
.optional .compare { text-align:left; }
.tiers button { cursor:pointer; }
.core-switch .pc-seg-btn { min-height: 38px; white-space: normal; line-height: 1.3; }
@media (max-width: 600px) {
  .core-switch { display:grid; grid-template-columns:1.2fr 1fr 1fr; }
  .core-switch .pc-seg-btn { padding-inline:4px; height:100%; }
  .core-switch .pc-seg-btn span { display:block; font-size:12px; }
  .changes { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:6px 4px; }
  .changes strong { grid-column:1/-1; }
  .changes button { flex-direction:column; text-align:center; font-size:13px; line-height:1.25; gap:0; }
  .changes a { grid-column:span 2; text-align:center; margin-top:3px; }
}
.reference-note { margin: 6px 0 14px; font-size: 14px; color: var(--vp-c-text-2); }
.cave-results { margin-top: 8px; font-size: 13px; }
.cave-results summary { color: var(--accent); cursor: pointer; font-weight: 650; }
.cave-row { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(82px, .7fr); gap: 6px; padding-block: 5px; border-bottom: 1px solid var(--keyline); }
.cave-row span:not(:first-child) { text-align: right; white-space: nowrap; }
.cave-head { color: var(--vp-c-text-2); font-weight: 650; }
.core-growth { font-size: 14px; line-height: 1.5; font-variant-numeric: tabular-nums; }
.box-progress, .box-link {
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px;
  margin: 12px 0; font-size: 14px;
}
.box-progress a, .box-link a, .criteria summary { color: var(--accent); font-weight: 650; }
.box-progress progress { width: 120px; height: 8px; accent-color: var(--accent); }
.box-progress label { display: flex; gap: 7px; align-items: center; font-weight: 650; cursor: pointer; }
.box-progress input { width: 16px; height: 16px; accent-color: var(--accent); cursor: pointer; }
.box-progress .criteria { padding: 0; margin: 0 0 0 auto; font-size: 13px; }
.criteria summary { cursor: pointer; }
.criteria[open] { width: 100%; }
.criteria p { margin: 6px 0; line-height: 1.6; }
@media (max-width: 640px) {
  .box-progress progress { display: none; }
  .box-progress { gap: 6px 12px; }
  .box-progress label { min-height: 34px; }
}
.controls, .scope { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
.controls { background: var(--tint); border: 1px solid var(--keyline); border-radius: var(--pc-r-lg); padding: 10px; }
.controls .pc-input { min-width: 130px; max-width: none; flex: 1 1 160px; }
.controls .pc-input, .controls .pc-select { height: 40px; font-size: 14px; }
.controls .pc-seg-btn { padding-inline: 10px; }
.controls .pc-seg-btn span { margin-left: 3px; }
.scope, .hint, .number, .purpose { color: var(--vp-c-text-2); font-size: 13px; font-weight: 500; }
.weights { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(170px,100%),1fr)); gap: 10px 20px; margin: 12px 0; }
.weights label, .gain-row > div { display: flex; flex-wrap: wrap; align-items: center; gap: 3px 6px; }
.weights output, .points { margin-left: auto; color: var(--accent); font-weight: 700; }
.weights input { width: 100%; cursor: pointer; accent-color: var(--accent); }
.weight-warning { margin-bottom: 12px; }
.gain-row { border-top: 1px solid var(--pc-border); padding: 12px 0; }
.gain-row .hint { justify-content: space-between; margin-top: 3px; }
.gain-row .hint strong { color: var(--vp-c-text-1); }
.elite-list p { margin-inline: 0; }
.score {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 36px;
  border-top: 1px solid var(--keyline);
  border-radius: 0 0 var(--pc-r-md) var(--pc-r-md);
  background: var(--tint);
  color: var(--accent);
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
}
.score strong { font-size: 15px; }
.score:hover { background: var(--ink); color: white; }
.place { background: var(--ink); color: white; min-width: 21px; line-height: 21px; border-radius: 5px; }
.scope { margin: 8px 0 14px; gap: 6px 12px; }
.scope .ledger { color: var(--accent); font-weight: 650; }
.core-growth .risk { margin: 0 0 12px; font-size: 14px; line-height: 1.55; }
.core-growth :is(button, summary, a):focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.rules { margin-left: auto; }
.rules[open] { width: 100%; padding: 10px 14px; background: var(--vp-c-bg-soft); border-radius: var(--pc-r-md); }
.rules summary, .reset { cursor: pointer; font-weight: 650; color: var(--accent); }
.explanation p { font-size: 14px; line-height: 1.6; margin: 8px 0; }
.explanation a { color: var(--accent); margin-right: 16px; }
.empty { padding: 28px 0; text-align: center; color: var(--vp-c-text-2); }
section + section { margin-top: 26px; }
.pc-section-title { font-size: 17px; flex-wrap: wrap; gap: 4px 12px; }
.pc-section-title strong { margin-left: 5px; color: var(--accent); }
.member-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(146px, 100%), 1fr));
  gap: 10px;
}
.member-grid.prerequisites { grid-template-columns: repeat(auto-fill, minmax(min(205px, 100%), 1fr)); }
.member {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  border: 1px solid var(--pc-border);
  border-radius: var(--pc-r-md);
  background: var(--pc-card-bg);
  box-shadow: 0 2px var(--pc-border);
}
/* Align progress and score rows even when several tasks remain on one card. */
@supports (grid-template-rows: subgrid) {
  .tracked.member-grid { row-gap: 0; }
  .tracked .member { display: grid; grid-template-rows: subgrid; grid-row: span 3; margin-bottom: 10px; }
}
.member-forms { display: flex; position: relative; flex: 1; }
.shared { grid-column: span 2; border-color: var(--keyline); }
.shared-note {
  position: absolute;
  inset: 5px auto auto 50%;
  transform: translateX(-50%);
  color: var(--accent);
  font-size: 13px;
  font-weight: 700;
  z-index: 1;
  pointer-events: none;
}
.shared .member-forms::after { position: absolute; content: ''; inset: 30px auto 10px 50%; border-left: 1px dashed var(--keyline); }
.form {
  flex: 1 1 0;
  min-width: 0;
  border-top: 3px solid var(--type);
  border-radius: inherit;
  display: flex;
  flex-direction: column;
}
.dex-link {
  flex: 1;
  width: 100%;
  padding: 6px 8px 9px;
  border-radius: inherit;
  display: flex;
  align-items: center;
  flex-direction: column;
  gap: 5px;
  cursor: pointer;
  line-height: 1.3;
  text-align: center;
}
.shared .form:first-of-type { border-top-right-radius: 0; border-bottom-right-radius: 0; }
.shared .form:last-of-type { border-top-left-radius: 0; border-bottom-left-radius: 0; }
.number { align-self: flex-start; }
.shared .form:last-of-type .number { align-self: flex-end; }
.outside { position: absolute; right: 8px; top: 9px; color: var(--accent); font-size: 13px; font-weight: 700; }
.sprite {
  width: 64px;
  height: 64px;
  background: color-mix(in srgb, var(--type) 10%, var(--pc-card-bg));
  border-radius: 50%;
}
.sprite img { image-rendering: pixelated; object-fit: contain; }
.name { font-size: 14px; font-weight: 750; overflow-wrap: anywhere; text-wrap: balance; }
.types, .modes { display: flex; align-items: center; flex-wrap: wrap; justify-content: center; gap: 4px; }
.types { margin-top: auto; }
.types .pc-type-pill { font-size: 13px; padding: 1px 6px; }
.modes, .purpose { width: 100%; padding-top: 7px; margin-top: 3px; border-top: 1px dashed var(--pc-border); }
.modes { color: var(--accent); font-size: 13px; font-weight: 650; gap: 3px 0; }
.modes span + span::before { content: '·'; color: var(--pc-border-strong); padding: 0 4px; }
.modes .selected { text-decoration: underline; text-underline-offset: 3px; }
.purpose { line-height: 1.55; text-wrap: pretty; }
@media (hover: hover) {
  .dex-link:hover { background: var(--tint); }
  .dex-link:hover .name { color: var(--accent); text-decoration: underline; }
}
@media (max-width: 960px) {
  .controls { gap: 8px; padding: 8px; }
  .controls .pc-seg { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); flex: 1 0 100%; }
  .controls .pc-seg-btn { min-height: 38px; white-space: normal; line-height: 1.3; padding: 4px 3px; }
  .rules { margin-left: 0; }
  .pc-section-title { flex-direction: column; align-items: flex-start; }
  .controls .pc-select, .controls .pc-input { flex: 1 0 calc(50% - 4px); min-width: 0; width: 0; padding-left: 8px; }
  .controls .pc-input { font-size: 16px; padding-right: 8px; }
  .member-grid, .member-grid.prerequisites { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }
  .dex-link { padding-inline: 5px; }
  .scope { gap: 6px 9px; }
  .outside { right: 5px; }
}
@media (max-width: 350px) {
  .member-grid.prerequisites { grid-template-columns: 1fr; }
  .modes span + span::before { padding: 0 2px; }
}
.battle-tag, .elite-head button, .tiers :is(a, button) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 32px;
  border-radius: 5px;
  background: var(--tint);
  color: var(--accent);
  font-size: 13px;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
}
.battle-tag { margin: 0 6px 7px; padding: 4px 2px; line-height: 1.3; }
.battle-tag:hover, .elite-head button:hover, .tiers :is(a, button):hover { background: var(--ink); color: white; }
.elite-dialog {
  position: fixed;
  inset: 0;
  margin: auto;
  width: min(510px, 94vw);
  max-width: 94vw;
  max-height: 85vh;
  padding: 0;
  border: 1px solid var(--keyline);
  border-radius: var(--pc-r-lg);
  background: var(--pc-surface);
  color: var(--vp-c-text-1);
  box-shadow: 0 12px 42px #0003;
}
.elite-dialog::backdrop { background: #101b2f70; }
.elite-content { display: flex; flex-direction: column; max-height: 82vh; max-height: 82dvh; }
.elite-head, .elite-row, .opponent, .tiers { display: flex; align-items: center; gap: 6px; }
.elite-head { background: var(--tint); padding: 8px 12px; color: var(--accent); }
.elite-head button { margin-left: auto; flex: none; padding-inline: 8px; background: var(--pc-surface); }
.elite-dialog img { flex: none; image-rendering: pixelated; }
.elite-dialog p { margin: 8px 14px; color: var(--vp-c-text-2); font-size: 13px; line-height: 1.55; }
.elite-dialog .elite-summary { margin-bottom: 0; color: var(--accent); font-weight: 700; }
.elite-list { overflow-y: auto; overscroll-behavior: contain; padding-inline: 12px; }
.elite-row { border-top: 1px solid var(--pc-border); padding: 6px 0; flex-wrap: wrap; }
.opponent { font-weight: 650; }
.tiers { margin-left: auto; gap: 4px; flex-wrap: wrap; justify-content: flex-end; }
.tiers a.shiny-link { width: auto; padding-inline: 8px; white-space: nowrap; }
.tiers :is(a, button) { width: 35px; min-height: 36px; }
@media (max-width: 720px) {
  .battle-tag { min-height: 36px; margin-inline: 4px; }
  .tiers :is(a, button) { width: 38px; min-height: 38px; }
}
</style>
