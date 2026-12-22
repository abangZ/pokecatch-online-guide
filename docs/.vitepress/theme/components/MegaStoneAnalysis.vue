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
const units={
  wild:['有效击败','eligible defeats'],chapter_raid:['同色胜场','matching wins'],
  spot:['有效判定','checks'],geode:['开启晶洞','geodes opened']
};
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
      (a.cost?.expected??a.fixed??Infinity)-(b.cost?.expected??b.fixed??Infinity));
});
const percent=x=>Number((x*100).toFixed(3))+'%';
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
          <p>{{ t('同来源按平均剩余次数排序。按存档的连续未出次数计算，平均值是估算，最多次数按每次都满足条件计算。共用计数的目标不能直接相加。8 种直接捕获的传说形态不需要石头。',
            'Sorted by remaining average within each source. Estimates use saved misses. Maximums count eligible attempts only. Do not add targets sharing a counter. The eight direct catches require no stones.') }}</p>
          <p>{{ t('野外只计符合条件的击败。喷火龙 X/Y 共用一次判定，晶洞三种石共用一次判定。两色都缺时先出普通的概率为 90%，出石后重置。团体战按缺少颜色的同色胜场计，未持有普通石时异色首领概率为 10%。拾取点每次判定至少间隔 15 场战斗，出现后需先拾取。',
            'Wild rolls require eligible defeats. Charizard X/Y share rolls, as do the three geode stones. With both colors missing, normal drops first 90% of the time. Drops reset pity. Raids count matching wins only. Shiny bosses have a 10% chance before owning normal. Pickup checks require at least 15 battles between checks. Collect pending items first.') }}</p>
        </details>
      </div>
      <div v-if="!rows.length" class="prompt">{{ summary.missing===0 && missingOnly ? t('两色超级石已全部集齐。','All stones collected!') : t('没有符合筛选条件的超级石。','No matching stones.') }}</div>
      <div v-else class="list">
        <div class="line heading">
          <span>{{ t('超级石 · 查看路线','Stone · View routes') }}</span><span>{{ t('获取条件','Source') }}</span>
          <span>{{ t('当前进度','Progress') }}</span><span>{{ t('获得目标颜色还需','Remaining for target') }}</span>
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
          <strong v-if="r.status!=='missing'" class="wide owned">✓ {{ r.status==='used'?t('使用中','In use'):t('已持有','Owned') }}</strong>
          <template v-else-if="r.cost">
            <div>
              <b>{{ tf('下次掉率 {p}','Next chance {p}',{p:percent(r.cost.rate)}) }}</b>
              <small>{{ tf('连续未出 {n} 次','{n} misses',{n:r.failures}) }}</small>
              <small v-if="r.next">{{ tf('下一颗最多 {n} 次','Any drop within {n}',{n:r.next.guarantee}) }}</small>
              <small v-if="r.pending!==undefined">{{ t('先拾取另一色','Collect other color first') }}</small>
              <small v-if="r.cooldown">{{ tf('判定前还差 {n} 场','{n} battles until check',{n:r.cooldown}) }}</small>
            </div>
            <div class="cost"><strong>{{ tf('平均 {n} 次','Avg. {n}',{n:r.cost.expected.toFixed(1)}) }}</strong>
              <small>{{ tf('最多 {n} 次','Max. {n}',{n:r.cost.guarantee}) }} · {{ t(...units[r.source.channel]) }}</small>
              <small v-if="r.raid && r.shiny && r.both">{{ t('异色首领出现率 10%','10% Shiny boss chance') }}</small>
            </div>
          </template>
          <strong v-else class="wide">{{ goal(r) }}</strong>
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
.line { display:grid; grid-template-columns:1.2fr 1.55fr 1fr 1.08fr; align-items:center; padding:11px 14px; gap:10px 16px; overflow-wrap:anywhere; }
.entry { background:var(--pc-surface); border-top:1px solid var(--pc-border); }
.heading { background:var(--tint); font-weight:650; }
.identity { text-align:left; flex-wrap:nowrap; gap:8px; }
.identity:hover b { text-decoration:underline; }
.identity img { flex:none; image-rendering:pixelated; }
small { display:block; font-size:13px; color:var(--vp-c-text-2); }
.gold { color:var(--vp-c-warning-1); }
.wide { grid-column:span 2; }
.owned,em { color:var(--vp-c-green-1); }
em { font-size:12px; margin-left:8px; font-style:normal; }
@media(max-width:900px){
  .line { grid-template-columns:repeat(2,minmax(0,1fr)); padding:12px; }
  .heading { display:none; }
  .entry:nth-child(2) { border:0; }
  .entry div:nth-child(2) { grid-column:1/-1; }
  .identity { grid-column:1/-1; }
  .filters select { flex:1 1 118px; min-width:0; }
  .filters input[type=search] { flex-basis:100%; }
  .overview a { margin-left:0; }
}
</style>
