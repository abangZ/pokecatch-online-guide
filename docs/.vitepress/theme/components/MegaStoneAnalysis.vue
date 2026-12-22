<script setup>
import {computed,ref} from 'vue';
import {withBase} from 'vitepress';
import guide from '../../data/mega-guide.json';
import {useBox} from '../utils/useBox';
import {useLocale} from '../utils/i18n';
import {stoneAnalysis} from '../utils/megaStones.mjs';
import {pokemonSpriteUrl} from '../utils/sprite';

defineProps({openKeys:Set});
defineEmits(['lookup']);
const {t,tf,localePath}=useLocale();
const {box,error}=useBox();
const all=computed(()=>stoneAnalysis(guide,box.value));
const summary=computed(()=>{
  const owned=all.value.filter(r=>r.status!=='missing');
  const normal=owned.filter(r=>!r.shiny).length;
  return {normal,shiny:owned.length-normal,used:owned.filter(r=>r.status==='used').length,
    missing:all.value.length-owned.length};
});
const channels={
  wild:['野外击败','Wild defeats'],chapter_raid:['章节团体战','Chapter raids'],
  spot:['带队拾取','Team pickup'],geode:['至尊晶洞','Supreme Geodes'],
  milestone:['达成条件','Milestones'],casino:['推币机','Coin Pusher'],story:['主线剧情','Story']
};
function remaining({attempts:n,source}) {
  if(n==null)return t('需重新同步','Sync again');
  switch(source.channel){
    case 'wild': return tf('还需 {n} 次有效击败','{n} more eligible defeats',{n});
    case 'chapter_raid': return tf('再战胜首领 {n} 次','{n} more boss wins',{n});
    case 'spot': return tf('还需 {n} 次有效判定','{n} more checks',{n});
    case 'geode': return tf('再开 {n} 个至尊晶洞','Open {n} more Supreme Geodes',{n});
  }
}
const color=ref('all'),method=ref('all'),query=ref(''),missingOnly=ref(true);
const rows=computed(()=>{
  const q=query.value.toLowerCase().trim().replace(/^#/,'');
  const order=Object.keys(channels);
  return all.value.filter(({stone,source,status,shiny})=>
    (!missingOnly.value || status==='missing') &&
    (color.value==='all' || shiny===(color.value==='shiny')) &&
    (method.value==='all' || source.channel===method.value) &&
    [stone.stoneZh,stone.stoneEn,stone.nameZh,stone.nameEn,stone.megaId,stone.baseId]
      .some(x=>String(x).toLowerCase().includes(q)))
    .sort((a,b)=>order.indexOf(a.source.channel)-order.indexOf(b.source.channel) ||
      (a.attempts??a.fixed??Infinity)-(b.attempts??b.fixed??Infinity));
});
function place({stone,source,raid}){
  if(raid)return 'Ch.'+raid.chapter+' '+t(raid.placeZh,raid.placeEn)+' · '+t(raid.weatherZh,raid.weatherEn);
  if(source.channel==='wild')return stone.wildLocations.map(p=>t(p.zh,p.en)).join(' / ');
  if(stone.pickup){
    const p=stone.pickup;
    return [t(p.placeZh,p.placeEn),t(p.whenZh,p.whenEn),tf('携带{mon}','Bring {mon}',{mon:t(p.teamZh,p.teamEn)})].join(' · ');
  }
  if(source.channel==='geode')return t('地下通道 150 层起 · 三种石共用','Underground 150F+ · 3 stones share pity');
  if(source.channel==='story')return t(stone.normalSourcesZh[0],stone.normalSourcesEn[0]);
  if(source.channel==='casino')return t('密阿雷市游戏城','Lumiose Game Corner');
  if(source.rollUnit==='rank')return t('同色个体升至 R5','Raise matching color to R5');
  if(source.rollUnit==='towerBest')return t('对战塔','Battle Tower')+' F'+source.floor;
  if(source.rollUnit==='hatched')return t('孵出同色袋兽','Hatch a matching Kangaskhan');
  return t('同色差不多娃娃在培育屋照看孵蛋','Hatch eggs with matching Audino in Day Care');
}
function goal({source,left,rank,coins,fixed}){
  if(fixed===0)return t('已出现，前往拾取','Ready to pick up');
  if(source.channel==='story')return t('按剧情条件领取','Claim the story gift');
  if(source.channel==='chapter_raid')return t('击败可尔妮 1 次','Defeat Korrina once');
  if(source.channel==='casino')return tf('距下次展示还需 {n} 枚有效币，推入 2 或 4 号奖槽才获石。',
    '{n} eligible coins until display. Push into slot 2 or 4 to win.',{n:coins});
  if(left===0)return t('已达标，进游戏核对领取','Met · check in game');
  if(source.rollUnit==='rank')return rank<0 ? t('先获取同色个体','Obtain matching color first') :
    tf('当前 R{rank}，还需升 {left} 阶','R{rank} · {left} ranks left',{rank,left});
  if(source.rollUnit==='towerBest')return tf('还差 {left} 层','{left} floors left',{left});
  if(source.rollUnit==='eggsWhileNursing')return tf('还需孵 {left} 颗蛋','Hatch {left} more eggs',{left});
  return t('还需孵出 1 只','Hatch one');
}
</script>

<template>
  <section class="stone-save">
    <div v-if="!all" class="prompt">
      <strong>{{ t('存档分析','My Stones') }}</strong>
      <p>{{ error || (box ? t('这份 Box 没有超级石记录。请用新版助手重新发送，或从游戏重新导出存档导入。','This Box lacks stone data. Send it again with the updated helper or import a fresh game save.')
        : t('导入游戏存档或用助手发送 Box，查看缺少的超级石和剩余次数。','Import your game save or send a Box from the helper to see missing stones and remaining attempts.')) }}</p>
      <a :href="withBase(localePath('/tools/box'))">{{ t('前往我的 Box','Open My Box') }} →</a>
    </div>
    <template v-else>
      <div class="overview">
        <strong>{{ tf('还缺 {n} 颗超级石','{n} stones missing',{n:summary.missing}) }}</strong>
        <span>{{ t('普通','Normal') }} <b>{{ summary.normal }} / {{ guide.stones.length }}</b></span>
        <span>✦ {{ t('异色','Shiny') }} <b>{{ summary.shiny }} / {{ guide.stones.length }}</b></span>
        <span>{{ tf('含使用中 {n} 颗','{n} in use included',{n:summary.used}) }}</span>
        <a :href="withBase(localePath('/tools/box'))">{{ t('更新 Box','Update Box') }} →</a>
      </div>
      <p v-if="box.mega.kalos===false">{{ t('尚未通关卡洛斯联盟，剧情以外的来源需通关后开放。','Clear the Kalos League to unlock non-story sources.') }}</p>
      <p v-if="all.some(r=>r.attempts===null)" class="sync">{{ t('这份 Box 缺少精确次数。请重新导入游戏存档，或使用新版书签、助手 1.0.17 及以上重新同步。','Exact counts are missing. Import a fresh game save or sync again with the latest bookmark or helper 1.0.17 or later.') }}</p>
      <div class="filters">
        <input class="pc-input" type="search" v-model="query" :aria-label="t('搜索超级石','Search stones')" :placeholder="t('名称、编号或石名','Name, number or stone')" />
        <select class="pc-input pc-select" v-model="color" :aria-label="t('石头颜色','Stone color')">
          <option value="all">{{ t('全部颜色','All colors') }}</option>
          <option value="normal">{{ t('普通','Normal') }}</option>
          <option value="shiny">✦ {{ t('异色','Shiny') }}</option>
        </select>
        <select class="pc-input pc-select" v-model="method" :aria-label="t('获取来源','Source')">
          <option value="all">{{ t('全部来源','All sources') }}</option>
          <option v-for="(names,key) in channels" :key="key" :value="key">{{ t(...names) }}</option>
        </select>
        <label><input type="checkbox" v-model="missingOnly"/> {{ t('只看缺少','Missing only') }}</label>
      </div>
      <div class="help">
        <b aria-live="polite">{{ tf('共 {n} 颗','{n} stones',{n:rows.length}) }}</b>
        <details>
          <summary>{{ t('剩余次数怎么算？','How are attempts counted?') }}</summary>
          <p>{{ t('按存档时的固定序列计算。同一来源按剩余次数排序，每行都从这份存档开始数，不能相加。喷火龙 X/Y 共用一次判定，三种晶洞石也共用判定。进度变化后请重新同步。',
            'Counts follow the fixed sequence at export and are sorted within each source. Each row starts at the same snapshot. Do not add them together. Charizard X/Y share rolls, as do the three geode stones. Sync again after making progress.') }}</p>
          <p>{{ t('野外只计符合条件的击败。章节团体战计算该首领的全部胜场，包含另一种颜色。拾取点只计有效判定，两次至少间隔 15 场战斗，出现后需先拾取。8 种直接捕获的传说形态无需超级石。',
            'Only eligible wild defeats count. Chapter raids count all wins against that boss, including the other color. Pickup checks are at least 15 battles apart. Collect each pickup before the next check. The eight direct catches need no stones.') }}</p>
        </details>
      </div>
      <div v-if="!rows.length" class="prompt">{{ summary.missing===0 && missingOnly ? t('两色超级石已全部集齐。','All stones collected!') : t('没有符合筛选条件的超级石。','No matching stones.') }}</div>
      <div v-else class="list">
        <div class="line heading">
          <span>{{ t('超级石 · 查看路线','Stone · View routes') }}</span><span>{{ t('获取条件','Source') }}</span>
          <span>{{ t('获得目标颜色还需','Remaining for target') }}</span>
        </div>
        <div class="line entry" v-for="r in rows" :key="r.stone.key+r.shiny">
          <button type="button" class="identity" @click="$emit('lookup',r.stone.megaId,r.shiny)">
            <img :src="pokemonSpriteUrl(r.stone.megaId)" width="42" height="42" loading="lazy" alt=""/>
            <span><b>{{ t(r.stone.stoneZh,r.stone.stoneEn) }} →</b>
            <small :class="{gold:r.shiny}">{{ r.shiny?t('✦ 异色','✦ Shiny'):t('普通','Normal') }}</small></span>
          </button>
          <div><b>{{ t(...channels[r.source.channel]) }}</b>
            <em v-if="r.raid && openKeys.has(r.stone.key)">{{ t('本小时开放','Open now') }}</em>
            <small>{{ place(r) }}</small>
          </div>
          <strong v-if="r.status!=='missing'" class="owned">✓ {{ r.status==='used'?t('使用中','In use'):t('已持有','Owned') }}</strong>
          <div v-else-if="r.attempts!==undefined" class="cost">
            <strong>{{ remaining(r) }}</strong>
            <small v-if="r.pending!==undefined">{{ t('先拾取另一色','Collect other color first') }}</small>
            <small v-if="r.cooldown">{{ tf('下次判定前还差 {n} 场','{n} battles until next check',{n:r.cooldown}) }}</small>
          </div>
          <strong v-else>{{ goal(r) }}</strong>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.stone-save { display:grid; gap:12px; font-size:14px; line-height:1.5; font-variant-numeric:tabular-nums; }
.overview,.filters,.help,label,.identity { display:flex; align-items:center; flex-wrap:wrap; gap:8px 16px; }
.overview,.prompt,.list { border:1px solid var(--keyline); border-radius:var(--pc-r-md); overflow:hidden; }
.overview,.prompt { background:var(--tint); padding:14px 16px; }
.overview strong { color:var(--accent); font-size:18px; }
.overview a { margin-left:auto; }
a,summary,.identity,.cost strong { color:var(--accent); font-weight:650; cursor:pointer; }
.filters { gap:10px; }
.filters input[type=search] { flex:1 1 210px; }
.filters select { width:auto; min-width:130px; }
label { cursor:pointer; gap:6px; font-weight:600; }
label input { accent-color:var(--accent); width:16px; height:16px; }
.help { align-items:baseline; justify-content:space-between; }
details[open] { flex-basis:100%; }
p { margin:6px 0; }
.line { display:grid; grid-template-columns:1.1fr 1.8fr 1fr; align-items:center; padding:11px 14px; gap:10px 16px; overflow-wrap:anywhere; }
.entry { background:var(--pc-surface); border-top:1px solid var(--pc-border); }
.heading { background:var(--tint); font-weight:650; }
.identity { text-align:left; flex-wrap:nowrap; gap:8px; }
.identity:hover b { text-decoration:underline; }
.identity img { flex:none; image-rendering:pixelated; }
small { display:block; font-size:13px; color:var(--vp-c-text-2); }
.gold { color:var(--vp-c-warning-1); }
.sync { color:var(--vp-c-warning-1); }
.owned,em { color:var(--vp-c-green-1); }
em { font-size:12px; margin-left:8px; font-style:normal; }
@media(max-width:900px){
  .line { grid-template-columns:minmax(0,1fr); padding:12px; }
  .heading { display:none; }
  .entry:nth-child(2) { border:0; }
  .filters select { flex:1 1 118px; min-width:0; }
  .filters input[type=search] { flex-basis:100%; }
  .overview a { margin-left:0; }
}
</style>
