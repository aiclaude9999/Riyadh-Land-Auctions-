'use client';
import Link from 'next/link';
import { Cover } from '@/components/Cover';
import dynamic from 'next/dynamic';
import type { MapItem } from '@/components/ListMap';
const ListMap = dynamic(() => import('@/components/ListMap'), { ssr: false, loading: () => <div className="skeleton h-full rounded-none" /> });
/** 1,900,000 → "1.9 م" · 850,000 → "850 ألف" */
const shortMoney = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, '')} م` : n >= 1e3 ? `${Math.round(n / 1e3)} ألف` : String(n));
import { GridSkeleton } from '@/components/Skeleton';
import { PlacePicker } from '@/components/PlacePicker';
import { ASSET_CHIPS, QuickChips, chipParams } from '@/components/QuickChips';
import { PriceMark } from '@/components/AssetInsights';
import { useEffect, useMemo, useState } from 'react';
import { CompareBar, useCompare } from '@/components/compare';
import { Countdown } from '@/components/Countdown';
import AssetInsights, { AssetNotes } from '@/components/AssetInsights';
import { STATUS_STYLE, fmtArea, fmtMoney, fmtMoneyShort, formatRiyadh, propertyLabel, statusLabel, usageLabel } from '@/components/format';
import { PROPERTY_LABELS, USAGE_LABELS } from '@/lib/normalize';

const SORTS = [{ v: 'ending', l: 'الأقرب انتهاءً' }, { v: 'newest', l: 'الأحدث' }, { v: 'price_asc', l: 'الأقل سعراً' }, { v: 'price_desc', l: 'الأعلى سعراً' }, { v: 'area_desc', l: 'الأكبر مساحة' }, { v: 'area_asc', l: 'الأصغر مساحة' }];
const EMPTY = { q: '', usage: '', status: '', district: '', minArea: '', maxArea: '', minPrice: '', maxPrice: '' };

export default function PropertiesPage() {
  const cmp = useCompare();
  const [showF, setShowF] = useState(false);
  const [geo, setGeo] = useState('riyadh_city');
  const [place, setPlace] = useState('');
  const [chips, setChips] = useState<string[]>([]);
  const [view, setView] = useState<'list' | 'map'>('list');
  const [active, setActive] = useState<string | null>(null);
  const [follow, setFollow] = useState(false);
  const [bbox, setBbox] = useState<[number, number, number, number] | null>(null);
  const [type, setType] = useState('');
  const [sort, setSort] = useState('ending');
  const [f, setF] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<any>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});

  const qs = useMemo(() => {
    const p = new URLSearchParams({ geo, sort, page: String(page), pageSize: '30', ...(place && { place }) });
    if (type) p.set('propertyType', type);
    for (const [k, v] of Object.entries(f)) if (v) p.set(k, v);
    for (const [k, v] of Object.entries(chipParams(ASSET_CHIPS, chips))) p.set(k, v);
    if (bbox) p.set('bbox', bbox.join(','));
    return p.toString();
  }, [geo, place, type, sort, f, page, chips, bbox]);

  useEffect(() => {
    let alive = true;
    const load = () => fetch(`/api/assets?${qs}`).then((r) => r.json()).then((d) => alive && setData(d));
    load();
    const t = setInterval(load, 60_000);
    return () => { alive = false; clearInterval(t); };
  }, [qs]);
  // type counts for the chips (same filters, all types)
  useEffect(() => {
    const p = new URLSearchParams(qs); p.delete('propertyType'); p.set('pageSize', '1');
    fetch(`/api/assets?${p}`).then((r) => r.json()).then((d) => setCounts(d.byType ?? {}));
  }, [qs]);

  const mapItems: MapItem[] = useMemo(() => (data?.items ?? []).filter((x: any) => x.latitude != null && x.longitude != null).map((x: any) => {
    const price = x.currentPrice ?? x.startPrice;
    return { id: x.id, lat: x.latitude, lng: x.longitude,
      label: price ? shortMoney(Number(price)) : x.areaSqm ? `${Math.round(x.areaSqm).toLocaleString('en-US')} م²` : '•',
      color: x.insights?.verdict === 'below' ? '#0f7a4f' : x.insights?.verdict === 'above' ? '#c0392b' : '#126b4a' };
  }), [data]);
  const set = (k: keyof typeof EMPTY, v: string) => { setF((x) => ({ ...x, [k]: v })); setPage(1); };
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const pages = data ? Math.max(1, Math.ceil(data.total / 30)) : 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">الأصول العقارية{place && <span className="muted font-semibold"> · {place.replace(/^(city|region):/, '')}</span>}</h1>
          <p className="muted text-xs">كل عقار معروض في المزادات (أرض، فيلا، عمارة…) بشكل مستقل، حسب موقع العقار نفسه</p>
        </div>
        <PlacePicker kind="assets" geo={geo} place={place} onChange={(g, p) => { setGeo(g); setPlace(p); setPage(1); }} />
      </div>

      <div className="seg max-w-full flex-wrap" role="group" aria-label="نوع العقار">
        <button onClick={() => { setType(''); setPage(1); }} aria-pressed={type === ''}>الكل <span className="num opacity-70">{total}</span></button>
        {Object.entries(PROPERTY_LABELS).map(([k, v]) => counts[k] ? (
          <button key={k} onClick={() => { setType(k); setPage(1); }} aria-pressed={type === k}>{v} <span className="num opacity-70">{counts[k]}</span></button>
        ) : null)}
      </div>

      <QuickChips chips={ASSET_CHIPS} on={chips} onChange={(n) => { setChips(n); setPage(1); }} />
      <button className="btn w-full md:hidden" onClick={() => setShowF((v) => !v)} aria-expanded={showF}>
        {showF ? 'إخفاء البحث والفلاتر' : 'بحث وفلاتر'}{Object.values(f).some(Boolean) && <span className="num chip bg-[var(--accent)] text-[var(--accent-ink)]">{Object.values(f).filter(Boolean).length}</span>}
      </button>
      <div className={`card grid-cols-2 gap-2 p-3 md:grid md:grid-cols-4 lg:grid-cols-8 ${showF ? 'grid' : 'hidden'}`}>
        <input className="input col-span-2" placeholder="بحث بالاسم أو الحي أو الجهة…" value={f.q} onChange={(e) => set('q', e.target.value)} />
        <input className="input" placeholder="الحي" value={f.district} onChange={(e) => set('district', e.target.value)} />
        <select className="input" value={f.usage} onChange={(e) => set('usage', e.target.value)}>
          <option value="">كل الاستخدامات</option>{Object.entries(USAGE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className="input" value={f.status} onChange={(e) => set('status', e.target.value)}>
          <option value="">النشطة</option><option value="live">جاري</option><option value="upcoming">قادم</option><option value="ended">منتهي</option>
        </select>
        <select className="input" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
          {SORTS.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
        </select>
        <div className="col-span-2 flex gap-1"><input className="input" inputMode="numeric" placeholder="المساحة من م²" value={f.minArea} onChange={(e) => set('minArea', e.target.value.replace(/\D/g, ''))} /><input className="input" inputMode="numeric" placeholder="إلى" value={f.maxArea} onChange={(e) => set('maxArea', e.target.value.replace(/\D/g, ''))} /></div>
        <div className="col-span-2 flex gap-1"><input className="input" inputMode="numeric" placeholder="السعر من ر.س" value={f.minPrice} onChange={(e) => set('minPrice', e.target.value.replace(/\D/g, ''))} /><input className="input" inputMode="numeric" placeholder="إلى" value={f.maxPrice} onChange={(e) => set('maxPrice', e.target.value.replace(/\D/g, ''))} /></div>
        {Object.values(f).some(Boolean) && <button className="btn" onClick={() => { setF(EMPTY); setPage(1); }}>مسح الفلاتر</button>}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="muted text-sm">{data ? <><span className="num font-semibold text-[var(--text)]">{data.total}</span> عقار{bbox ? ' في منطقة الخريطة' : ''}</> : ''}</div>
        <div className="seg lg:hidden" role="group" aria-label="طريقة العرض">
          <button onClick={() => setView('list')} aria-pressed={view === 'list'}>قائمة</button>
          <button onClick={() => setView('map')} aria-pressed={view === 'map'}>خريطة</button>
        </div>
        <label className="hidden cursor-pointer items-center gap-2 text-sm font-semibold lg:flex">
          <input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={follow} onChange={(e) => setFollow(e.target.checked)} /> ابحث عند تحريك الخريطة
        </label>
      </div>

      {data?.items.length === 0 && <div className="card muted p-10 text-center">لا توجد عقارات مطابقة — جرّب توسيع النطاق أو تغيير الفلاتر.</div>}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:items-start lg:gap-4">
      <div className={`min-w-0 ${view === 'map' ? 'hidden lg:block' : ''}`}>
      {!data && <GridSkeleton n={6} cover="aspect-[3/1] md:aspect-[21/9]" className="grid grid-cols-1 gap-3 md:grid-cols-2" />}
      <div key={`${geo}|${place}|${type}|${page}`} className="rise-list grid grid-cols-1 gap-3 md:grid-cols-2">
        {data?.items.map((x: any) => {
          const a = x.listing.auction;
          const img = x.images?.[0];
          return (
            <article key={x.id} id={`p-${x.id}`} onMouseEnter={() => setActive(x.id)} onMouseLeave={() => setActive(null)}
              className={`card lift flex flex-col overflow-hidden ${active === x.id ? '!border-[var(--accent)]' : ''}`}>
              <Link href={`/auctions/${a.id}`} className="block" tabIndex={-1} aria-hidden="true">
                <Cover src={img} ratio="aspect-[3/1] md:aspect-[21/9]" figure={fmtArea(x.areaSqm)}
                  caption={[propertyLabel(x.propertyType) === '—' ? null : propertyLabel(x.propertyType), x.district && `حي ${x.district.replace(/^حي\s+/, '')}`].filter(Boolean).join(' · ') || null}>
                  {x.insights?.verdict && <PriceMark verdict={x.insights.verdict} diff={x.insights.diffPct} />}
                </Cover>
              </Link>
              <div className="flex min-w-0 flex-1 flex-col gap-2 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className={`chip ${STATUS_STYLE[a.status]}`}>{statusLabel(a.status)}</span>
                    <span className="chip chip-quiet">{propertyLabel(x.propertyType) === '—' ? 'غير محدد' : propertyLabel(x.propertyType)}{x.usage ? ` · ${usageLabel(x.usage)}` : ''}</span>
                  </div>
                  <label className="flex flex-none cursor-pointer items-center gap-1.5 font-semibold"><input type="checkbox" className="h-4 w-4 accent-[var(--accent)]" checked={cmp.has(x.id)} onChange={() => cmp.toggle(x.id)} /> قارن</label>
                </div>
                <Link href={`/auctions/${a.id}`} className="line-clamp-2 text-[15px] font-bold leading-snug hover:text-[var(--accent)]">{x.title ?? a.title}</Link>
                <div className="muted truncate">{[x.district && `حي ${x.district.replace(/^حي\s+/, '')}`, x.city ?? x.region].filter(Boolean).join('، ') || (x.latitude != null ? 'على الخريطة' : 'الموقع غير متوفر')}{x.latitude != null && <> · <a className="link" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${x.latitude},${x.longitude}`}>خريطة ↗</a></>}</div>
                <div className="num grid grid-cols-3 gap-2 rounded-lg bg-[var(--sunk)] px-3 py-2">
                  <div><div className="label">المساحة</div><div className="fig whitespace-nowrap text-[16px]">{fmtArea(x.areaSqm) ?? '—'}</div></div>
                  <div><div className="label">{x.currentPrice ? 'آخر سعر' : 'الافتتاح'} (ر.س)</div><div className="fig whitespace-nowrap text-[16px]">{fmtMoneyShort(x.currentPrice ?? x.startPrice) ?? '—'}</div></div>
                  <div><div className="label">العربون (ر.س)</div><div className="fig whitespace-nowrap text-[16px]">{fmtMoneyShort(x.deposit) ?? '—'}</div></div>
                </div>
                <AssetNotes description={x.description} notes={x.notes} />
                <AssetInsights ins={x.insights} area={x.areaSqm} price={x.currentPrice ?? x.startPrice} deposit={x.deposit} asset={x} />
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--border)] pt-2">
                  <span className="muted truncate">{a.title} · <a href={x.listing.url} target="_blank" rel="noreferrer" className="link">{x.listing.source.name} ↗</a></span>
                  <span className="flex-none">{a.status === 'live' && a.endAt ? <Countdown to={a.endAt} compact /> : <span className="num muted">{formatRiyadh(a.status === 'upcoming' ? a.startAt : a.endAt)}</span>}</span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      </div>
      <div className={`${view === 'list' ? 'hidden lg:block' : ''} lg:sticky lg:top-[84px]`}>
        <div className="card h-[70dvh] overflow-hidden lg:h-[calc(100dvh-110px)]">
          <ListMap items={mapItems} active={active} follow={follow} onBounds={(b) => { setBbox(b); setPage(1); }}
            onPick={(id) => { setActive(id); setView('list'); setTimeout(() => document.getElementById(`p-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60); }} />
        </div>
        {data && mapItems.length < data.items.length && <p className="muted mt-1 text-xs">{data.items.length - mapItems.length} من عقارات هذه الصفحة بلا موقع على الخريطة.</p>}
      </div>
      </div>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button className="btn" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>السابق</button>
          <span className="num muted text-sm">{page} / {pages}</span>
          <button className="btn" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>التالي</button>
        </div>
      )}
      <CompareBar ids={cmp.ids} clear={cmp.clear} />
    </div>
  );
}
