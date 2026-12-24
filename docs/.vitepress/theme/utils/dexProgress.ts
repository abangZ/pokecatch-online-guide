import { computed, inject, onMounted, onUnmounted, provide, shallowRef, type InjectionKey } from 'vue';
import { useBox } from './useBox';
import { boxProgress } from './boxProgress.mjs';
import pokedex from '../../data/pokedex-full.json';
import grid from '../../data/pokedex-grid.json';

const STORAGE_KEY = 'pc-dex-caught';
const guideIds = new Set(pokedex.list.map(({ id }) => id));
const dexNumbers: Partial<Record<number, string>> = grid.dexNoById;

export function formatDexNum({ id, num, megaTag }: { id: number; num: number; megaTag?: string }) {
  const base = String(num).padStart(3, '0');
  return dexNumbers[id] ?? (megaTag ? `${base}-${megaTag}` : base);
}

function parseIds(text: string): number[] {
  const ids: unknown = JSON.parse(text);
  if (!Array.isArray(ids) || !ids.every((id) => guideIds.has(id))) {
    throw new Error('Invalid Pokédex progress');
  }
  return ids;
}

function loadProgress() {
  const text = readDexStorage(STORAGE_KEY);
  try {
    return new Set<number>(text === null ? [] : parseIds(text));
  } catch {
    return new Set<number>();
  }
}

export function readDexStorage(key: string) {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeDexStorage(key: string, value: string) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Progress stays available in memory if browser storage is disabled or full.
  }
}

function createDexProgress() {
  const { box, error } = useBox();
  const progress = computed(() => boxProgress(box.value));
  const training = computed(() => progress.value.training);
  const imported = computed(() => progress.value.caught);
  const manual = shallowRef(new Set<number>());
  const caught = computed(() => new Set([...manual.value, ...imported.value]));

  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) manual.value = loadProgress();
  };
  onMounted(() => {
    manual.value = loadProgress();
    window.addEventListener('storage', onStorage);
  });
  onUnmounted(() => window.removeEventListener('storage', onStorage));

  // Save only manual marks. Replacing or clearing My Box must remove its contribution.
  function setDexCaught(ids: Iterable<number>, mark: boolean) {
    const next = new Set(manual.value);
    for (const id of ids) {
      if (!mark) next.delete(id);
      else if (!imported.value.has(id)) next.add(id);
    }
    manual.value = next;
    writeDexStorage(STORAGE_KEY, exportDexProgress());
  }

  function toggleDexCaught(id: number) {
    if (!imported.value.has(id)) setDexCaught([id], !manual.value.has(id));
  }

  function exportDexProgress() {
    return JSON.stringify([...manual.value].sort((a, b) => a - b));
  }

  function importDexProgress(text: string) {
    const ids = parseIds(text);
    const next = new Set([...manual.value, ...ids]);
    manual.value = next;
    writeDexStorage(STORAGE_KEY, exportDexProgress());
  }

  return { box, error, training, imported, manual, caught, setDexCaught, toggleDexCaught,
    exportDexProgress, importDexProgress };
}

// Share one live Box and one set of manual marks between pages and the global detail modal.
const progressKey: InjectionKey<ReturnType<typeof createDexProgress>> = Symbol('dex-progress');

export function provideDexProgress() {
  provide(progressKey, createDexProgress());
}

export function useDexProgress() {
  return inject(progressKey)!;
}
