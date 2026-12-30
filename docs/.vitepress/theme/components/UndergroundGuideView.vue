<script setup lang="ts">
import { defineAsyncComponent, onMounted, ref } from 'vue';
import { withBase } from 'vitepress';
import { undergroundGuideMode } from '../utils/pageContext';
import { useLocale } from '../utils/i18n';
import UndergroundBoxPlanner from './UndergroundBoxPlanner.vue';
import UndergroundCoreTeams from './UndergroundCoreTeams.vue';
import { storageKey } from '../utils/undergroundPublic.mjs';
import { coreDayKey } from '../utils/undergroundCore.mjs';
import plan from '../../data/underground-core.json';

const UndergroundDailyBatches = defineAsyncComponent(() => import('./UndergroundDailyBatches.vue'));
const { localePath, t } = useLocale();
const core = ref(true);
const openedDynamic = ref(false);
function showDynamic() {
  openedDynamic.value = true;
  core.value = false;
}
const source = ref<'public' | 'box'>('public');
onMounted(() => {
  undergroundGuideMode.value = 'push';
  // A direct team link takes priority over the source restored by the child.
  if (window.location.hash === '#core-teams') {
    source.value = 'public';
    return;
  }
  // Keep an existing public run visible without migrating its state or Box settings.
  try {
    if (!sessionStorage.getItem(coreDayKey) &&
        (localStorage.getItem(storageKey) || sessionStorage.getItem(storageKey + ':bays'))) showDynamic();
  } catch { /* Both planners work without browser storage. */ }
  if (window.location.hash === '#sec-geode-shop') {
    window.location.replace(withBase(localePath('/reference/mega?tab=rules#sec-geode-shop')));
  }
});
</script>

<template>
  <div class="ug-wrap">
    <UndergroundBoxPlanner v-model:source="source" />
    <div v-show="source === 'public'" class="ug-public">
      <div id="core-teams" class="pc-seg public-modes" role="group" :aria-label="t('大众配队方案', 'Public teams')">
        <button type="button" class="pc-seg-btn" :class="{active: core}" :aria-pressed="core" @click="core = true">
          {{ t('核心十队', 'Ten core teams') }} · v{{ plan.version }}
        </button>
        <button type="button" class="pc-seg-btn" :class="{active: !core}" :aria-pressed="!core" @click="showDynamic">
          {{ t('动态推荐与借位', 'Dynamic teams and loans') }}
        </button>
      </div>
      <UndergroundCoreTeams v-show="core" />
      <div v-if="openedDynamic" v-show="!core">
        <UndergroundDailyBatches :active="source === 'public' && !core" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.ug-wrap {
  --ug-tone:#125883;
  --ug-good:#096957;
  --ug-wash:color-mix(in srgb,var(--ug-tone) 7%,var(--pc-surface));
  --ug-border:color-mix(in srgb,var(--ug-tone) 19%,var(--pc-surface));
  container: underground / inline-size;
  min-width: 0;
  font-size: 14px;
  line-height: 1.55;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.dark .ug-wrap { --ug-tone:#8ad8ff; --ug-good:#78e6c6; }
.ug-public {
  --ink:#125883;
  --accent:var(--ug-tone);
  --tint:var(--ug-wash);
  --stamp:#0b3e60;
  --keyline:var(--ug-border);
  --vp-c-brand-1:var(--ug-tone);
  --vp-c-brand-3:#125883;
  --vp-c-brand-soft:var(--ug-wash);
}
.public-modes { flex-wrap:wrap; max-width:100%; margin:0 0 8px; scroll-margin-top:100px; }
.public-modes .pc-seg-btn { white-space:normal; min-height:38px; }
@container underground (max-width:500px) {
  .public-modes { display:grid; grid-template-columns:1fr 1fr; }
  .public-modes .pc-seg-btn { padding-inline:5px; height:100%; }
}
.ug-wrap :deep(.box-team-panel) { margin-bottom:12px; }
.ug-wrap :deep(.panel-head) { gap:10px; }
.ug-wrap :deep(.inventory strong) { font-size:15px; padding:7px 12px; }
.ug-wrap :deep(.source button:focus-visible) { outline:3px solid var(--ug-tone); outline-offset:3px; }
.ug-public :is(button,summary,select):focus-visible { outline:3px solid var(--accent); outline-offset:2px; }
</style>
