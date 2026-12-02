/**
 * السعودية للمزادات — https://www.auctions.com.sa  (Odoo backend)
 *   GET /en_US/api/parent/category                       → categories
 *   GET /en_US/api/get_auction_filter?state_key=&page=&categ_ids=  → published (current + coming) auctions
 * Dates are naive UTC ("YYYY-MM-DD HH:MM:SS"; server clock /api/get/datetime is +00:00).
 */
import { getJson } from '@/lib/http';
import { mapCategory, mapPropertyType, mapUsage, parseArea, parseMoney, cleanText, uniq, PROPERTY_LABELS, type Category, type PropertyType, type Status } from '@/lib/normalize';
import { canonicalPlace } from '@/lib/places';
import { parseUtcNaive } from '@/lib/time';
import { districtsInText } from '@/lib/geo';
import type { Connector, RawAsset, RawAuction } from './types';

const BASE = 'https://www.auctions.com.sa';
const STATE: Record<string, Status> = { current: 'live', new: 'upcoming', coming: 'upcoming', ended: 'ended', end: 'ended', finished: 'ended' };

export function parseSaudiaItem(x: any, categoryHint?: Category): RawAuction {
  const districts = uniq<string>(String(x.neighborhood ?? '').split(/[,،]/).map((s: string) => cleanText(s)?.replace(/^حي\s+/, '') ?? null));
  const img = x.images?.[0]?.img_url as string | undefined;
  return {
    externalId: String(x.id),
    url: `${BASE}/auction_live/${x.id}`,
    title: cleanText(x.title) ?? `مزاد ${x.id}`,
    category: categoryHint ?? mapCategory(x.title),
    status: STATE[x.auction_state?.type] ?? null,
    startAt: parseUtcNaive(x.start_at),
    endAt: parseUtcNaive(x.end_at),
    region: cleanText(x.region),
    regions: uniq<string>([cleanText(x.region)]),
    city: cleanText(x.city),
    cities: uniq<string>([cleanText(x.city)]),
    districts,
    district: districts[0] ?? null,
    assetCount: typeof x.total_products === 'number' ? x.total_products : null,
    images: img ? [img.startsWith('http') ? img : BASE + img] : [],
    organizer: cleanText(x.executor?.name),
    raw: { id: x.id, auction_type: x.auction_type, state: x.auction_state?.type, charger: x.charger?.name, special: x.special_auction },
  };
}

/** One product (= asset) from /api/auction/products/{id}, with coordinates from /api/auction/products/map/{id}. */
export function parseSaudiaProduct(p: any, auctionUrl: string, loc?: { lat: number; lng: number }): RawAsset {
  const name = cleanText(p.name);
  return {
    externalId: String(p.id),
    title: name,
    url: auctionUrl,
    region: cleanText(p.region),
    district: districtsInText(name)[0] ?? null,
    latitude: loc?.lat ?? null,
    longitude: loc?.lng ?? null,
    startPrice: parseMoney(p.opening_price),
    currentPrice: parseMoney(p.max_bid),
    deposit: parseMoney(p.advance),
    areaSqm: parseArea(p.area),
    propertyType: mapPropertyType(name),
    usage: mapUsage(name),
    images: p.image ? [String(p.image).startsWith('http') ? p.image : BASE + p.image] : [],
    status: p.solded ? 'sold' : p.state ?? null,
  };
}

/** Some auctions have no title on the platform ("مزاد 33823"): name them from their single plot. */
export function untitledName(a: RawAuction) {
  if (a.title !== `مزاد ${a.externalId}` || !a.assets?.length) return;
  const x = a.assets[0];
  const kind = x.propertyType === 'land' ? 'أرض' : x.propertyType && x.propertyType !== 'other' ? PROPERTY_LABELS[x.propertyType as PropertyType] ?? 'عقار' : 'عقار';
  const area = x.areaSqm ? `${Math.round(x.areaSqm).toLocaleString('en-US')} م²` : null;
  const city = canonicalPlace(a.city, a.region)?.city ?? a.city;
  a.title = [[a.assets.length > 1 ? `${a.assets.length} عقارات` : kind, a.assets.length > 1 ? null : area].filter(Boolean).join(' '), city].filter(Boolean).join(' — ');
}

async function attachProducts(auctions: RawAuction[], log: any) {
  for (const a of auctions.filter((x) => x.category === 'real_estate' && x.status !== 'ended')) {
    try {
      const [prods, map]: any[] = await Promise.all([
        getJson(`${BASE}/en_US/api/auction/products/${a.externalId}`),
        getJson(`${BASE}/en_US/api/auction/products/map/${a.externalId}`).catch(() => ({ data: [] })),
      ]);
      const locs = new Map<string, { lat: number; lng: number }>((map.data ?? []).filter((m: any) => m.location?.center).map((m: any) => [String(m.prod_id), m.location.center]));
      a.assets = (prods.data?.product_list ?? []).map((p: any) => parseSaudiaProduct(p, a.url, locs.get(String(p.id))));
      untitledName(a);
    } catch (e: any) {
      log.warn({ auction: a.externalId, err: e.message }, 'saudia products failed — auction kept without assets');
    }
  }
}

function codeToCategory(c: any): Category {
  if (c.code === 'real_estate') return 'real_estate';
  return mapCategory(c.name, c.code);
}

export const saudiaAuctions: Connector = {
  id: 'saudia-auctions',
  name: 'السعودية للمزادات',
  baseUrl: BASE,
  method: 'api',
  modes: ['discovery', 'manual'],
  async fetchAuctions({ log }) {
    const cats: any = await getJson(`${BASE}/en_US/api/parent/category`);
    const byId = new Map<string, RawAuction>();
    const targets: { ids: string; cat?: Category }[] = (cats.data ?? []).map((c: any) => ({ ids: String(c.id), cat: codeToCategory(c) }));
    targets.push({ ids: '' }); // catch-all for auctions without a parent category
    for (const t of targets) {
      for (let page = 1; page <= 20; page++) {
        const qs = new URLSearchParams({ state_key: '', page: String(page), categ_ids: t.ids, pathname: '/' });
        const d: any = await getJson(`${BASE}/en_US/api/get_auction_filter?${qs}`);
        for (const x of d.data ?? []) if (!byId.has(String(x.id))) byId.set(String(x.id), parseSaudiaItem(x, t.cat));
        log.debug({ categ: t.ids, page, n: d.data?.length, pages: d.nb_page }, 'saudia page');
        if (!d.nb_page || page >= d.nb_page) break;
      }
    }
    const out = [...byId.values()];
    await attachProducts(out, log);
    return out;
  },
};
