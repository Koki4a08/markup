import { useSyncExternalStore } from 'react';

type Layout = 'grid' | 'list';

function preference<T extends string>(key: string, initial: T, isValid: (value: string | null) => value is T) {
  let value = initial;
  try {
    const saved = localStorage.getItem(key);
    if (isValid(saved)) value = saved;
  } catch {
    // Preferences still work for this session without storage.
  }
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const get = () => value;
  const set = (next: T) => {
    value = next;
    try { localStorage.setItem(key, next); } catch { /* session only */ }
    listeners.forEach((listener) => listener());
  };
  return { get, set, subscribe };
}

const layout = preference<Layout>('markup:dashboard-layout', 'grid', (value): value is Layout => value === 'grid' || value === 'list');
const motion = preference<'system' | 'reduce'>('markup:motion', 'system', (value): value is 'system' | 'reduce' => value === 'system' || value === 'reduce');

export function useLayoutPreference() {
  return [useSyncExternalStore(layout.subscribe, layout.get, layout.get), layout.set] as const;
}

export function useMotionPreference() {
  return [useSyncExternalStore(motion.subscribe, motion.get, motion.get), setMotionPreference] as const;
}

export function initMotionPreference() {
  document.documentElement.toggleAttribute('data-reduce-motion', motion.get() === 'reduce');
}

function setMotionPreference(value: 'system' | 'reduce') {
  motion.set(value);
  initMotionPreference();
}

export function reduceMotion(): boolean {
  return motion.get() === 'reduce' || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
