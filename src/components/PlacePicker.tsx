'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon';

type City = { city: string; n: number };
type Places = { riyadh: { total: number; towns: City[] }; kingdom: { total: number; regions: { region: string; n: number; cities: City[] }[] } };
export type Geo = 'riyadh_city' | 'riyadh_region' | 'all';

const RIYADH_REGION = 'منطقة الرياض';
const short = (r: string) => r.replace(/^منطقة\s+/, '');

/**
 * مدينة الرياض | منطقة الرياض ▾ | كل المملكة ▾
 * The two menus list only places with active auctions (with counts); the button shows the choice.
 * `place` is '' or 'city:<name>' / 'region:<name>' (sent to the APIs as ?place=).
 */
export function PlacePicker({ kind, focus, geo, place, onChange }: {
  kind: 'auctions' | 'assets'; focus?: string; geo: string; place: string; onChange: (geo: Geo, place: string) => void;
}) {
  const [open, setOpen] = useState<'' | 'region' | 'kingdom'>('');
  const [data, setData] = useState<Places | null>(null);
  const [q, setQ] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => { setData(null); }, [kind, focus]);
  useEffect(() => {
    if (!open || data) return;
    fetch(`/api/places?kind=${kind}${focus ? `&focus=${focus}` : ''}`).then((r) => r.json()).then((d) => d.kingdom && setData(d)).catch(() => {});
  }, [open, data, kind, focus]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) setOpen('');
    };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [open]);

  const name = place.replace(/^(city|region):/, '');
  const regionLabel = geo === 'riyadh_region' && place ? name : 'منطقة الرياض';
  const kingdomLabel = geo === 'all' && place ? (place.startsWith('region:') ? short(name) : name) : 'كل المملكة';
  const pick = (g: Geo, p = '') => { onChange(g, p); setOpen(''); setQ(''); };

  const regions = useMemo(() => {
    const k = q.trim();
    return (data?.kingdom.regions ?? [])
      .map((r) => ({ ...r, cities: r.cities.filter((c) => !(r.region === RIYADH_REGION && c.city === 'الرياض')) }))
      .map((r) => (k ? { ...r, cities: r.cities.filter((c) => c.city.includes(k)) } : r))
      .filter((r) => !k || r.cities.length || r.region.includes(k));
  }, [data, q]);

  const row = (label: string, n: number | undefined, on: boolean, act: () => void, strong = false) => (
    <button onClick={act} role="menuitemradio" aria-checked={on}
      className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-right text-sm ${on ? 'bg-[var(--accent-soft)] font-semibold text-[var(--accent)]' : 'hover:bg-[var(--sunk)]'} ${strong ? 'font-semibold' : ''}`}>
      <span className="truncate">{label}</span>
      {n != null && <span className={`num flex-none text-xs ${on ? '' : 'muted'}`}>{n}</span>}
    </button>
  );
  const loading = <div className="space-y-2 p-2" role="status" aria-label="جاري التحميل">{[70, 50, 60, 40].map((w) => <div key={w} className="skeleton h-4" style={{ width: `${w}%` }} />)}</div>;
  const panel = (title: string, body: React.ReactNode) => (
    <>
      <button className="fixed inset-0 z-[1150] bg-black/25 md:hidden" aria-label="إغلاق" onClick={() => setOpen('')} />
      <div role="menu" aria-label={title}
        className="sheet-in fixed inset-x-0 bottom-0 z-[1200] max-h-[75dvh] overflow-y-auto rounded-t-2xl border border-[var(--border)] bg-[var(--card)] p-2 pb-[calc(.5rem+env(safe-area-inset-bottom))] shadow-[0_16px_40px_-12px_rgba(16,33,27,.3)] md:absolute md:inset-auto md:left-0 md:top-[calc(100%+6px)] md:max-h-[70vh] md:w-80 md:rounded-xl md:pb-2">
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-[var(--border-strong)] md:hidden" />
        <div className="px-3 pb-1 pt-1 text-xs font-semibold text-[var(--muted)]">{title}</div>
        {body}
      </div>
    </>
  );
  const chevron = (on: boolean) => <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className={`opacity-60 transition-transform ${on ? 'rotate-180' : ''}`}><path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>;

  return (
    <div ref={ref} className="seg relative" role="group" aria-label="النطاق الجغرافي">
      <button onClick={() => pick('riyadh_city')} aria-pressed={geo === 'riyadh_city'}>مدينة الرياض</button>
      <button onClick={() => setOpen(open === 'region' ? '' : 'region')} aria-pressed={geo === 'riyadh_region'} aria-expanded={open === 'region'} aria-haspopup="menu" className="flex items-center gap-1.5">
        <span className="max-w-[9rem] truncate">{regionLabel}</span>{chevron(open === 'region')}
      </button>
      <button onClick={() => setOpen(open === 'kingdom' ? '' : 'kingdom')} aria-pressed={geo === 'all'} aria-expanded={open === 'kingdom'} aria-haspopup="menu" className="flex items-center gap-1.5">
        <span className="max-w-[9rem] truncate">{kingdomLabel}</span>{chevron(open === 'kingdom')}
      </button>

      {open === 'region' && panel('منطقة الرياض — المدن والمحافظات', !data ? loading : (
        <div className="space-y-0.5">
          {row('كل منطقة الرياض', data.riyadh.total, geo === 'riyadh_region' && !place, () => pick('riyadh_region'), true)}
          {data.riyadh.towns.map((t) => row(t.city, t.n, place === `city:${t.city}`, () => pick('riyadh_region', `city:${t.city}`)))}
          {data.riyadh.towns.length === 0 && <p className="muted px-3 py-2 text-xs">لا توجد مزادات نشطة خارج مدينة الرياض في المنطقة الآن.</p>}
        </div>
      ))}

      {open === 'kingdom' && panel('كل المملكة — حسب المنطقة', (
        <div className="space-y-2">
          <label className="relative block px-1">
            <span className="sr-only">ابحث عن مدينة</span>
            <span className="muted pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"><Icon name="search" size={15} /></span>
            <input className="input pr-9" placeholder="ابحث عن مدينة…" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          {!data ? loading : (
            <>
              {!q && row('كل المملكة', data.kingdom.total, geo === 'all' && !place, () => pick('all'), true)}
              {regions.map((r) => (
                <div key={r.region} className="border-t border-[var(--border)] pt-1.5">
                  {r.region === RIYADH_REGION
                    ? row(r.region, r.n, geo === 'riyadh_region' && !place, () => pick('riyadh_region'), true)
                    : row(r.region, r.n, place === `region:${r.region}`, () => pick('all', `region:${r.region}`), true)}
                  <div className="pr-3">
                    {r.cities.map((c) => row(c.city, c.n, place === `city:${c.city}`, () => pick(r.region === RIYADH_REGION ? 'riyadh_region' : 'all', `city:${c.city}`)))}
                  </div>
                </div>
              ))}
              {regions.length === 0 && <p className="muted px-3 py-2 text-xs">لا توجد مدينة بهذا الاسم فيها مزادات نشطة.</p>}
            </>
          )}
        </div>
      ))}
    </div>
  );
}
