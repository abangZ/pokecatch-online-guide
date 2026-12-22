// Also runs inside the user's game tab as a bookmark. Keep it self-contained.
// A game save never leaves that tab when using the bookmark.
export function pickBox(s){
  // SaveWire fmt 2 packs the roster and Dex separately. Only project fields
  // required by the guide. Leave account, location and source UIDs behind.
  if(s.fmt===2){
    const {m,r=[],dx}=s.mz;
    if(!Array.isArray(m)||s.mons!==undefined)throw new RangeError('Invalid packed Box');
    const mons=m.map(row=>Array.isArray(row)
      ? {...row[7],uid:row[0],id:row[1],level:row[2],reg:r[row[4]]}
      : row);
    const dex=dx===1?Object.fromEntries(Object.entries(s.dex??{}).map(([id,row])=>
      [id,Array.isArray(row)?{shiny:row[3]}:row])):s.dex;
    s={...s,mons,dex};
  }else if(s.fmt!=null)throw new RangeError('Unknown save version');
  const mons=[];
  const stats=['atk','spa','def','spd','spe'];
  function add(m,source){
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
  // Retain capacity and progression only. A fresh day never needs the send log.
  const under=s.under;
  const underground=under&&{
    extra:under.extra??0,slots:Math.max(1+(under.extra??0),under.slots?.length??0),
    best:under.best??0
  };
  // A running factory stores the source UID. Keep only original Box offsets.
  const run=s.candy?.run;
  const factoryIndices=run&&s.mons.flatMap((m,i)=>
    m.uid!=null&&run.mons.some(entry=>entry.src===m.uid)?[i]:[]);
  return {format:'pc-box-1',mons,shinyDex,autoSwitch:s.autoSwitch!==false,
    linkTo:s.link?.to??null,...underground&&{underground},...run&&{factoryIndices}};
}
