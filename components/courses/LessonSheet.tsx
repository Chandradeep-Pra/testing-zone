"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export default function LessonSheet({ open, onClose, children, fullscreen = false }: { open: boolean; onClose: () => void; children: ReactNode; fullscreen?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const startY = useRef<number | null>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    const previous = document.activeElement as HTMLElement | null;
    dialog.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { dialog.close(); document.body.style.overflow = overflow; previous?.focus(); };
  }, [open]);
  return <dialog ref={ref} aria-label="Lesson contents" onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === ref.current) onClose(); }} className={`lesson-sheet ${fullscreen ? "lesson-sheet-fullscreen" : ""}`}>
    <div className="flex h-full min-h-0 flex-col bg-[var(--surface)]" onClick={event => event.stopPropagation()}>
      <div className="relative flex h-12 shrink-0 items-center justify-center border-b border-[var(--border)] px-5" onTouchStart={event => { startY.current = event.touches[0].clientY; }} onTouchEnd={event => { if (startY.current !== null && event.changedTouches[0].clientY - startY.current > 60) onClose(); startY.current = null; }}>
        <span aria-hidden="true" className="absolute top-2 h-1 w-8 rounded-full bg-[var(--border-strong)]" />
        <span className="mt-2 text-sm font-semibold">Lesson contents</span>
        <button type="button" onClick={onClose} aria-label="Close lesson contents" className="absolute right-1 top-1 grid h-11 w-11 place-items-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]"><X size={20} /></button>
      </div>
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  </dialog>;
}
