// Also serialized into the export bookmark. Keep this function self-contained.
// v0.6.292: the sequence position advances independently of the miss counter.
export function predictStones(m,trainer) {
  const valid = value => Number.isSafeInteger(value) ||
    (typeof value === 'string' && value.length > 0 && value.length <= 128);
  if (!valid(trainer?.since) || !valid(trainer?.id)) return;

  // Game.fixedRoll uses two 32-bit accumulators. Only return the resulting
  // attempt numbers, never the trainer fields, seed, or random samples.
  const prefix = trainer.since + ':' + trainer.id + '|';
  function roll(stream,position,lane) {
    const text = prefix + stream + '|' + position + '|' + lane;
    let a = 1779033703 ^ (24348 << 16 | 41597);
    let b = 3144134277 ^ (15337 << 16 | 49222);
    for (let i=0; i<text.length; i++) {
      const code = text.charCodeAt(i);
      a = Math.imul(a ^ code,2654435761);
      b = Math.imul(b ^ code,1597334677);
    }
    const mix = (x,y) => Math.imul(x ^ x>>>16,2246822507) ^ Math.imul(y ^ y>>>13,3266489909);
    a = mix(a,b);
    b = mix(b,a);
    return ((b & 2097151)*4294967296 + (a>>>0)) / 9007199254740992;
  }

  const result = {};
  const held = (key,color) => (color ? m.s : m.g)[key]?.some(Boolean) || result[key]?.[color] != null;
  const incomplete = key => !held(key,0) || !held(key,1);
  function record(key,color,n) {
    const pair = result[key] ??= [null,null];
    pair[color] = n;
  }

  // One roll per eligible defeat, geode, or pickup check. Rebuild the
  // candidate list after each award, preserving the game's pool order.
  function pool(keys,stream,start,dry,base,from,step,lane,spot=false) {
    let candidates = keys.filter(incomplete);
    for (let n=1; candidates.length && n<=keys.length*600; n++) {
      const at = start+n-1;
      const chance = base + Math.max(0,dry+2-from)*step;
      if (roll(stream,at,lane) >= chance) {
        dry++;
        continue;
      }
      dry = 0;
      const key = spot ? keys[0] : candidates[Math.floor(roll(stream,at,lane+1)*candidates.length)];
      const color = held(key,0) ? 1 : held(key,1) ? 0 : Number(roll(stream,at,spot ? 1 : lane+2)<0.1);
      record(key,color,n);
      candidates = candidates.filter(incomplete);
    }
  }
  const anyOwned = keys => keys.some(key=>held(key,0)||held(key,1));
  for (const [base,from,tags] of [
    [0.01,100,'venusaurite charizardite blastoisinite beedrillite sceptilite blazikenite swampertite aggronite lopunnite'],
    [0.015,75,'houndoominite'],
    [0.03,50,'pinsirite scizorite heracronite tyranitarite mawilite']
  ]) {
    for (const tag of tags.split(' ')) {
      const keys = tag==='charizardite' ? ['charizardite-x','charizardite-y'] : [tag];
      const start = m.n[tag] ?? 0;
      pool(keys,'gem:'+tag,start,m.nd[tag] ?? (anyOwned(keys) ? 0 : start),base,from,0.005,0);
    }
  }
  const geodes = ['aerodactylite','steelixite','sablenite'];
  pool(geodes,'geode4',m.opened,m.stoneDry ?? (anyOwned(geodes) ? 0 : m.opened),0.1,10,0.025,20);
  for (const key of ['gengarite','ampharosite','medichamite','cameruptite','banettite','galladite']) {
    if (m.wait[key] !== undefined) record(key,m.wait[key],0);
    const start = m.q[key] ?? 0;
    pool([key],'spot:'+key,start,m.qd[key] ?? (anyOwned([key]) ? 0 : start),0.01,35,0.005,0,true);
  }

  // Count all wins against this boss. Its color and drop use separate
  // lanes of the same win. Only a missing color can advance its dry streak.
  for (const key of ['pidgeotite','slowbronite','gyaradosite','manectite','sharpedonite',
    'altarianite','absolite','glalitite','abomasite']) {
    const start = m.r[key] ?? 0;
    const dry = m.dry[key] ? [m.dry[key].n,m.dry[key].s] : [start,Math.floor(start*0.1)];
    const stream = 'mraid:'+key;
    for (let n=1; incomplete(key) && n<=4096; n++) {
      const at = start+n-1;
      const color = Number(held(key,0) || roll(stream,at,0)<0.1);
      if (held(key,color)) continue;
      const chance = 0.03 + Math.max(0,dry[color]+2-(color ? 10 : 30))*(color ? 0.01 : 0.005);
      if (roll(stream,at,1)<chance) record(key,color,n);
      else dry[color]++;
    }
  }
  return result;
}
