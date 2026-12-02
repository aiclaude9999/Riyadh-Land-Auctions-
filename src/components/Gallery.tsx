'use client';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';

/** Full-screen photo viewer: swipe (scroll-snap), arrow buttons and keys, Esc to close, "3 / 12" counter. */
export function Gallery({ images, start, onClose }: { images: string[]; start: number; onClose: () => void }) {
  const track = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(start);
  const go = (n: number) => {
    const k = Math.max(0, Math.min(images.length - 1, n));
    track.current?.children[k]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  };
  useEffect(() => {
    track.current?.children[start]?.scrollIntoView({ inline: 'center', block: 'nearest' });
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      // RTL: the right arrow goes back, the left arrow goes forward
      if (e.key === 'ArrowLeft') go(i + 1);
      if (e.key === 'ArrowRight') go(i - 1);
    };
    document.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = ''; };
  }, [i]); // eslint-disable-line
  // follow the swipe
  useEffect(() => {
    const t = track.current;
    if (!t) return;
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setI(Number((e.target as HTMLElement).dataset.i))), { root: t, threshold: 0.6 });
    Array.from(t.children).forEach((c) => io.observe(c));
    return () => io.disconnect();
  }, []);

  return (
    <div className="fixed inset-0 z-[1300] flex flex-col bg-black/95 text-white" role="dialog" aria-modal="true" aria-label="معرض الصور">
      <div className="flex items-center justify-between px-4 py-3" style={{ paddingTop: 'max(12px, env(safe-area-inset-top))' }}>
        <span className="num text-sm opacity-80">{i + 1} / {images.length}</span>
        <button onClick={onClose} className="press rounded-full bg-white/10 p-2 hover:bg-white/20" aria-label="إغلاق"><Icon name="close" size={20} /></button>
      </div>
      <div ref={track} className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
        {images.map((src, k) => (
          <div key={src} data-i={k} className="grid h-full w-full flex-none snap-center place-items-center px-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={`صورة ${k + 1}`} referrerPolicy="no-referrer" className="max-h-full max-w-full rounded-lg object-contain" loading={Math.abs(k - start) < 2 ? 'eager' : 'lazy'} />
          </div>
        ))}
      </div>
      <div className="flex items-center justify-center gap-3 px-4 py-3" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
        <button onClick={() => go(i - 1)} disabled={i === 0} className="press rounded-full bg-white/10 px-4 py-2 text-sm font-semibold disabled:opacity-30">السابقة</button>
        <div className="flex max-w-[60vw] gap-1.5 overflow-x-auto">
          {images.map((src, k) => (
            <button key={src} onClick={() => go(k)} aria-label={`صورة ${k + 1}`} className={`h-10 w-14 flex-none overflow-hidden rounded-md border-2 ${k === i ? 'border-white' : 'border-transparent opacity-60'}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
        <button onClick={() => go(i + 1)} disabled={i === images.length - 1} className="press rounded-full bg-white/10 px-4 py-2 text-sm font-semibold disabled:opacity-30">التالية</button>
      </div>
    </div>
  );
}
