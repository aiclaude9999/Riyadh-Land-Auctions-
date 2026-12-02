'use client';
import Link from 'next/link';
import { GridSkeleton } from './Skeleton';
import { PlacePicker } from './PlacePicker';
import { AUCTION_CHIPS, QuickChips, chipParams } from './QuickChips';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuctionCard, type AuctionItem } from './AuctionCard';
import { SOURCE_STATUS, catLabel, formatRiyadh, timeAgo } from './format';
import { CATEGORY_LABELS, PROPERTY_LABELS, USAGE_LABELS } from '@/lib/normalize';

type Geo = 'riyadh_city' | 'riyadh_region' | 'all';
type Focus = 'land' | 'real_estate' | 'all';
const FOCUS: { v: Focus; label: string }[] = [
  { v: 'land', label: 'الأراضي' },
  { v: 'real_estate', label: 'كل العقارات' },
  { v: 'all', label: 'كل الأنواع' },
];
const SORTS = [
  { v: 'newest', label: 'الأحدث إضافة' },
  { v: 'ending', label: 'الأقرب انتهاءً' },
  { v: 'starting', label: 'الأقرب بدءاً' },
  { v: 'price_desc', label: 'الأعلى سعراً' },
  { v: 'price_asc', label: 'الأقل سعراً' },
  { v: 'area_desc', label: 'الأكبر مساحة' },
  { v: 'area_asc', label: 'الأصغر مساحة' },
];
const EMPTY_FILTERS = { q: '', category: '', source: '', status: '', city: '', district: '', organizer: '', startFrom: '', startTo: '', endFrom: '', endTo: '', minPrice: '', maxPrice: '', usage: '', propertyType: '', minArea: '', maxArea: '' };
type Filters = typeof EMPTY_FILTERS;

interface Stats {
  total: number; live: number; upcoming: number; endingToday: number; new24h: number; newSinceVisit?: number; savedSoon?: number; since?: string; lastUpdate: string | null;
  sources: { id: string; name: string; status: string; lastSuccessAt: string | null; lastError: string | null; enabled: boolean }[];
}

const load = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const store = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } };

export function Dashboard({ savedOnly = false }: { savedOnly?: boolean }) {
  const [geo, setGeo] = useState<Geo | null>(null);
  const [place, setPlace] = useState('');
  const [focus, setFocus] = useState<Focus>('land');
  const [sort, setSort] = useState('newest');
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [chips, setChips] = useState<string[]>([]);
  const [quick, setQuick] = useState<'' | 'endingToday' | 'new24h' | 'live' | 'upcoming'>('');
  // "since your last visit": remembered per device; the previous visit stays fixed for this browser session
  const [since, setSince] = useState<string | null>(null);
  const [below, setBelow] = useState<number | null>(null);
  useEffect(() => {
    let prev: string | null = null;
    try {
      const kept = sessionStorage.getItem('visitPrev');
      if (kept !== null) prev = kept || null;
      else { prev = localStorage.getItem('lastVisit'); sessionStorage.setItem('visitPrev', prev ?? ''); }
      localStorage.setItem('lastVisit', new Date().toISOString());
    } catch { /* private mode: fall back to 24 h */ }
    setSince(prev ?? new Date(Date.now() - 86_400_000).toISOString());
  }, []);
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [data, setData] = useState<{ total: number; items: AuctionItem[] } | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [facets, setFacets] = useState<{ cities: string[]; organizers: string[]; districts: string[]; sources: { id: string; name: string }[] } | null>(null);
  const [uiRefresh, setUiRefresh] = useState(60);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const pageSize = 24;

  // initial: geo from localStorage, else settings default
  useEffect(() => {
    fetch('/api/settings').then((r) => r.json()).then((s) => {
      setUiRefresh(s?.intervals?.uiRefreshSec ?? 60);
      setFocus(load<Focus | null>('focus', null) ?? s?.defaultFocus ?? 'land');
      setPlace(load<string>('place', ''));
      setGeo(load<Geo | null>('geo', null) ?? s?.defaultGeo ?? 'riyadh_city');
    }).catch(() => { setPlace(load<string>('place', '')); setGeo(load<Geo>('geo', 'riyadh_city')); });
    setSort(load('sort', 'newest'));
  }, []);

  const qs = useMemo(() => {
    if (!geo) return null;
    const p = new URLSearchParams({ geo, focus, sort, page: String(page), pageSize: String(pageSize), ...(place && { place }) });
    for (const [k, v] of Object.entries(filters)) if (v) p.set(k, v);
    for (const [k, v] of Object.entries(chipParams(AUCTION_CHIPS, chips))) p.set(k, v);
    if (savedOnly) p.set('saved', '1');
    if (quick === 'endingToday') p.set('endingToday', '1');
    if (quick === 'new24h') p.set('newSince', since ?? new Date(Date.now() - 86_400_000).toISOString());
    if (quick === 'new24h' || quick === 'endingToday') p.delete('status');
    if (quick === 'live' || quick === 'upcoming') p.set('status', quick);
    return p.toString();
  }, [geo, place, focus, sort, filters, page, savedOnly, quick, since, chips]);

  const reqId = useRef(0);
  const refresh = useCallback(async (silent = false) => {
    if (!qs || !geo) return;
    const id = ++reqId.current;
    if (!silent) setLoading(true);
    try {
      const [a, s] = await Promise.all([fetch(`/api/auctions?${qs}`).then((r) => r.json()), fetch(`/api/stats?geo=${geo}&focus=${focus}${place ? `&place=${encodeURIComponent(place)}` : ''}${since ? `&since=${encodeURIComponent(since)}` : ''}`).then((r) => r.json())]);
      if (id !== reqId.current) return;
      if (a.error) throw new Error(a.error);
      setData(a); setStats(s);
    } catch (e: any) {
      setMsg(`تعذر تحميل البيانات: ${e.message}`);
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [qs, geo, place, focus, since]);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    if (geo !== 'riyadh_city' || place || savedOnly) { setBelow(null); return; }
    fetch('/api/good-deals?verdict=below').then((r) => r.json()).then((d) => setBelow(typeof d.total === 'number' ? d.total : null)).catch(() => setBelow(null));
  }, [geo, place, savedOnly]);
  useEffect(() => { if (geo) fetch(`/api/facets?geo=${geo}&focus=${focus}`).then((r) => r.json()).then(setFacets).catch(() => {}); }, [geo, focus]);
  // UI auto-refresh from the database (default every 60s)
  useEffect(() => { const t = setInterval(() => refresh(true), uiRefresh * 1000); return () => clearInterval(t); }, [refresh, uiRefresh]);

  const sourceNames = useMemo(() => Object.fromEntries((stats?.sources ?? facets?.sources ?? []).map((s) => [s.id, s.name])), [stats, facets]);

  const setF = (k: keyof Filters, v: string) => { setFilters((f) => ({ ...f, [k]: v })); setPage(1); };
  const chooseGeo = (g: Geo, p = '') => { setGeo(g); setPlace(p); store('geo', g); store('place', p); setPage(1); };
  const chooseFocus = (f: Focus) => { setFocus(f); store('focus', f); setPage(1); };
  const chooseSort = (s: string) => { setSort(s); store('sort', s); setPage(1); };

  async function refreshNow() {
    setRefreshing(true); setMsg(null);
    try {
      const r = await fetch('/api/refresh', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then((r) => r.json());
      if (r.error) throw new Error(r.error);
      setMsg(r.note ?? `تمت جدولة تحديث ${r.queued.length} مصادر — ستظهر النتائج تلقائياً`);
      setTimeout(() => refresh(true), 15_000);
      setTimeout(() => refresh(true), 45_000);
      setTimeout(() => refresh(true), 150_000);
    } catch (e: any) {
      setMsg(`تعذر بدء التحديث: ${e.message}`);
    } finally {
      setRefreshing(false);
    }
  }

  async function toggleSave(a: AuctionItem) {
    await fetch(`/api/saved/${a.id}`, { method: a.saved ? 'DELETE' : 'POST' });
    setData((d) => d && { ...d, items: savedOnly && a.saved ? d.items.filter((x) => x.id !== a.id) : d.items.map((x) => (x.id === a.id ? { ...x, saved: a.saved ? null : { id: 'x' } } : x)) });
  }

  const activeFilterCount = Object.values(filters).filter(Boolean).length;
  const pages = data ? Math.max(1, Math.ceil(data.total / pageSize)) : 1;
  const okSources = stats?.sources.filter((s) => s.status === 'ok').length ?? 0;

  const scopeName = place ? place.replace(/^(city|region):/, '') : geo === 'riyadh_region' ? 'منطقة الرياض' : geo === 'all' ? 'المملكة' : 'مدينة الرياض';
  const Tile = ({ label, value, k, alert, sub }: { label: string; value?: number; k: typeof quick; alert?: boolean; sub?: string }) => (
    <button onClick={() => { setQuick(quick === k ? '' : k); setPage(1); }} aria-pressed={quick === k}
      className={`press flex min-w-0 flex-col items-start rounded-xl px-3.5 py-2.5 text-right transition-colors ${quick === k ? 'bg-[var(--card)] text-[var(--text)]' : 'bg-[var(--hero-tile)] hover:bg-white/20'}`}>
      <span className={`fig text-[28px] leading-tight ${alert && value ? (quick === k ? 'text-[var(--danger)]' : 'text-[#ffb4a8]') : quick === k ? 'text-[var(--accent)]' : 'text-[var(--hero-fig)]'}`}>{value ?? '—'}</span>
      <span className="text-[12.5px] font-semibold opacity-90">{label}</span>
      {sub && <span className="text-[11px] opacity-70">{sub}</span>}
    </button>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{savedOnly ? 'المزادات المحفوظة' : focus === 'land' ? 'مزادات الأراضي' : focus === 'real_estate' ? 'المزادات العقارية' : 'لوحة المزادات'}{place && <span className="muted font-semibold"> · {place.replace(/^(city|region):/, '')}</span>}</h1>
          <p className="muted text-sm">آخر تحديث <span className="num">{stats?.lastUpdate ? `${timeAgo(stats.lastUpdate)} · ${formatRiyadh(stats.lastUpdate)}` : '—'}</span> بتوقيت الرياض</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="seg" role="group" aria-label="نوع المزادات">
            {FOCUS.map((f) => <button key={f.v} onClick={() => chooseFocus(f.v)} aria-pressed={focus === f.v}>{f.label}</button>)}
          </div>
          {geo && <PlacePicker kind="auctions" focus={focus} geo={geo} place={place} onChange={chooseGeo} />}
          <button className="btn btn-primary" onClick={refreshNow} disabled={refreshing}>{refreshing ? 'جاري الطلب…' : 'تحديث الآن'}</button>
        </div>
      </div>

      {!savedOnly && (
        <section className="rise overflow-hidden rounded-2xl bg-[var(--hero)] p-4 text-[var(--hero-ink)] sm:p-5" aria-label="ملخص اليوم">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <div className="text-[13px] font-semibold opacity-80">اليوم في {scopeName}</div>
              <p className="mt-1 font-[family-name:var(--font-display)] text-[clamp(20px,2.3vw,27px)] font-bold leading-snug">
                <span className="fig text-[1.25em] text-[var(--hero-fig)]">{stats?.total ?? '—'}</span> مزاد{focus === 'land' ? ' أراضٍ' : focus === 'real_estate' ? ' عقاري' : ''} نشط
                {below != null && below > 0 && <>، منها <Link href="/good-deals" className="underline decoration-[var(--hero-fig)] decoration-2 underline-offset-4"><span className="fig text-[1.25em] text-[var(--hero-fig)]">{below}</span> قطعة أقل من سعر الحي</Link></>}
              </p>
              <Link href="/sources" className="mt-1 inline-block text-xs opacity-75 hover:opacity-100">
                المنصات تعمل: <span className="num">{okSources} من {stats?.sources.length ?? 0}</span> · آخر تحديث {stats?.lastUpdate ? timeAgo(stats.lastUpdate) : '—'}
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:w-[560px] lg:flex-none">
              <Tile label="جارية الآن" value={stats?.live} k="live" />
              <Tile label="تنتهي اليوم" value={stats?.endingToday} k="endingToday" alert />
              <Tile label="جديدة منذ زيارتك" value={stats?.newSinceVisit ?? stats?.new24h} k="new24h" sub={since ? timeAgo(since) : undefined} />
              <Link href="/saved" className="press flex min-w-0 flex-col items-start rounded-xl bg-[var(--hero-tile)] px-3.5 py-2.5 transition-colors hover:bg-white/20">
                <span className={`fig text-[28px] leading-tight ${stats?.savedSoon ? 'text-[#ffb4a8]' : 'text-[var(--hero-fig)]'}`}>{stats?.savedSoon ?? '—'}</span>
                <span className="text-[12.5px] font-semibold opacity-90">محفوظاتك تغلق قريباً</span>
                <span className="text-[11px] opacity-70">خلال 3 أيام</span>
              </Link>
            </div>
          </div>
        </section>
      )}

      {msg && <div className="card border-brand-500 p-3 text-sm">{msg} <button className="muted mr-2" onClick={() => setMsg(null)}>✕</button></div>}

      {!savedOnly && <QuickChips chips={AUCTION_CHIPS} on={chips} onChange={(n) => { setChips(n); setPage(1); }} />}
      <div className="card space-y-3 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <input className="input max-w-sm flex-1" placeholder="بحث بالاسم أو الجهة أو الموقع..." value={filters.q} onChange={(e) => setF('q', e.target.value)} />
          {focus === 'all' && (
            <select className="input w-auto" value={filters.category} onChange={(e) => setF('category', e.target.value)}>
              <option value="">كل الأنواع</option>
              {Object.entries(CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          )}
          <select className="input w-auto" value={filters.status} onChange={(e) => setF('status', e.target.value)}>
            <option value="">النشطة (جاري + قادم)</option><option value="live">جاري</option><option value="upcoming">قادم</option><option value="ended">منتهي</option><option value="all">كل الحالات</option>
          </select>
          <select className="input w-auto" value={sort} onChange={(e) => chooseSort(e.target.value)}>
            {SORTS.map((s) => <option key={s.v} value={s.v}>ترتيب: {s.label}</option>)}
          </select>
          <button className="btn" onClick={() => setShowFilters((v) => !v)}>فلاتر متقدمة {activeFilterCount > 0 && <span className="num chip bg-[var(--accent)] text-[var(--accent-ink)]">{activeFilterCount}</span>}</button>
          {activeFilterCount > 0 && <button className="btn" onClick={() => { setFilters(EMPTY_FILTERS); setPage(1); }}>مسح</button>}
        </div>
        {showFilters && (
          <div className="grid grid-cols-1 gap-3 border-t border-[var(--border)] pt-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs"><span className="muted">الاستخدام</span>
              <select className="input mt-1" value={filters.usage} onChange={(e) => setF('usage', e.target.value)}>
                <option value="">كل الاستخدامات</option>{Object.entries(USAGE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select></label>
            <label className="text-xs"><span className="muted">نوع العقار</span>
              <select className="input mt-1" value={filters.propertyType} onChange={(e) => setF('propertyType', e.target.value)}>
                <option value="">كل الأنواع</option>{Object.entries(PROPERTY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select></label>
            <label className="text-xs sm:col-span-2"><span className="muted">مساحة قطعة الأرض (م²)</span>
              <div className="mt-1 flex gap-1"><input inputMode="numeric" className="input" placeholder="من" value={filters.minArea} onChange={(e) => setF('minArea', e.target.value.replace(/\D/g, ''))} /><input inputMode="numeric" className="input" placeholder="إلى" value={filters.maxArea} onChange={(e) => setF('maxArea', e.target.value.replace(/\D/g, ''))} /></div></label>
            <label className="text-xs"><span className="muted">المنصة</span>
              <select className="input mt-1" value={filters.source} onChange={(e) => setF('source', e.target.value)}>
                <option value="">كل المنصات</option>{facets?.sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select></label>
            <label className="text-xs"><span className="muted">المدينة</span>
              <input className="input mt-1" list="cities" value={filters.city} onChange={(e) => setF('city', e.target.value)} placeholder="مثال: الرياض" />
              <datalist id="cities">{facets?.cities.map((c) => <option key={c} value={c} />)}</datalist></label>
            <label className="text-xs"><span className="muted">الحي</span>
              <input className="input mt-1" list="districts" value={filters.district} onChange={(e) => setF('district', e.target.value)} placeholder="مثال: الملقا" />
              <datalist id="districts">{facets?.districts.map((c) => <option key={c} value={c} />)}</datalist></label>
            <label className="text-xs"><span className="muted">الجهة المنظمة</span>
              <input className="input mt-1" list="orgs" value={filters.organizer} onChange={(e) => setF('organizer', e.target.value)} />
              <datalist id="orgs">{facets?.organizers.map((c) => <option key={c} value={c} />)}</datalist></label>
            <label className="text-xs"><span className="muted">البداية من / إلى</span>
              <div className="mt-1 flex gap-1"><input type="date" className="input" value={filters.startFrom} onChange={(e) => setF('startFrom', e.target.value)} /><input type="date" className="input" value={filters.startTo} onChange={(e) => setF('startTo', e.target.value)} /></div></label>
            <label className="text-xs"><span className="muted">النهاية من / إلى</span>
              <div className="mt-1 flex gap-1"><input type="date" className="input" value={filters.endFrom} onChange={(e) => setF('endFrom', e.target.value)} /><input type="date" className="input" value={filters.endTo} onChange={(e) => setF('endTo', e.target.value)} /></div></label>
            <label className="text-xs"><span className="muted">نطاق السعر (ر.س) — للمزادات التي يتوفر سعرها</span>
              <div className="mt-1 flex gap-1"><input inputMode="numeric" className="input" placeholder="من" value={filters.minPrice} onChange={(e) => setF('minPrice', e.target.value.replace(/\D/g, ''))} /><input inputMode="numeric" className="input" placeholder="إلى" value={filters.maxPrice} onChange={(e) => setF('maxPrice', e.target.value.replace(/\D/g, ''))} /></div></label>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between text-sm">
        <span className="muted">{data ? <><span className="num font-semibold">{data.total}</span> مزاد{quick && ` · ${{ endingToday: 'تنتهي اليوم', new24h: 'جديدة خلال 24 ساعة', live: 'الجارية', upcoming: 'القادمة' }[quick]}`}{filters.category && ` · ${catLabel(filters.category)}`}</> : '...'}</span>
        {loading && data && <span className="muted text-xs">يتم التحديث…</span>}
      </div>

      {data && data.items.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="font-semibold">لا توجد مزادات مطابقة</p>
          <p className="muted text-sm">{stats?.total === 0 && !savedOnly ? 'لم يتم جلب بيانات بعد — اضغط "تحديث الآن" أو شغّل الـ worker.' : 'جرّب توسيع النطاق الجغرافي أو تغيير الفلاتر.'}</p>
        </div>
      ) : (
        !data ? <GridSkeleton n={8} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" /> :
        <div key={`${geo}|${focus}|${page}|${quick}`} className="rise-list grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {data?.items.map((a) => <AuctionCard key={a.id} a={a} sourceNames={sourceNames} onToggleSave={toggleSave} />)}
        </div>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button className="btn" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>السابق</button>
          <span className="num muted text-sm">{page} / {pages}</span>
          <button className="btn" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>التالي</button>
        </div>
      )}
    </div>
  );
}
