import { onMounted, watch, type Ref } from 'vue';
import { readDexStorage, writeDexStorage } from './dexProgress';

// Page preferences survive Box replacements. Keep free-text searches and pagination transient.
export function rememberFilters(key: string, fields: Record<string, Ref>, choices: Record<string, readonly string[]>) {
  onMounted(() => {
    let stored;
    try {
      stored = JSON.parse(readDexStorage(key) ?? 'null');
    } catch {
      stored = null;
    }
    for (const [name, field] of Object.entries(fields)) {
      const value = stored?.[name];
      if (choices[name]?.includes(value) || (typeof field.value === 'boolean' && typeof value === 'boolean')) {
        field.value = value;
      }
    }
    watch(Object.values(fields), () => {
      const values = Object.entries(fields).map(([name, field]) => [name, field.value]);
      writeDexStorage(key, JSON.stringify(Object.fromEntries(values)));
    });
  });
}
