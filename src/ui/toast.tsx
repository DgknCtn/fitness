import { box, useBox } from './signals';

interface ToastState { msg: string; undo: (() => void) | null; show: boolean }
const toast = box<ToastState>({ msg: '', undo: null, show: false });
let t: ReturnType<typeof setTimeout> | undefined;

export function showToast(msg: string, undo?: () => void) {
  toast.set({ msg, undo: undo || null, show: true });
  clearTimeout(t);
  t = setTimeout(() => toast.set({ ...toast.get(), show: false, undo: null }), undo ? 6000 : 2600);
}

function runUndo() {
  const fn = toast.get().undo;
  toast.set({ ...toast.get(), show: false, undo: null });
  if (fn) fn();
}

export function Toast() {
  const s = useBox(toast);
  return (
    <div id="toast" class={`toast${s.show ? ' show' : ''}${s.undo ? ' has-undo' : ''}`} role="status" aria-live="polite">
      {s.msg}
      {s.undo && <button class="toast-undo" onClick={runUndo}>GERİ AL</button>}
    </div>
  );
}
