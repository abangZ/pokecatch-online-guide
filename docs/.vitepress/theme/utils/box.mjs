import {pickBox,megaSnapshot} from '../../../../shared/box-export.mjs';
import {predictStones} from '../../../../shared/mega-sequence.mjs';
import {canBeShiny} from './specialForms.mjs';
import dex from '../../data/pokemon-index.json' with {type:'json'};
import rules from '../../data/box-rules.json' with {type:'json'};
import targets from '../../data/win-targets.json' with {type:'json'};
import db from '../../data/win-rules.json' with {type:'json'};

export const boxKey='pokecatch-guide:box:v1';
// Independent of the game build, site release and pc-box-1 storage format.
export const bookmarkVersion='1.0.0';

export {pickBox};

function downloadBox(select,selectMega,predict,version){
  if(location.origin!=='https://pokecatch-online.app')return alert('请在游戏页使用 / Open the game first');
  const raw=localStorage.getItem('gachamon-save-v1');
  if(!raw)return alert('未找到本机存档 / No local save');
  const box=select(JSON.parse(raw),selectMega,predict);
  box.bookmarkVersion=version;
  const file=new Blob([JSON.stringify(box)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(file);
  a.download='pokecatch-box.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
export const bookmark='javascript:'+encodeURIComponent('('+downloadBox.toString()+')('+[pickBox,megaSnapshot,predictStones].join(',')+','+JSON.stringify(bookmarkVersion)+')');

const check=ok=>{if(!ok)throw new RangeError('Invalid Box file');};
const stat=k=>['atk','spa','def','spd','spe'].includes(k);
const int=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
export function parseBox(text){
  const file=JSON.parse(text);
  const raw=file?.pokecatch===1?file.save:file;
  const input=raw?.fmt===2 && raw.format===undefined?pickBox(raw):raw;
  check(input?.fmt===undefined);
  check(input && Array.isArray(input.mons) && (input.mons.length||input.under?.slots?.length||input.pension?.mons?.length));
  if(input.format===undefined){
    // Project raw saves only. A truncated export would lose its source and away flags.
    check(!('shinyDex' in input||'caughtDex' in input||'dexDisplay' in input||'eliteProgress' in input)&&input.mons.every(m=>m&&typeof m==='object'&&!('source' in m||'away' in m)));
  }
  const box=input.format===undefined?pickBox(input):input;
  check(box.format==='pc-box-1'&&typeof box.autoSwitch==='boolean'&&box.mons.length);
  const dexIds=ids=>{
    check(Array.isArray(ids)&&ids.every(Number.isInteger));
    return [...new Set(ids.filter(id=>Object.hasOwn(db.stats,id)))];
  };
  const shinyDex=dexIds(box.shinyDex);
  const mons=box.mons.map(({id,level,rank,shiny,source,away,up,h,ban})=>{
    check(Number.isInteger(id)&&Object.hasOwn(db.stats,id)&&int(level,100)&&level>0&&int(rank,db.maxRank)&&
      typeof shiny==='boolean'&&(!shiny||canBeShiny(id))&&typeof away==='boolean'&&['box','under','daycare'].includes(source)&&
      (h===''||stat(h))&&up&&typeof up==='object'&&!Array.isArray(up)&&
      Object.keys(up).length<=rules.taste.raised&&
      Object.entries(up).every(([k,v])=>stat(k)&&k!==h&&Number.isFinite(v)&&v>0&&v<=rules.taste.max)&&
      Array.isArray(ban)&&ban.every(k=>typeof k==='string'&&Object.hasOwn(db.moves,k)));
    return {id,level,rank,shiny,source,away,up,h,ban:[...new Set(ban)]};
  });
  const result={format:box.format,autoSwitch:box.autoSwitch,shinyDex,mons};
  if(box.caughtDex!==undefined)result.caughtDex=dexIds(box.caughtDex);
  if(box.mega!==undefined)result.mega=megaSnapshot(box.mega);
  // Preserve the original source through storage and site backups. Legacy
  // exports carry no version. Never infer one from the available game fields.
  if(raw.format===undefined||box.boxSource==='save')result.boxSource='save';
  else if(typeof box.bookmarkVersion==='string'&&/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(box.bookmarkVersion))
    result.bookmarkVersion=box.bookmarkVersion;
  if(box.dexDisplay!==undefined){
    const display=source=>{
      const caught=dexIds(source?.caught),seen=dexIds(source?.seen);
      const held=new Set(caught);
      check(!seen.some(id=>held.has(id)));
      return {caught,seen};
    };
    result.dexDisplay=display(box.dexDisplay);
    if(box.dexDisplay.shiny!==undefined)result.dexDisplay.shiny=display(box.dexDisplay.shiny);
  }
  if(box.eliteProgress!==undefined){
    const {zones,leagues}=box.eliteProgress??{};
    const table=v=>v&&typeof v==='object'&&!Array.isArray(v);
    check(table(zones)&&table(leagues));
    const progress=result.eliteProgress={zones:{},leagues:{}};
    if(box.eliteProgress.access!==undefined){
      const {underground,regions,forms}=box.eliteProgress.access??{};
      check(typeof underground==='boolean'&&typeof forms==='boolean'&&Array.isArray(regions)&&
        regions.every(key=>targets.leagues.some(l=>l.region===key)));
      progress.access={underground,regions:[...new Set(regions)],forms};
    }
    for(const [id,row] of Object.entries(zones)){
      check(/^[1-9][0-9]*$/.test(id)&&int(row?.best,5)&&typeof row.captured==='boolean'&&
        Array.isArray(row.got)&&row.got.length===5&&row.got.every(x=>['','gem','item','frame','capture','shiny'].includes(x)));
      if(Object.hasOwn(db.stats,id))progress.zones[id]={best:row.best,got:row.got,captured:row.captured};
    }
    for(const [region,row] of Object.entries(leagues)){
      check(targets.leagues.some(l=>l.region===region)&&int(row?.best,5)&&Array.isArray(row.gems)&&row.gems.length===5&&
        row.gems.every((x,i)=>x===''||(i<row.best&&(x===null||targets.types.includes(x)))));
      progress.leagues[region]={best:row.best,gems:row.gems};
    }
  }
  if(box.ownedOnly===true)result.ownedOnly=true;
  if(box.factoryIndices!==undefined){
    check(Array.isArray(box.factoryIndices)&&box.factoryIndices.every(i=>
      Number.isInteger(i)&&mons[i]?.source==='box'));
    result.factoryIndices=[...new Set(box.factoryIndices)];
  }
  if(box.linkTo!==undefined&&box.linkTo!=='unknown'){
    check(box.linkTo===null||Object.hasOwn(rules.pools,box.linkTo));
    result.linkTo=box.linkTo;
  }
  if(box.underground!==undefined){
    const {extra,slots,best,top}=box.underground??{};
    const {cap}=targets.underground;
    check(int(extra,3)&&int(slots,4)&&slots>=1+extra&&int(best,cap));
    result.underground={extra,slots,best};
    if(top!==undefined){
      check(int(top,cap));
      result.underground.top=top;
    }
    const a=box.underground.assignments;
    if(a!==undefined){
      const owned=team=>{
        check(Array.isArray(team)&&team.every(i=>Number.isInteger(i)&&mons[i]?.source==='box'));
        return [...new Set(team)];
      };
      check(a&&Array.isArray(a.drafts)&&a.drafts.length===slots);
      result.underground.assignments={road:owned(a.road),raid:owned(a.raid),drafts:a.drafts.map(owned)};
    }
  }
  return result;
}

// Since 0.6.34 migration can reset the current record. Older exports only carry best.
/** @param {{best:number, top?:number}} progress */
export const undergroundDepth=progress=>Math.max(progress.top??0,progress.best);
export function undergroundStarts(progress){
  const depth=undergroundDepth(progress);
  return targets.underground.starts.filter(f=>f===1||f<=depth);
}

export function boxMembers(box){
  // Game.shinyGot counts every Unown letter once for #201. Other alternate
  // forms use FORMS.LIST, not the display number shared by event costumes.
  const got=new Set(box.shinyDex.flatMap(id=>[id,dex[id]?.num===201?201:rules.forms[id]]));
  const bonuses={};
  for(const [region,pool] of Object.entries(rules.pools)){
    const n=pool.filter(id=>got.has(id)).length;
    bonuses[region]=Math.floor(n*targets.dexSteps/pool.length)*(targets.dexMax/targets.dexSteps);
  }
  return box.mons.map(m=>({...m,taste:'',shinyBonus:m.shiny?bonuses[rules.regions[m.id]]:0}));
}

export function readBox(){
  const text=localStorage.getItem(boxKey);
  return text===null?null:parseBox(text);
}
