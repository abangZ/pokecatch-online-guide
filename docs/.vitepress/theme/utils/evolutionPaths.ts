import type { ItemSource } from './pokedexSearch';

export type EvoLink = {
  id: number;
  cond: string;
  condEn?: string;
  itemSource?: ItemSource;
};
type Stage = { id: number; via?: EvoLink };
type Species = { id: number; evoTo: EvoLink[] };

export function buildEvolutionPaths(list: Species[]) {
  const byId = new Map(list.map(mon => [mon.id, mon]));
  // Several Burmy forms lead to Mothim, but evoFrom records only one of them.
  const targets = new Set(list.flatMap(mon => mon.evoTo.map(link => link.id)));
  const paths: Stage[][] = [];
  function visit(mon: Species, path: Stage[]) {
    if (!mon.evoTo.length) paths.push(path);
    for (const link of mon.evoTo) {
      const next = byId.get(link.id);
      if (next && !path.some(stage => stage.id === next.id)) {
        visit(next, [...path, { id: next.id, via: link }]);
      }
    }
  }
  for (const mon of list) {
    if (mon.evoTo.length && !targets.has(mon.id)) visit(mon, [{ id: mon.id }]);
  }

  return (id: number) => {
    const current = paths.filter(path => path.some(stage => stage.id === id));
    const roots = new Set(current.map(path => path[0].id));
    return [...current, ...paths.filter(path => roots.has(path[0].id) && !current.includes(path))];
  };
}
