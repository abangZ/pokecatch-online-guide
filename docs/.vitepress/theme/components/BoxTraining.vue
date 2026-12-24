<script setup>
import { useLocale } from '../utils/i18n';

defineProps({ status: { type: Object, required: true }, compact: Boolean });
const { t } = useLocale();
const flavors = { atk: ['辣', 'Spicy'], spa: ['涩', 'Dry'], def: ['酸', 'Sour'], spd: ['苦', 'Bitter'], spe: ['甜', 'Sweet'] };
</script>

<template>
  <span class="box-training" :class="{ compact, complete: status.done }">
    <span class="build">Lv.{{ status.level }} R{{ status.rank }}</span>
    <span :class="{ shiny: status.shiny }">{{ status.shiny ? t('★ 异色', '★ Shiny') : t('普通色', 'Regular') }}</span>
    <span v-for="taste in status.tastes" :key="taste.key" class="flavor">
      {{ t(...flavors[taste.key]) }} {{ taste.percent }}%
    </span>
    <span v-if="!status.tastes.length">{{ t('无口味', 'No taste') }}</span>
    <strong v-if="status.done">✓ {{ compact ? t('已完成', 'Done') : t('已培养完成', 'Fully trained') }}</strong>
  </span>
</template>

<style scoped>
.box-training {
  display: flex; flex-wrap: wrap; align-items: center; gap: 3px 7px; margin-top: 5px;
  font-size: 12px; line-height: 1.4; font-weight: 600; font-variant-numeric: tabular-nums;
  color: var(--pc-muted);
}
.build { color: var(--vp-c-text-1); }
.shiny { color: var(--pc-warn); }
.flavor { color: var(--pc-purple); }
.complete strong { color: var(--pc-ok); }
.compact {
  width: 100%; justify-content: center; gap: 1px 5px; margin-top: 3px;
  padding-block: 3px; border-top: 1px solid var(--pc-border); overflow-wrap: anywhere;
}
.compact .build { width: 100%; }
</style>
