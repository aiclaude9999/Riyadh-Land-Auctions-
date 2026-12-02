import { prisma } from '@/lib/db';
import { focusWhere } from '@/lib/query';
import { canonicalPlace, OTHER_REGION, REGION_ORDER, RIYADH_REGION } from '@/lib/places';
import { handle, json } from '../_util';

export const dynamic = 'force-dynamic';

type Hit = { city: string | null; region: string };
/**
 * Places with active auctions, for the city menus.
 * GET /api/places?kind=auctions|assets&focus=land|real_estate|all
 * → { riyadh: { total, towns: [{city,n}] }, kingdom: { total, regions: [{region, n, cities: [{city,n}]}] } }
 * auctions: one auction counts once per place it touches; assets: each plot counts once.
 */
export const GET = handle(async (req: Request) => {
  const sp = new URL(req.url).searchParams;
  const kind = sp.get('kind') === 'assets' ? 'assets' : 'auctions';
  const active = { status: { in: ['live', 'upcoming'] } };

  const items: Hit[][] = [];
  if (kind === 'auctions') {
    const rows = await prisma.auction.findMany({ where: { ...active, ...focusWhere(sp.get('focus') ?? undefined) }, select: { cities: true, city: true, region: true } });
    for (const r of rows) {
      const hits = [...new Set([...r.cities, r.city].filter(Boolean))].map((c) => canonicalPlace(c, r.region)).filter((h): h is Hit => !!h);
      const fallback = canonicalPlace(null, r.region);
      items.push(hits.length ? hits : fallback ? [fallback] : []);
    }
  } else {
    const rows = await prisma.asset.findMany({
      where: { listing: { auction: { ...active, category: 'real_estate' } } },
      select: { city: true, region: true, geoScope: true, listing: { select: { auction: { select: { cities: true, region: true } } } } },
    });
    for (const r of rows) {
      // the plot's own city; else Riyadh city when its pin/district says so; else its auction's city; else a region
      const own = canonicalPlace(r.city, r.region);
      const auctionCity = r.listing.auction.cities.length === 1 ? canonicalPlace(r.listing.auction.cities[0], r.listing.auction.region) : null;
      const hit = (own?.city ? own : null)
        ?? (r.geoScope === 'riyadh_city' ? { city: 'الرياض', region: RIYADH_REGION } : null)
        ?? (auctionCity?.city ? auctionCity : null)
        ?? own ?? auctionCity ?? canonicalPlace(null, r.listing.auction.region);
      items.push(hit ? [hit] : []);
    }
  }

  // count: a place once per item; a region once per item
  const city = new Map<string, number>(), region = new Map<string, number>();
  const cityRegion = new Map<string, string>();
  for (const hits of items) {
    for (const c of new Set(hits.filter((h) => h.city).map((h) => `${h.region}|${h.city}`))) {
      const [rg, ct] = c.split('|');
      city.set(ct, (city.get(ct) ?? 0) + 1);
      cityRegion.set(ct, rg);
    }
    for (const rg of new Set(hits.map((h) => h.region))) region.set(rg, (region.get(rg) ?? 0) + 1);
  }
  const citiesOf = (rg: string) => [...city].filter(([c]) => cityRegion.get(c) === rg).map(([c, n]) => ({ city: c, n })).sort((a, b) => b.n - a.n || a.city.localeCompare(b.city, 'ar'));

  const regions = REGION_ORDER.filter((rg) => region.get(rg)).map((rg) => ({ region: rg, n: region.get(rg)!, cities: citiesOf(rg) }))
    .sort((a, b) => (a.region === OTHER_REGION ? 1 : b.region === OTHER_REGION ? -1 : b.n - a.n));
  return json({
    riyadh: { total: region.get(RIYADH_REGION) ?? 0, towns: citiesOf(RIYADH_REGION).filter((c) => c.city !== 'الرياض') },
    kingdom: { total: items.length, regions },
  });
});
