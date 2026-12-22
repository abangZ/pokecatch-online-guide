function state(mega, key, shiny) {
  const [ready, used] = (shiny ? mega.s : mega.g)[key] ?? [];
  return ready ? 'ready' : used ? 'used' : 'missing';
}

function progress(box, stone, source, shiny) {
  const {mega,mons} = box;
  const {key} = stone;
  const i = Number(shiny);
  const attempts = mega.exact?.[key]?.[i] ?? null;
  switch (source.channel) {
    case 'chapter_raid':
      return source.dropPolicy === 'fixed' ? {fixed:1} : {attempts};
    case 'wild':
    case 'geode':
      return {attempts};
    case 'spot': {
      const pending = mega.wait[key];
      if (pending === i) return {fixed:0};
      const elapsed = mega.battles - mega.qb[key];
      const cooldown = elapsed >= 0 ? Math.max(0,source.gap - elapsed) : 0;
      return {attempts,pending,cooldown};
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
    return {stone, shiny, status, source, raid, ...(status === 'missing' && progress(box,stone,source,shiny))};
  }));
}
