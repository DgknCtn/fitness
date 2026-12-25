// Antrenman sürerken ekranı açık tut. Uygulamaya dönünce kilit yeniden istenir (tarayıcı arka planda bırakır).
import { useEffect } from 'preact/hooks';

type Sentinel = { release: () => Promise<void>; released: boolean };
let sentinel: Sentinel | null = null;
let wanted = false;

async function acquire() {
  const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<Sentinel> } }).wakeLock;
  if (!wl || !wanted || document.visibilityState !== 'visible') return;
  if (sentinel && !sentinel.released) return;
  try { sentinel = await wl.request('screen'); } catch { /* pil tasarrufu vb. */ }
}
async function release() {
  try { await sentinel?.release(); } catch { /* yok say */ }
  sentinel = null;
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') acquire(); });

export function useWakeLock(active: boolean) {
  useEffect(() => {
    wanted = active;
    if (active) acquire(); else release();
  }, [active]);
}

export const wakeLockSupported = () => 'wakeLock' in navigator;
