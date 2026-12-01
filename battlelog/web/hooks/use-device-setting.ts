import { useCallback, useEffect, useState } from 'react';

const memory = new Map<string, string>();

function read(key: string): unknown {
  try { return JSON.parse(memory.get(key) ?? localStorage.getItem(key) ?? 'null'); }
  catch { return null; }
}

export function useDeviceSetting<T>(key: string, channel: string, normalize: (input: unknown) => T) {
  const [raw, setRaw] = useState(() => ({ key, value: read(key) }));
  useEffect(() => {
    const refresh = (event: Event) => {
      if (event.type === 'storage') {
        const changedKey = (event as StorageEvent).key;
        if (changedKey !== null && changedKey !== key) return;
        memory.delete(key);
      } else if ((event as CustomEvent<string>).detail !== key) return;
      setRaw({ key, value: read(key) });
    };
    window.addEventListener('storage', refresh);
    window.addEventListener(channel, refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener(channel, refresh);
    };
  }, [key, channel]);

  const save = useCallback((value: T) => {
    const serialized = JSON.stringify(value);
    let persisted = true;
    try {
      localStorage.setItem(key, serialized);
      memory.delete(key);
    } catch {
      memory.set(key, serialized);
      persisted = false;
    }
    setRaw({ key, value });
    window.dispatchEvent(new CustomEvent(channel, { detail: key }));
    return persisted;
  }, [key, channel]);

  return [normalize(raw.key === key ? raw.value : read(key)), save] as const;
}
