import { Icon } from './icons';
// Dinlenme sayacı. Bitiş zamanı saklanır: sayfa yenilense ya da ekran kilitlense de doğru süre gösterilir.
import { useEffect, useState } from 'preact/hooks';
import { box, useBox } from './signals';
import { fmtSec } from '../domain/dates';

const KEY = 'spor_timer';
interface TimerState { end: number; label: string; ownerSetId?: string }
const timer = box<TimerState | null>(load());
let audioCtx: AudioContext | null = null;
let hideT: ReturnType<typeof setTimeout> | undefined;
let beeped = false;

function load(): TimerState | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    return v && v.end > Date.now() - 5000 ? v : null;
  } catch { return null; }
}
function persist(v: TimerState | null) {
  try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch { /* yok say */ }
}

export function startTimer(sec: number, ownerSetId?: string, label = 'DİNLENME') {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = audioCtx || new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch { /* ses yok */ }
  beeped = false;
  clearTimeout(hideT);
  const v = { end: Date.now() + sec * 1000, label, ownerSetId };
  persist(v);
  timer.set(v);
}
export function adjustTimer(delta: number) {
  const v = timer.get();
  if (!v) return;
  const end = Math.max(Date.now(), v.end) + delta * 1000;
  if (end <= Date.now()) { stopTimer(); return; }
  beeped = false;
  const nv = { ...v, end };
  persist(nv);
  timer.set(nv);
}
export function stopTimer() {
  clearTimeout(hideT);
  persist(null);
  timer.set(null);
}
/** Set geri alınınca, o setin başlattığı sayaç durur */
export function stopTimerFor(setId: string) {
  if (timer.get()?.ownerSetId === setId) stopTimer();
}
export const timerRunning = () => !!timer.get();

function beep() {
  if (!audioCtx) return;
  try {
    [0, 0.25].forEach(t => {
      const o = audioCtx!.createOscillator(), g = audioCtx!.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(audioCtx!.destination);
      g.gain.setValueAtTime(0.25, audioCtx!.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx!.currentTime + t + 0.18);
      o.start(audioCtx!.currentTime + t); o.stop(audioCtx!.currentTime + t + 0.2);
    });
  } catch { /* yok say */ }
}

export function RestTimer() {
  const v = useBox(timer);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!v) return;
    const i = setInterval(() => tick(x => x + 1), 250);
    const vis = () => tick(x => x + 1);
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(i); document.removeEventListener('visibilitychange', vis); };
  }, [v]);
  if (!v) return <div class="rest-timer" id="rest-timer" />;
  const left = Math.ceil((v.end - Date.now()) / 1000);
  const ready = left <= 0;
  if (ready && !beeped) {
    beeped = true;
    beep();
    navigator.vibrate?.([200, 100, 200]);
    hideT = setTimeout(stopTimer, 5000);
  }
  return (
    <div class={`rest-timer show${ready ? ' ready' : ''}`} id="rest-timer" role="timer" aria-live="off">
      <button class="rt-btn" onClick={() => adjustTimer(-15)} aria-label="15 saniye azalt">−15</button>
      <div class="rt-mid">
        <div class="rt-time" id="rt-time">{ready ? 'HAZIR' : fmtSec(left)}</div>
        <div class="rt-lbl" id="rt-lbl">{ready ? 'SIRADAKİ SET' : v.label}</div>
      </div>
      <button class="rt-btn" onClick={() => adjustTimer(15)} aria-label="15 saniye artır">+15</button>
      <button class="rt-btn rt-close" onClick={stopTimer} aria-label="Sayacı kapat"><Icon name="x" size={18} /></button>
    </div>
  );
}
