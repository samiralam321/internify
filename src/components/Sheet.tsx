import { useLayoutEffect, useRef, type ReactNode } from 'react';

/** A panel that rises from the bottom of a phone. Drag it down, tap outside, or press Back to close it. */
export function Sheet({ labelledBy, onClose, children }: { labelledBy: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ y: number; at: number } | null>(null);
  // Before the panel leaves the page, so closing it returns the focus to what opened it.
  useLayoutEffect(() => {
    const box = ref.current;
    if (box && !box.open) box.showModal();
    return () => box?.close();
  }, []);

  const move = (y: number) => { if (ref.current && drag.current) ref.current.style.translate = `0 ${Math.max(0, y - drag.current.y)}px`; };
  const end = (y: number) => {
    const from = drag.current;
    drag.current = null;
    if (!ref.current || !from) return;
    const gone = y - from.y;
    ref.current.classList.remove('dragging');
    ref.current.style.translate = '';
    // Far enough, or a quick flick.
    if (gone > 120 || (gone > 30 && gone / (performance.now() - from.at) > 0.5)) onClose();
  };

  return (
    <dialog ref={ref} className="sheetbox" aria-labelledby={labelledBy}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="grab"
        onPointerDown={(e) => { if (e.target instanceof HTMLButtonElement) return; drag.current = { y: e.clientY, at: performance.now() }; e.currentTarget.setPointerCapture(e.pointerId); ref.current?.classList.add('dragging'); }}
        onPointerMove={(e) => move(e.clientY)} onPointerUp={(e) => end(e.clientY)} onPointerCancel={() => end(0)}>
        <button type="button" className="sr" onClick={onClose}>Close</button>
      </div>
      {children}
    </dialog>
  );
}
