import {megaPityCost, megaTargetCost} from '../../../../scripts/mega-pity.mjs';

function state(mega, key, shiny) {
  const [ready, used] = (shiny ? mega.s : mega.g)[key] ?? [];
  return ready ? 'ready' : used ? 'used' : 'missing';
}

function missing(mega, key) {
  return Number(state(mega,key,false) === 'missing') + Number(state(mega,key,true) === 'missing');
}

function estimate(box, stone, source, shiny, raid) {
  const {mega,mons} = box;
  const {key} = stone;
  const i = Number(shiny);
  const tag = source.counterKey;
  const both = missing(mega,key) === 2;
  switch (source.channel) {
    case 'chapter_raid': {
      if (source.dropPolicy === 'fixed') return {fixed: 1};
      const old = mega.r[key] ?? 0;
      const dry = mega.dry[key] ?? {n:old, s:Math.floor(old * raid.migration.shinyShare)};
      const failures = shiny ? dry.s : dry.n;
      const pity = raid.pity[shiny ? 'shiny' : 'normal'];
      return {failures, cost:megaPityCost(pity,failures), both};
    }
    case 'wild':
    case 'geode':
    case 'spot': {
      const pool = source.candidates ?? [key];
      const others = pool.filter(k => k !== key).map(k => missing(mega,k));
      const anyOwned = !both || others.some(n => n < 2);
      let failures, pending, cooldown;
      if (source.channel === 'wild') {
        failures = mega.nd[tag] ?? (anyOwned ? 0 : mega.n[tag] ?? 0);
      } else if (source.channel === 'geode') {
        // The game increments opened[4] before migrating. Here the next geode is still unopened.
        failures = mega.stoneDry ?? (anyOwned ? 0 : mega.opened);
      } else {
        pending = mega.wait[key];
        if (pending === i) return {pending, fixed:0};
        const elapsed = mega.battles - mega.qb[key];
        cooldown = elapsed >= 0 ? Math.max(0,source.gap - elapsed) : 0;
        failures = mega.qd[tag] ?? (anyOwned ? 0 : mega.q[tag] ?? 0);
      }
      // An uncollected spot blocks new checks. After pickup only the other color remains.
      const cost = megaTargetCost(source.pity, failures, 1, shiny, both && pending === undefined, others);
      const shared = others.some(Boolean) || both && pending === undefined;
      return {failures, cost, pending, cooldown, next:shared ? megaPityCost(source.pity,failures) : null};
    }
    case 'casino':
      return {coins:Math.max(0,source.coinPusher.eligibleThreshold - mega.coins)};
    case 'story':
      return {fixed:1};
    case 'milestone': {
      if (source.rollUnit === 'towerBest') return {left:Math.max(0,source.floor - mega.tower)};
      if (source.rollUnit === 'eggsWhileNursing') return {left:Math.max(0,source.eggs - mega.au[i])};
      if (source.rollUnit === 'hatched') return {left:mega.hatched[i] ? 0 : 1};
      const rank = Math.max(-1,...mons.filter(m => m.id === source.id && m.shiny === shiny).map(m => m.rank));
      return {rank, left:Math.max(0,source.rank - Math.max(0,rank))};
    }
  }
}

export function stoneAnalysis(guide, box) {
  if (!box?.mega) return null;
  const {mega} = box;
  return guide.stones.flatMap(stone => [false,true].map(shiny => {
    const status = state(mega, stone.key, shiny);
    const sources = stone.sources.filter(s => s.color === 'both' || s.color === (shiny ? 'shiny' : 'normal'));
    const story = sources.find(s => s.channel === 'story');
    const available = story && !mega.kalos && (!story.starter || (!mega.labClaimed && (!mega.starter || mega.starter === story.starter)));
    const source = (available && story) || sources.find(s => s.channel !== 'story') || story;
    const raid = source.channel === 'chapter_raid' ? guide.chapterRaids.find(r=>r.key===stone.key) : null;
    return {stone, shiny, status, source, raid, ...(status === 'missing' && estimate(box,stone,source,shiny,raid))};
  }));
}
