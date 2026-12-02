import { CATEGORY_LABELS, PROPERTY_LABELS, STATUS_LABELS, USAGE_LABELS, type Category, type PropertyType, type Status, type Usage } from '@/lib/normalize';
export { formatRiyadh } from '@/lib/time';

export const catLabel = (c: string) => CATEGORY_LABELS[c as Category] ?? c;
export const statusLabel = (s: string) => STATUS_LABELS[s as Status] ?? s;

// status is the one place besides the accent that carries colour: live = green, upcoming = ink outline, ended = grey
export const STATUS_STYLE: Record<string, string> = {
  live: 'bg-[var(--accent)] text-[var(--accent-ink)]',
  upcoming: 'bg-[var(--card)] text-[var(--text)] ring-1 ring-inset ring-[var(--border-strong)]',
  ended: 'bg-[var(--sunk)] text-[var(--muted)] ring-1 ring-inset ring-[var(--border)]',
};

export const CAT_ICON: Record<string, string> = { real_estate: '🏠', vehicle: '🚗', equipment: '🏗️', scrap: '♻️', collectible: '💎', other: '📦' };

const money = new Intl.NumberFormat('ar-SA-u-nu-latn', { maximumFractionDigits: 0 });
export const fmtMoney = (n?: number | null) => (n == null ? null : `${money.format(n)} ر.س`);
/** Compact money for narrow figure boxes: 1,900,000 → "1.9 مليون", 850,000 → "850 ألف". */
export const fmtMoneyShort = (n?: number | null) => {
  if (n == null || !isFinite(Number(n))) return null;
  const v = Number(n);
  if (v >= 1e6) return `${(v / 1e6).toFixed(v >= 1e8 ? 0 : v >= 1e7 ? 1 : 2).replace(/\.?0+$/, '')} مليون`;
  if (v >= 1e3) return `${Math.round(v / 1e3).toLocaleString('en-US')} ألف`;
  return money.format(v);
};

export function timeAgo(d?: string | null): string {
  if (!d) return 'لم يتم بعد';
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'الآن';
  if (s < 3600) return `قبل ${Math.round(s / 60)} د`;
  if (s < 86400) return `قبل ${Math.round(s / 3600)} س`;
  return `قبل ${Math.round(s / 86400)} يوم`;
}

export const SOURCE_STATUS: Record<string, { label: string; cls: string }> = {
  ok: { label: 'يعمل', cls: 'bg-emerald-500' },
  running: { label: 'جاري التحديث', cls: 'bg-sky-500 animate-pulse' },
  error: { label: 'خطأ', cls: 'bg-red-500' },
  blocked: { label: 'محجوب', cls: 'bg-amber-500' },
  idle: { label: 'لم يبدأ', cls: 'bg-zinc-400' },
};

export const usageLabel = (u: string) => USAGE_LABELS[u as Usage] ?? u;
export const propertyLabel = (t?: string | null) => (t ? PROPERTY_LABELS[t as PropertyType] ?? t : '—');
const area = new Intl.NumberFormat('ar-SA-u-nu-latn', { maximumFractionDigits: 0 });
export const fmtArea = (n?: number | null) => (n == null ? null : `${area.format(n)} م²`);
