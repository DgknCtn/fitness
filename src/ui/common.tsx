import { useEffect, useRef, useState } from 'preact/hooks';
import { box } from './signals';
import { todayStr } from '../domain/dates';

/** Uygulama genelinde "bugün" (gece yarısı geçince güncellenir) */
export const today = box(todayStr());
export const nowTick = box(Date.now());
setInterval(() => {
  nowTick.set(Date.now());
  const t = todayStr();
  if (t !== today.get()) today.set(t);
}, 30000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  nowTick.set(Date.now());
  const t = todayStr();
  if (t !== today.get()) today.set(t);
});

interface NumInputProps {
  value: string;
  placeholder?: string;
  inputMode: 'decimal' | 'numeric';
  enterKeyHint?: 'next' | 'done';
  label: string;
  /** false dönerse giriş geçersiz işaretlenir */
  onInput: (v: string) => boolean;
  class?: string;
}

/** Yazarken kendi metnini tutar; odakta değilken dışarıdan gelen değere uyar */
export function NumInput(p: NumInputProps) {
  const ref = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(p.value);
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    if (document.activeElement !== ref.current) { setText(p.value); setInvalid(false); }
  }, [p.value]);
  return (
    <input
      ref={ref}
      class={`${p.class || 'set-inp'}${invalid ? ' invalid' : ''}`}
      type="text"
      inputMode={p.inputMode}
      enterKeyHint={p.enterKeyHint}
      placeholder={p.placeholder}
      aria-label={p.label}
      aria-invalid={invalid}
      value={text}
      onInput={e => {
        const v = (e.currentTarget as HTMLInputElement).value;
        setText(v);
        setInvalid(!p.onInput(v));
      }}
      onBlur={() => { if (!invalid) setText(p.value); }}
    />
  );
}

export const hex = (c: string, fallback = '#ffffff') => ({
  push: '#ff6b8a', pull: '#6b9fff', legs: '#6bffa0', swim: '#6be8ff', cardio: '#ffb86b',
} as Record<string, string>)[c] || fallback;
