import plan from '../../data/underground-core.json' with { type: 'json' };

export const coreDayKey = 'pokecatch-guide:underground:core-day:' + plan.build;
export const coreCaves = Object.keys(plan.order);
export const baysLeft = sent => Math.min(plan.slots, plan.teams.length - sent);

// Assign in bay order. A cave may reappear in another wave, a team may not.
// Ignore unknown choices and stale drafts before looking up a preference list.
export function validCoreDay(sent, draft) {
  if (!Array.isArray(sent) || !Array.isArray(draft) || ![0, 4, 8, 10].includes(sent.length)
      || draft.length !== baysLeft(sent.length)) return false;
  const choices = [...sent, ...draft];
  for (let i = 0; i < choices.length; i += plan.slots) {
    const wave = choices.slice(i, i + plan.slots);
    const known = wave.filter(key => key !== '');
    if (i < sent.length && known.length !== wave.length) return false;
    if (new Set(known).size !== known.length || !known.every(key => coreCaves.includes(key))) return false;
  }
  return true;
}

export function coreDispatch(sent, draft) {
  if (!validCoreDay(sent, draft)) throw new Error('Invalid core dispatch');
  const used = new Set();
  // A gap in a draft bay can change every following choice.
  const gap = draft.indexOf('');
  const prefix = gap === -1 ? draft : draft.slice(0, gap);
  return [...sent, ...prefix].map((cave, index) => {
    const team = plan.order[cave].find(id => !used.has(id));
    if (team === undefined) throw new Error('No unused core team for ' + cave);
    used.add(team);
    return { cave, team, wave: 1 + Math.floor(index / plan.slots), bay: 1 + index % plan.slots };
  });
}
