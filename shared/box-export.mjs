import {predictStones} from './mega-sequence.mjs';

// Also runs inside the user's game tab as a bookmark. Keep it self-contained.
// A game save never leaves that tab when using the bookmark.
export function pickBox(s, selectMega=megaSnapshot, predict=predictStones){
  // SaveWire fmt 2 packs the roster and Dex separately. Only project fields
  // required by the guide. Leave account, location and source UIDs behind.
  if(s.fmt===2){
    const {m,r=[],dx}=s.mz;
    if(!Array.isArray(m)||s.mons!==undefined)throw new RangeError('Invalid packed Box');
    const mons=m.map(row=>Array.isArray(row)
      ? {...row[7],uid:row[0],id:row[1],level:row[2],reg:r[row[4]]}
      : row);
    const dex=dx===1?Object.fromEntries(Object.entries(s.dex??{}).map(([id,row])=>
      [id,Array.isArray(row)?{caught:row[0],shiny:row[3]}:row])):s.dex;
    s={...s,mons,dex};
  }else if(s.fmt!=null)throw new RangeError('Unknown save version');
  const mons=[],factoryIndices=[],indices=new Map();
  const run=s.candy?.run;
  const stats=['atk','spa','def','spd','spe'];
  function add(m,source){
    // Loan copies in an expedition never become owned when it returns.
    if(m.lent)return;
    if(source==='box'&&m.uid!=null)indices.set(m.uid,mons.length);
    if(source==='box'&&run&&m.uid!=null&&run.mons.some(entry=>entry.src===m.uid))factoryIndices.push(mons.length);
    const reg=m.reg==='kanto2'?'johto':m.reg||'kanto';
    const up={};
    for(const k of stats)if(m.taste?.up?.[k])up[k]=Number(m.taste.up[k]);
    mons.push({id:Number(m.id),level:Number(m.level),rank:Number(m.rank??0),shiny:!!m.shiny,
      source,away:reg===s.link?.to,up,h:stats.includes(m.taste?.h)?m.taste.h:'',
      ban:(m.ban??[]).filter(k=>/^[a-z0-9-]+$/.test(k)&&typeof k==='string')});
  }
  for(const m of s.mons)add(m,'box');
  for(const slot of s.under?.slots??[])for(const m of slot.mons??[])add(m,'under');
  for(const item of s.pension?.mons??[])add(item.mon,'daycare');
  const shinyDex=Object.keys(s.dex??{}).filter(id=>s.dex[id]?.shiny).map(Number);
  // Keep only exact caught IDs. Seen entries alone do not count as captures.
  const caughtDex=s.dex && Object.keys(s.dex).filter(id=>s.dex[id]?.caught>0||s.dex[id]?.shiny).map(Number);
  // Game.inDex also counts pending trades. They affect the picture only, never the roster.
  let dexDisplay;
  if(s.dex&&s.seen){
    const held=new Set(mons.map(m=>m.id)),shinyHeld=new Set(mons.filter(m=>m.shiny).map(m=>m.id));
    for(const entry of [s.tradeOut,s.tradeIn,...s.worldOuts??[],...s.mktOut??[]]){
      if(entry?.mon)held.add(Number(entry.mon.id));
      if(entry?.mon?.shiny)shinyHeld.add(Number(entry.mon.id));
    }
    // The 17 plate forms of Arceus also satisfy ownership of a registered #493.
    for(const ids of [held,shinyHeld])for(const id of ids)if(id>=49301&&id<=49317)ids.add(493);
    const caught=[],seen=[];
    for(const id of new Set([...Object.keys(s.dex),...Object.keys(s.seen)])){
      if(s.dex[id]&&held.has(Number(id)))caught.push(Number(id));
      else if(s.dex[id]||s.seen[id])seen.push(Number(id));
    }
    dexDisplay={caught,seen};
    // Shiny history drives the bonus. Portraits use the current shiny owners
    // (including pending trades) and the separate shiny sightings instead.
    if(s.seenShiny){
      const history=new Set([...shinyDex,...Object.keys(s.seenShiny).filter(id=>s.seenShiny[id]).map(Number)]);
      dexDisplay.shiny={caught:[...shinyHeld],seen:[...history].filter(id=>!shinyHeld.has(id))};
    }
  }
  // Project temporary assignments to owned offsets only. Never export game IDs or the send log.
  const under=s.under;
  const underground=under&&{
    extra:under.extra??0,slots:Math.max(1+(under.extra??0),under.slots?.length??0),
    best:under.best??0,...under.top!==undefined&&{top:under.top}
  };
  if(underground){
    const own=team=>Array.isArray(team)?team.filter(uid=>indices.has(uid)).map(uid=>indices.get(uid)):[];
    const road=own(s.road);
    const raid=[...new Set(Object.entries(s.eventTeams??{}).flatMap(([key,team])=>key.startsWith('raid:')?own(team):[]))];
    const drafts=Array.from({length:underground.slots},(_,i)=>own(s.eventTeams?.['under:'+i]));
    if(road.length||raid.length||drafts.some(team=>team.length))underground.assignments={road,raid,drafts};
  }
  // Keep the new ladder separate from legacy rewards. No timestamps, party
  // snapshots, game UIDs, or information about other players leave the game.
  let eliteProgress;
  if('adv' in s||s.elite||s.eliteLeague){
    const tiers=[1,2,3,4,5];
    const zones={},leagues={};
    for(const [id,row] of Object.entries(s.elite??{})){
      if(!row||!Number.isInteger(Number(id)))continue;
      const got=tiers.map(i=>['gem','item','frame','capture','shiny'].includes(row.got?.[i])?row.got[i]:'');
      zones[id]={best:row.r?row.r.t??0:row.t??0,got,captured:!!row.mc?.caught||got[0]==='capture'};
    }
    for(const [region,row] of Object.entries(s.eliteLeague??{})){
      if(!row||!['kanto','johto','hoenn','sinnoh','unova','kalos'].includes(region))continue;
      const gems=tiers.map(i=>row.gems?.[i]===null?null:row.gems?.[i]??'');
      leagues[region]={best:row.t??0,gems};
    }
    eliteProgress={zones,leagues};
    // 0.6.313 Game.regionDone uses the final league chapter index or its
    // champion badge. Project only the unlocks, never the adventure log.
    if('adv' in s){
      const badges=s.adv?.badges??[];
      const ends=[['kanto',13,'Maître'],['johto',29,'Maître Johto'],['hoenn',47,'Maître Hoenn'],
        ['sinnoh',64,'Maître Sinnoh'],['unova',82,'Maître Unys'],['kalos',100,'Maître Kalos']];
      const regions=ends.filter(([,last,badge])=>s.adv?.unlocked>last||badges.includes(badge)).map(([key])=>key);
      eliteProgress.access={underground:badges.includes('Forêt'),regions,
        forms:[386,38601,38602,38603].every(id=>!!s.dex?.[id])};
    }
  }
  const mega=s.mega && selectMega({
    ...s.mega, exact:undefined, stoneDry:under?.stoneDry, opened:under?.opened?.[4], battles:s.stats?.battles,
    tower:Math.max(s.tower?.top??0,s.tower?.best?.floor??0), coins:s.casino?.push?.mc,
    kalos:s.adv ? s.adv.unlocked>100 || !!s.adv.badges?.includes('Maître Kalos') : null,
    starter:s.adv?.gifts?.['starter-kanto-kalos'], labClaimed:!!s.adv?.gifts?.['gem-kanto-kalos'],
    hatched:[false,true].map(color=>s.mons.some(m=>m.id===115 && !!m.shiny===color && m.egg))
  });
  if(mega){
    const exact=predict(mega,s.trainer);
    if(exact)mega.exact=exact;
  }
  return {format:'pc-box-1',ownedOnly:true,mons,shinyDex,...dexDisplay&&{dexDisplay},...eliteProgress&&{eliteProgress},...caughtDex&&{caughtDex},autoSwitch:s.autoSwitch!==false,...mega&&{mega},
    linkTo:s.link?.to??null,...underground&&{underground},...run&&{factoryIndices}};
}

// Shared by the bookmark, userscript and Box reader. Preserve absent dry
// counters for legacy saves and validate forecasts on portable Box imports.
export function megaSnapshot(m){
  const keys=('venusaurite charizardite-x charizardite-y blastoisinite beedrillite pidgeotite alakazite slowbronite '+
    'gengarite kangaskhanite pinsirite gyaradosite aerodactylite ampharosite steelixite scizorite heracronite '+
    'houndoominite tyranitarite sceptilite blazikenite swampertite gardevoirite sablenite mawilite aggronite '+
    'medichamite manectite sharpedonite cameruptite altarianite banettite absolite glalitite salamencite '+
    'metagrossite lopunnite garchompite lucarionite abomasite galladite audinite').split(' ');
  const check=ok=>{if(!ok)throw new RangeError('Invalid Mega Stone data');};
  const count=(n=0)=>{check(Number.isSafeInteger(n)&&n>=0);return n;};
  const pair=a=>{check(Array.isArray(a)&&a.length===2);return a.map(count);};
  const map=(obj,read,ids=keys)=>{
    check(obj && typeof obj==='object' && !Array.isArray(obj));
    return Object.fromEntries(ids.filter(k=>Object.hasOwn(obj,k)).map(k=>[k,read(obj[k])]));
  };
  const out={g:map(m.g,pair),s:map(m.s,pair),au:pair(m.au??[0,0]),
    dry:map(m.dry??{},v=>({n:count(v.n),s:count(v.s)})),
    wait:map(m.wait??{},v=>{check(v===0||v===1);return v;}),
    tower:count(m.tower),coins:count(m.coins),battles:count(m.battles),opened:count(m.opened),
    kalos:typeof m.kalos==='boolean'?m.kalos:null,labClaimed:!!m.labClaimed,
    starter:[1,4,7].includes(m.starter)?m.starter:null,hatched:[0,1].map(i=>!!m.hatched?.[i])};
  if(m.stoneDry!=null)out.stoneDry=count(m.stoneDry);
  if(m.exact!==undefined)out.exact=map(m.exact,a=>{
    check(Array.isArray(a)&&a.length===2);
    return a.map(n=>{check(n===null||(Number.isInteger(n)&&n>=0&&n<=4096));return n;});
  });
  for(const k of ['n','nd','q','qd','qb','r'])out[k]=map(m[k]??{},count,keys.concat('charizardite'));
  return out;
}
