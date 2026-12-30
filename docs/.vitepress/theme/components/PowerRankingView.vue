<script setup>
import { computed, reactive, ref, toRefs, watch } from 'vue';
import { withBase } from 'vitepress';
import { useDexProgress } from '../utils/dexProgress';
import { rememberFilters } from '../utils/rememberFilters';
import BoxTraining from './BoxTraining.vue';
import meta from '../../data/meta.json';
import rules from '../../data/win-rules.json';
import { useLocale } from '../utils/i18n';
import { filterRanking, powerRanking, searchRanking } from '../utils/powerRanking.mjs';
import { RARITY_ORDER, rarityLabel } from '../utils/rarity';
import { openQuickDex } from '../utils/quickDex';
import { moveName } from './BoxMoveSettings.vue';
import PokedexSprite from './PokedexSprite.vue';

const { version } = rules;

const { t, tf, typeName, pokeName, isEn, localePath } = useLocale();
const { box, error, training, imported } = useDexProgress();
const type = ref('normal');
const mode = ref('overall');
const stabOnly = ref(false);
const defaults = { rarity: 'all', excludeLegend: false, excludeMega: false, hideDone: false };
const filters = reactive({ ...defaults });
rememberFilters('pc-power-ranking-filters', { type, mode, stabOnly, ...toRefs(filters) }, {
  type: ['all', ...Object.keys(meta.types)], mode: ['overall', 'damage'], rarity: ['all', ...RARITY_ORDER]
});
const query = ref('');
const pageSize = 20;
const limit = ref(pageSize);
const ranking = computed(() => powerRanking({ type: type.value, mode: mode.value, stabOnly: stabOnly.value }));
const filtered = computed(() => filterRanking(ranking.value, filters, training.value));
const matches = computed(() => searchRanking(filtered.value, query.value));
watch([type, mode, stabOnly, filters, query, training], () => { limit.value = pageSize; });

function clearFilters() {
  Object.assign(filters, defaults);
  query.value = '';
  type.value = 'all';
  stabOnly.value = false;
}

const integer = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const power = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const searchLabel = computed(() => t('搜索中英文名或 #编号', 'Search by name or #number'));
</script>

<template>
  <section class="power-ranking">
    <details class="pc-details">
      <summary>
        <span>{{ t('评分规则', 'Scoring rules') }}</span>
        <span class="pc-badge pc-badge-purple">Lv.100 · R0 · v{{ version }}</span>
      </summary>
      <p>{{ t('期望伤害 = 物攻或特攻 × 招式威力 × 命中率 × 本系加成。命中率按百分比保留两位小数，本系招式乘 1.5。每个形态只取所选属性下期望伤害最高的可用招式。', 'Expected damage = Attack or Sp. Atk × power × accuracy × same-type bonus. Accuracy uses two decimal places as a percentage. Same-type moves get a 1.5× bonus. Each form uses its best eligible move for the selected type.') }}</p>
      <p>{{ t('耐久 = 战斗 HP × √(防御 × 特防)。将期望伤害与耐久相乘，再除以当前属性和本系条件下的最高乘积，乘 100 得到综合分。搜索和切换排序不改变分数。', 'Bulk = battle HP × √(Defense × Sp. Def). Multiply expected damage by bulk, divide by the highest product for the current type and same-type filter, then multiply by 100. Searching and sorting preserve scores.') }}</p>
      <p>{{ t('排除传说会隐藏传说宝可梦和幻兽的所有形态，排除超级也会隐藏原始回归。这两项和稀有度筛选会重新排名，综合分保持不变。隐藏已培养完成的宝可梦时，其余名次不变。', 'Exclude Legendaries hides all Legendary and Mythical forms. Exclude Megas also hides Primal forms. These two filters and rarity update ranks but keep scores unchanged. Hiding fully trained Pokémon preserves the remaining ranks.') }}</p>
      <p>{{ t('练度来自我的 Box，不计入评分。同形态优先显示异色，再按等阶、等级、最高口味选一只。异色、R5、Lv.100 且单项口味满 20% 时，标记为已培养完成。', 'My Box shows training separately from scores. Each form prioritizes Shiny, then rank, level and highest taste. A fully trained Pokémon is Shiny, R5, Lv.100 with one taste at 20%.') }}</p>
      <p>{{ t('按非异色、无口味加成计算，不计克制、对手防御、天气或招式附加效果。百变怪的输出取决于变身目标，不参与排名。', 'Uses non-Shiny stats without taste bonuses. Excludes type matchups, enemy defenses, weather and secondary effects. Ditto depends on its target and is excluded.') }}</p>
    </details>

    <div class="types" role="group" :aria-label="t('招式属性', 'Move type')">
      <strong>{{ t('招式属性', 'Move type') }}</strong>
      <button class="pc-chip" :class="{ active: type === 'all' }" :aria-pressed="type === 'all'" @click="type = 'all'">
        {{ t('全部属性', 'All types') }}
      </button>
      <button v-for="item in meta.types" :key="item.key" class="pc-chip"
        :class="{ active: type === item.key }" :aria-pressed="type === item.key" @click="type = item.key">
        <i :style="{ background: item.color }" />{{ typeName(item.key) }}
      </button>
    </div>
    <div class="toolbar">
      <div class="pc-seg" role="group" :aria-label="t('排行榜', 'Ranking')">
        <button v-for="key in ['overall', 'damage']" :key="key" class="pc-seg-btn"
          :class="{ active: mode === key }" :aria-pressed="mode === key" @click="mode = key">
          {{ key === 'overall' ? t('综合榜', 'Overall') : t('伤害榜', 'Damage') }}
        </button>
      </div>
      <select v-model="filters.rarity" class="pc-select" :aria-label="t('按稀有度筛选', 'Filter by rarity')">
        <option value="all">{{ t('全部稀有度', 'All rarities') }}</option>
        <option v-for="key in RARITY_ORDER" :key="key" :value="key">{{ rarityLabel(key, isEn) }}</option>
      </select>
      <div class="toggles">
        <label><input v-model="stabOnly" type="checkbox" />{{ t('仅看本系', 'STAB only') }}</label>
        <label><input v-model="filters.excludeLegend" type="checkbox" />{{ t('排除传说', 'Exclude Legendaries') }}</label>
        <label><input v-model="filters.excludeMega" type="checkbox" />{{ t('排除超级', 'Exclude Megas') }}</label>
      </div>
      <div class="search">
        <input v-model="query" type="search" class="pc-input" :placeholder="searchLabel" :aria-label="searchLabel" />
        <span class="count" role="status">{{ Math.min(limit, matches.length) }} / {{ matches.length }}</span>
      </div>
    </div>

    <div class="box-line">
      <a :href="withBase(localePath('/tools/box'))">{{ box ? t('我的 Box', 'My Box') : t('导入我的 Box 查看练度', 'Import My Box to see training') }} →</a>
      <span v-if="error" role="status">{{ error }}</span>
      <label v-if="box"><input v-model="filters.hideDone" type="checkbox" />{{ t('隐藏已培养完成', 'Hide fully trained') }}</label>
    </div>

    <div v-if="matches.length" class="pc-table-wrap">
      <table class="pc-table" :aria-label="t('战力榜', 'Power rankings')">
        <thead>
          <tr>
            <th>#</th>
            <th>{{ t('宝可梦', 'Pokémon') }}</th>
            <th>{{ t('最佳招式', 'Best move') }}</th>
            <th>{{ t('威力 / 命中率', 'Power / Acc.') }}</th>
            <th class="metric" :aria-sort="mode === 'damage' ? 'descending' : undefined">{{ t('期望伤害', 'Exp. damage') }}</th>
            <th class="metric">{{ t('耐久', 'Bulk') }}</th>
            <th class="metric" :aria-sort="mode === 'overall' ? 'descending' : undefined">{{ t('综合分', 'Overall') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in matches.slice(0, limit)" :key="row.mon.id">
            <td class="rank"><b :class="{ podium: row.rank <= 3 }">{{ row.rank }}</b></td>
            <td class="pokemon">
              <button @click="openQuickDex(row.mon.id)">
                <PokedexSprite :mon-id="row.mon.id" alt="" loading="lazy" />
                <span>
                  <span class="name">
                    {{ pokeName(row.mon.id) }}
                    <span v-if="row.mon.legendary || row.mon.mythical" class="badge legend">
                      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M1 4l4 3 3-5 3 5 4-3-2 7H3zm2 8h10v2H3z" />
                      </svg>
                      {{ rarityLabel('legendary', isEn) }}
                    </span>
                    <span v-if="row.mega" class="badge mega">
                      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M2 6l6-5 6 5v3L8 4 2 9zm0 6 6-5 6 5v3l-6-5-6 5z" />
                      </svg>
                      {{ row.mon.formEn === 'Primal' ? t('原始回归', 'Primal') : t('超级', 'Mega') }}
                    </span>
                    <span v-if="row.rarity !== 'legendary' && !(row.mega && row.rarity === 'supreme')"
                          class="pc-rarity-pill" :class="'is-' + row.rarity">{{ rarityLabel(row.rarity, isEn) }}</span>
                  </span>
                  <small>#{{ row.number }} · {{ row.mon.types.map(key => typeName(key)).join(' / ') }}</small>
                  <BoxTraining v-if="training.has(row.mon.id)" :status="training.get(row.mon.id)" />
                  <small v-else-if="box">{{ imported.has(row.mon.id) ? t('已登记 · 未持有', 'Logged · Not owned') : t('未持有', 'Not owned') }}</small>
                </span>
              </button>
            </td>
            <td class="move">
              {{ moveName(row.move.key, t, typeName) }}
              <small>
                <i :style="{ background: meta.types[row.move.type].color }" />{{ typeName(row.move.type) }}
                · {{ row.move.cat === 'phys' ? t('物理', 'Physical') : t('特殊', 'Special') }}
              </small>
            </td>
            <td class="power">
              {{ power.format(row.move.power) }} / {{ (row.accuracy * 100).toFixed(2) }}%
              <small :class="{ stab: row.stab }">{{ row.stab ? t('本系 ×1.5', 'STAB ×1.5') : t('非本系 ×1', 'No STAB ×1') }}</small>
            </td>
            <td class="metric damage" :class="{ primary: mode === 'damage' }">
              <small>{{ t('期望伤害', 'Exp. damage') }}</small>{{ integer.format(row.damage) }}
            </td>
            <td class="metric bulk"><small>{{ t('耐久', 'Bulk') }}</small>{{ integer.format(row.bulk) }}</td>
            <td class="metric score" :class="{ primary: mode === 'overall' }">
              <small>{{ t('综合分', 'Overall') }}</small>{{ row.score }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else class="empty">
      {{ t('当前榜单没有匹配结果。', 'No matches in this ranking.') }}
      <button class="pc-btn" @click="clearFilters">{{ t('清除筛选', 'Clear filters') }}</button>
    </div>
    <button v-if="limit < matches.length" class="pc-btn more" @click="limit += pageSize">
      {{ tf('再显示 {n} 名', 'Show {n} more', { n: Math.min(pageSize, matches.length - limit) }) }}
    </button>
  </section>
</template>

<style scoped>
.power-ranking { container-type: inline-size; font-size: 14px; line-height: 1.5; font-variant-numeric: tabular-nums; }
.types, .toolbar, .toggles, .search, label, .pokemon button, .name { display: flex; align-items: center; gap: 8px; }
.toolbar, .types, .toggles, .name { flex-wrap: wrap; }
.power-ranking .pc-details { padding: 0 12px; margin: 0; }
.power-ranking .pc-details[open] { padding-bottom: 8px; }
.power-ranking .pc-details summary { margin: 0; padding: 9px 0; line-height: 24px; }
summary .pc-badge { float: right; }
.types strong { margin-right: 4px; font-size: 13px; }
.pc-details p { font-size: 14px; line-height: 1.65; margin: 6px 0; color: var(--pc-muted); }
.types { gap: 6px; margin: 12px 0; }
.types .pc-chip { padding: 0 10px; gap: 0; }
i { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 5px; border: 1px solid #0002; }
.toolbar { gap: 10px 14px; }
.box-line { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 16px; margin: 10px 0 12px; font-size: 13px; }
.box-line a { color: var(--accent); font-weight: 700; }
.pokemon button > span { max-width: 300px; }
.toggles { column-gap: 14px; }
.search { flex: 1 1 250px; min-width: 0; }
label { cursor: pointer; gap: 6px; }
input[type=checkbox] { accent-color: var(--ink); width: 16px; height: 16px; }
.toolbar .pc-input { min-width: 0; flex: 1 1 180px; margin-left: auto; }
.count, small, .rank { color: var(--pc-muted); font-size: 13px; }
.pc-table tr { background: var(--pc-surface); border: 0; }
.pc-table :is(th,td) { border: 0; border-bottom: 1px solid var(--pc-border); padding: 9px 8px; }
.pc-table .metric { text-align: right; white-space: nowrap; }
.pc-table :is(th,td):last-child { padding-right: 16px; }
.pc-table .rank, .pc-table th:first-child { text-align: center; width: 46px; }
.podium { display: inline-block; background: var(--pc-warn-bg); color: var(--pc-warn); width: 26px; line-height: 26px; border-radius: 6px; }
.pokemon button { text-align: left; font-weight: 700; line-height: 1.4; }
.pokemon button:hover { color: var(--accent); }
.name { gap: 3px 6px; }
.badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 0 7px 0 5px;
  border-radius: 5px;
  font-size: 12px;
  font-weight: 800;
  line-height: 21px;
  white-space: nowrap;
}
.legend { background: #ffcd38; color: #4a2b00; }
.mega { background: #6935c8; color: #fff; }
.name .pc-rarity-pill { padding: 0 6px; font-size: 12px; }
.pokemon img { height: 46px; width: 46px; flex: none; image-rendering: pixelated; }
small { display: block; font-weight: 500; margin-top: 3px; }
.stab { color: var(--pc-ok); font-weight: 650; }
.power { white-space: nowrap; }
.metric { font-weight: 600; }
.metric small { display: none; }
.metric.primary { color: var(--accent); font-size: 17px; font-weight: 800; background: var(--tint); }
.empty, .more { margin: 16px auto; text-align: center; }
.more { display: block; }
@container (max-width: 800px) {
  .pc-table thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .power-ranking .pc-table, .pc-table tbody { display: block !important; }
  .pc-table tr { display: grid; grid-template-columns: auto 1fr 1fr 1fr; padding: 10px 12px; gap: 8px; }
  .pc-table tr + tr { border-top: 1px solid var(--pc-border-strong); }
  .pc-table tr td, .pc-table tr td:last-child { padding: 0; border: 0; }
  .pc-table .rank { align-self: center; width: 26px; }
  .pokemon { grid-column: 2 / -1; }
  .move { grid-column: 1 / 4; }
  .power { text-align: right; }
  .pc-table .metric { text-align: center; padding: 5px 0; align-content: center; border-radius: 5px; }
  .metric small { display: block; margin: 0; }
  .damage { grid-column: 1 / 3; }
}
@container (max-width: 520px) {
  .toolbar { gap: 10px 6px; }
  .toolbar .pc-select { margin-left: auto; }
  .toggles { width: 100%; gap: 8px 12px; font-size: 13px; }
  .toolbar .pc-input { max-width: none; }
  .types .pc-chip { padding: 0 8px; }
  .types { gap: 4px; }
  .types strong { margin-right: 0; }
}
</style>
