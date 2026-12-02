/** Server side of the city menus: which raw spellings belong to a chosen place, as Prisma filters. */
import { Prisma } from '@prisma/client';
import { prisma } from './db';
import { canonicalPlace, canonicalRegion, parsePlace, type Place } from './places';

let cache: { at: number; cities: string[]; regions: string[] } | null = null;

/** Every raw city / region string stored (a few hundred), cached for 5 minutes. */
async function rawValues() {
  if (cache && Date.now() - cache.at < 300_000) return cache;
  const [ac, ar, sc, sr] = await Promise.all([
    prisma.$queryRaw<{ v: string }[]>`SELECT DISTINCT unnest(cities) AS v FROM "Auction"`,
    prisma.$queryRaw<{ v: string }[]>`SELECT DISTINCT region AS v FROM "Auction" WHERE region IS NOT NULL`,
    prisma.$queryRaw<{ v: string }[]>`SELECT DISTINCT city AS v FROM "Asset" WHERE city IS NOT NULL`,
    prisma.$queryRaw<{ v: string }[]>`SELECT DISTINCT region AS v FROM "Asset" WHERE region IS NOT NULL`,
  ]);
  cache = { at: Date.now(), cities: [...new Set([...ac, ...sc].map((r) => r.v).filter(Boolean))], regions: [...new Set([...ar, ...sr].map((r) => r.v).filter(Boolean))] };
  return cache;
}

/** Raw spellings of the chosen place: city strings, and (for a region) region strings. */
async function variants(p: Place) {
  const raw = await rawValues();
  const cities = raw.cities.filter((c) => {
    const k = canonicalPlace(c);
    return k && (p.kind === 'city' ? k.city === p.name : k.region === p.name);
  });
  const regions = p.kind === 'region' ? raw.regions.filter((r) => canonicalRegion(r) === p.name) : [];
  // keep the filter non-empty so an unknown place matches nothing instead of everything
  return { cities: cities.length ? cities : ['\u0000'], regions };
}

export async function auctionPlaceWhere(v?: string | null): Promise<Prisma.AuctionWhereInput | null> {
  const p = parsePlace(v);
  if (!p) return null;
  const { cities, regions } = await variants(p);
  return { OR: [{ cities: { hasSome: cities } }, { city: { in: cities } }, ...(regions.length ? [{ region: { in: regions } }] : [])] };
}

export async function assetPlaceWhere(v?: string | null): Promise<Prisma.AssetWhereInput | null> {
  const p = parsePlace(v);
  if (!p) return null;
  const { cities, regions } = await variants(p);
  return {
    OR: [
      { city: { in: cities } },
      ...(regions.length ? [{ city: null, region: { in: regions } }] : []),
      { city: null, listing: { auction: { cities: { hasSome: cities } } } },
      ...(p.kind === 'city' && p.name === 'الرياض' ? [{ geoScope: 'riyadh_city' }] : []),
    ],
  };
}
