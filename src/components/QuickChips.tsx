'use client';

/** One-tap filters. Chips in the same group replace each other (e.g. one price band at a time). */
export interface Chip { id: string; label: string; group?: string; params: Record<string, string> }

export const ASSET_CHIPS: Chip[] = [
  { id: 'res', label: 'أراضٍ سكنية', group: 'kind', params: { propertyType: 'land', usage: 'residential' } },
  { id: 'com', label: 'أراضٍ تجارية', group: 'kind', params: { propertyType: 'land', usage: 'commercial' } },
  { id: 'p1', label: 'أقل من مليون', group: 'price', params: { maxPrice: '1000000' } },
  { id: 'p2', label: '1 – 3 مليون', group: 'price', params: { minPrice: '1000000', maxPrice: '3000000' } },
  { id: 'p3', label: 'أكثر من 3 مليون', group: 'price', params: { minPrice: '3000000' } },
  { id: 'week', label: 'تغلق هذا الأسبوع', params: { endDays: '7' } },
  { id: 'below', label: 'أقل من سعر الحي', params: { below: '1' } },
  { id: 'corner', label: 'زاوية', params: { corner: '1' } },
];

/** Auctions page: what the auction filters support (land kind, price, closing week). */
export const AUCTION_CHIPS: Chip[] = [
  { id: 'res', label: 'أراضٍ سكنية', group: 'kind', params: { usage: 'residential' } },
  { id: 'com', label: 'أراضٍ تجارية', group: 'kind', params: { usage: 'commercial' } },
  { id: 'p1', label: 'أقل من مليون', group: 'price', params: { maxPrice: '1000000' } },
  { id: 'p2', label: '1 – 3 مليون', group: 'price', params: { minPrice: '1000000', maxPrice: '3000000' } },
  { id: 'p3', label: 'أكثر من 3 مليون', group: 'price', params: { minPrice: '3000000' } },
  { id: 'week', label: 'تغلق هذا الأسبوع', params: { endTo: '__week__' } },
];

export function toggleChip(chips: Chip[], on: string[], id: string): string[] {
  if (on.includes(id)) return on.filter((x) => x !== id);
  const g = chips.find((c) => c.id === id)?.group;
  return [...on.filter((x) => !g || chips.find((c) => c.id === x)?.group !== g), id];
}

/** Merged query params of the chosen chips. */
export function chipParams(chips: Chip[], on: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const c of chips) if (on.includes(c.id)) Object.assign(out, c.params);
  if (out.endTo === '__week__') out.endTo = new Date(Date.now() + 7 * 86_400_000).toISOString();
  return out;
}

export function QuickChips({ chips, on, onChange }: { chips: Chip[]; on: string[]; onChange: (next: string[]) => void }) {
  return (
    <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="تصفية سريعة">
      {chips.map((c) => {
        const active = on.includes(c.id);
        return (
          <button key={c.id} onClick={() => onChange(toggleChip(chips, on, c.id))} aria-pressed={active}
            className={`press flex-none whitespace-nowrap rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${active ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]' : 'border-[var(--border)] bg-[var(--card)] hover:border-[var(--border-strong)]'}`}>
            {active && <span aria-hidden="true">✓ </span>}{c.label}
          </button>
        );
      })}
      {on.length > 0 && <button onClick={() => onChange([])} className="link flex-none whitespace-nowrap px-2 text-[13px]">مسح</button>}
    </div>
  );
}
