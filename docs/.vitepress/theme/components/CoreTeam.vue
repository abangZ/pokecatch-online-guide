<script setup lang="ts">
import { useLocale } from '../utils/i18n';
import { openQuickDex } from '../utils/quickDex';
import { pokemonSpriteUrl } from '../utils/sprite';
import { coreTaste } from '../utils/coreTraining.mjs';

withDefaults(defineProps<{ ids: number[]; rank?: number }>(), { rank: 5 });
const { pokeName, t } = useLocale();
</script>

<template>
  <ol class="core-order" :class="{ ten: ids.length === 10 }" :aria-label="t('出战顺序', 'Team order')">
    <li v-for="(id, pos) in ids" :key="id">
      <button type="button" @click="openQuickDex(id)">
        <span>{{ pos + 1 }}</span>
        <img :src="pokemonSpriteUrl(id)" width="46" height="46" loading="lazy" alt="" />
        {{ pokeName(id) }}
        <small v-if="rank === 5">{{ coreTaste(id) === 'atk' ? t('辣 · 物攻', 'Spicy · Atk') : t('涩 · 特攻', 'Dry · SpA') }}</small>
      </button>
    </li>
  </ol>
</template>

<style scoped>
.core-order {
  display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:6px;
  margin:0; padding:0; list-style:none; line-height:1.3;
}
.core-order.ten { grid-template-columns:repeat(5,minmax(0,1fr)); }
.core-order li { margin:0; padding:0; }
.core-order button {
  position:relative; display:flex; flex-direction:column; align-items:center;
  width:100%; height:100%; padding:3px 3px 7px; border-radius:var(--pc-r-md);
  background:var(--tint); color:var(--vp-c-text-1); font-size:13px; font-weight:650;
  overflow-wrap:anywhere; cursor:pointer;
}
.core-order button:hover, .core-order button:focus-visible { box-shadow:inset 0 0 0 2px var(--accent); }
.core-order span { position:absolute; top:4px; left:6px; color:var(--accent); font-size:11px; }
.core-order small { margin-top:auto; padding-top:3px; font-weight:500; color:var(--vp-c-text-2); font-size:12px; }
.core-order img { height:46px; width:46px; image-rendering:pixelated; object-fit:contain; }
@container core-team (min-width: 570px) {
  .core-order:not(.ten) { grid-template-columns:repeat(6,minmax(0,1fr)); }
}
@container core-team (max-width: 440px) {
  .core-order.ten { grid-template-columns:repeat(2,minmax(0,1fr)); }
}
</style>
