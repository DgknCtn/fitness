import { Icon } from './icons';
import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import { box, useBox } from './signals';

export interface SheetOpts {
  title: string;
  render: () => ComponentChildren;
  /** false dönerse sayfa açık kalır */
  onSave?: () => boolean | void;
  saveLabel?: string;
}
interface SheetState { open: boolean; opts: SheetOpts | null; key: number }
const sheet = box<SheetState>({ open: false, opts: null, key: 0 });

export function openSheet(opts: SheetOpts) {
  sheet.set({ open: true, opts, key: sheet.get().key + 1 });
  requestAnimationFrame(() => { const b = document.getElementById('sheet-body'); if (b) b.scrollTop = 0; });
}
export function closeSheet() {
  sheet.set({ ...sheet.get(), open: false });
  (document.activeElement as HTMLElement | null)?.blur?.();
}

/** İçerik ayrı bileşen: içindeki hook'lar her açılışta sıfırdan başlar */
function SheetBody({ render }: { render: () => ComponentChildren }) { return <>{render()}</>; }

export function Sheet() {
  const s = useBox(sheet);
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number | null; dy: number }>({ y: null, dy: 0 });
  const onStart = (e: TouchEvent) => { drag.current = { y: e.touches[0].clientY, dy: 0 }; ref.current!.style.transition = 'none'; };
  const onMove = (e: TouchEvent) => {
    if (drag.current.y == null) return;
    drag.current.dy = Math.max(0, e.touches[0].clientY - drag.current.y);
    ref.current!.style.transform = `translateY(${drag.current.dy}px)`;
  };
  const onEnd = () => {
    if (drag.current.y == null) return;
    ref.current!.style.transition = '';
    ref.current!.style.transform = '';
    if (drag.current.dy > 90) closeSheet();
    drag.current.y = null;
  };
  const touch = { onTouchStart: onStart, onTouchMove: onMove, onTouchEnd: onEnd, onTouchCancel: onEnd };
  const o = s.opts;
  return (
    <>
      <div class={`overlay${s.open ? ' open' : ''}`} id="overlay" onClick={closeSheet} />
      <div class={`sheet${s.open ? ' open' : ''}`} id="sheet" ref={ref} role="dialog" aria-modal="true" aria-labelledby="sheet-title" inert={!s.open}>
        <div class="sheet-grab" id="sheet-grab" {...touch}><div class="sheet-handle" /></div>
        <div class="sheet-title" id="sheet-title" {...touch}>{o?.title}</div>
        <div class="sheet-body" id="sheet-body">{o && s.open ? <SheetBody key={s.key} render={o.render} /> : null}</div>
        <div class="sheet-footer">
          <button class="btn-cancel" onClick={closeSheet} aria-label="Kapat"><Icon name="x" size={20} /></button>
          {o?.onSave && (
            <button class="btn-save" id="sheet-save" onClick={() => { if (o.onSave!() !== false) closeSheet(); }}>
              {o.saveLabel || 'Kaydet'}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
