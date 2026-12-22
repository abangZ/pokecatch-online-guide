<script setup>
import {useLocale} from '../utils/i18n';
defineProps({ status: {type: Object, required: true}, gate: Boolean });
const {t} = useLocale();
</script>

<template>
  <div class="training" :class="{ done: status.done, missing: status.missing }">
    <div class="shiny-state" :class="status.shinyState">
      <template v-if="status.shinyState === 'owned'">★ {{ t('已有异色', 'Shiny owned') }}</template>
      <template v-else-if="status.shinyState === 'registered'">★ {{ t('异色已登记，未持有', 'Shiny logged, not owned') }}</template>
      <template v-else>☆ {{ t('未获异色', 'No Shiny yet') }}</template>
    </div>
    <template v-if="status.missing">
      <span v-if="!status.shinyOnly">{{ t('未持有', 'Not owned') }}</span>
    </template>
    <span v-else-if="status.done">✓
      {{ !status.shiny && status.shinyState === 'owned' ? t('普通色已完成', 'Regular complete')
        : gate ? t('已持有', 'Owned') : t('已完成', 'Complete') }}
    </span>
    <template v-else>
      <span v-if="status.level !== null">{{ t('升级', 'Level') }} {{ status.level }} → 100</span>
      <span v-if="status.rank !== null">{{ t('升阶', 'Rank') }} R{{ status.rank }} → R{{ status.target }}</span>
      <span v-if="status.taste" class="taste">
        {{ status.reroll ? t('重置口味', 'Reroll') : t('升味', 'Taste') }}
        {{ status.taste === 'atk' ? t('辣', 'Atk') : t('涩', 'SpA') }}
        <template v-if="!status.reroll">{{ status.percent }}% → 20%</template>
      </span>
    </template>
  </div>
</template>

<style scoped>
.training {
  display: flex; align-items: center; align-content: center; justify-content: center; flex-wrap: wrap;
  gap: 4px 8px; padding: 7px 4px; min-height: 40px;
  border-top: 1px solid var(--pc-border);
  font-weight: 700; font-size: 12px; line-height: 1.4; text-align: center;
}
.training span {
  border-radius: 5px; padding: 3px 6px;
  color: var(--vp-c-warning-1); background: var(--vp-c-warning-soft);
}
.training .taste { color: var(--vp-c-purple-1); background: var(--vp-c-purple-soft); }
.done { background: var(--vp-c-green-soft); }
.done span { color: var(--vp-c-green-1); background: none; font-size: 13px; }
.shiny-state { width: 100%; color: var(--vp-c-text-2); }
.shiny-state.owned { color: var(--vp-c-warning-1); }
.training.missing span { color: var(--vp-c-text-2); background: var(--vp-c-default-soft); }
</style>
