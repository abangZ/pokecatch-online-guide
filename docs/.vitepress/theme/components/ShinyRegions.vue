<script setup>
import { useLocale } from '../utils/i18n';
defineProps({ rows: Array, gains: Object });
defineEmits(['select']);
const { t, regionName } = useLocale();
</script>

<template>
  <div class="regions">
    <button v-for="(r, index) in rows" :key="r.key" type="button" :class="{ gain: gains[r.key] }"
      @click="$emit('select', index)">
      <strong>{{ regionName(r.key) }}</strong>
      <span>+{{ r.bonus }}%<b v-if="gains[r.key] >= r.missing"> → +{{ r.bonus + 2 }}%</b></span>
      <span>{{ r.count }}<b v-if="gains[r.key]"> → {{ r.count + gains[r.key] }}</b> / {{ r.total }}</span>
      <small v-if="!r.missing">{{ t('已集齐', 'Complete') }}</small>
      <small v-else-if="gains[r.key] >= r.missing">{{ t('本次可升档', 'Bonus reached') }}</small>
      <small v-else>{{ t('距下档', 'To next') }} {{ r.missing }}<b v-if="gains[r.key]"> → {{ r.missing - gains[r.key] }}</b></small>
    </button>
  </div>
</template>

<style scoped>
.regions { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1px; background: var(--pc-border); border-top: 1px solid var(--pc-border); }
button { display: grid; grid-template-columns: auto auto; align-items: baseline; justify-content: space-between; gap: 4px; padding: 12px 16px; background: var(--pc-surface); text-align: left; color: var(--vp-c-text-2); font-size: 13px; }
strong { font-size: 15px; color: var(--vp-c-text-1); }
button:hover, .gain { background: var(--vp-c-bg-soft); }
.gain { box-shadow: inset 3px 0 var(--accent); }
b, .gain strong { color: var(--accent); }
small { font-size: 12px; }
@container (max-width: 720px) {
  .regions { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  button { padding: 10px; }
}
@container (max-width: 490px) {
  button { grid-template-columns: 1fr; gap: 0; }
  button span:first-of-type { grid-row: 3; }
}
</style>
