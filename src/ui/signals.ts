// Küçük gözlemlenebilir değer: arayüz durumları (bildirim, alt sayfa, sayaç) için
import { useEffect, useState } from 'preact/hooks';

export interface Box<T> { get(): T; set(v: T): void; sub(fn: () => void): () => void }

export function box<T>(initial: T): Box<T> {
  let v = initial;
  const ls = new Set<() => void>();
  return {
    get: () => v,
    set: nv => { v = nv; ls.forEach(f => f()); },
    sub: fn => { ls.add(fn); return () => { ls.delete(fn); }; },
  };
}

export function useBox<T>(b: Box<T>): T {
  const [, force] = useState(0);
  useEffect(() => b.sub(() => force(x => x + 1)), [b]);
  return b.get();
}
