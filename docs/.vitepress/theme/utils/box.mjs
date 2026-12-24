import {pickBox,megaSnapshot} from '../../../../shared/box-export.mjs';
import {predictStones} from '../../../../shared/mega-sequence.mjs';
import rules from '../../data/box-rules.json' with {type:'json'};
import targets from '../../data/win-targets.json' with {type:'json'};
import db from '../../data/win-rules.json' with {type:'json'};

export const boxKey='pokecatch-guide:box:v1';

export {pickBox};

function downloadBox(select,selectMega,predict){
  if(location.origin!=='https://pokecatch-online.app')return alert('请在游戏页使用 / Open the game first');
  const raw=localStorage.getItem('gachamon-save-v1');
  if(!raw)return alert('未找到本机存档 / No local save');
  const file=new Blob([JSON.stringify(select(JSON.parse(raw),selectMega,predict))],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(file);
  a.download='pokecatch-box.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
export const bookmark='javascript:'+encodeURIComponent('('+downloadBox.toString()+')('+[pickBox,megaSnapshot,predictStones].join(',')+')');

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
    check(!('shinyDex' in input)&&!('caughtDex' in input)&&input.mons.every(m=>m&&typeof m==='object'&&!('source' in m||'away' in m)));
  }
  const box=input.format===undefined?pickBox(input):input;
  check(box.format==='pc-box-1'&&Array.isArray(box.shinyDex)&&box.shinyDex.every(Number.isInteger)&&
    typeof box.autoSwitch==='boolean'&&box.mons.length);
  const shinyDex=[...new Set(box.shinyDex.filter(id=>Object.hasOwn(db.stats,id)))];
  const mons=box.mons.map(({id,level,rank,shiny,source,away,up,h,ban})=>{
    check(Number.isInteger(id)&&Object.hasOwn(db.stats,id)&&int(level,100)&&level>0&&int(rank,db.maxRank)&&
      typeof shiny==='boolean'&&typeof away==='boolean'&&['box','under','daycare'].includes(source)&&
      (h===''||stat(h))&&up&&typeof up==='object'&&!Array.isArray(up)&&
      Object.keys(up).length<=rules.taste.raised&&
      Object.entries(up).every(([k,v])=>stat(k)&&k!==h&&Number.isFinite(v)&&v>0&&v<=rules.taste.max)&&
      Array.isArray(ban)&&ban.every(k=>typeof k==='string'&&Object.hasOwn(db.moves,k)));
    return {id,level,rank,shiny,source,away,up,h,ban:[...new Set(ban)]};
  });
  const result={format:box.format,autoSwitch:box.autoSwitch,shinyDex,mons};
  if(box.caughtDex!==undefined){
    check(Array.isArray(box.caughtDex)&&box.caughtDex.every(Number.isInteger));
    result.caughtDex=[...new Set(box.caughtDex.filter(id=>Object.hasOwn(db.stats,id)))];
  }
  if(box.mega!==undefined)result.mega=megaSnapshot(box.mega);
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
    const {extra,slots,best}=box.underground??{};
    check(int(extra,3)&&int(slots,4)&&slots>=1+extra&&int(best,targets.underground.cap));
    result.underground={extra,slots,best};
  }
  return result;
}

export function boxMembers(box){
  const got=new Set(box.shinyDex.flatMap(id=>[id,rules.forms[id]]));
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
