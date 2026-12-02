import { describe, expect, it } from 'vitest';
import { canonicalPlace, canonicalRegion, inPlace, parsePlace } from '@/lib/places';
import { untitledName } from '@/connectors/saudia-auctions';

describe('places', () => {
  it('one name per city, whatever the spelling', () => {
    for (const s of ['جدة', 'جده', 'Jeddah']) expect(canonicalPlace(s)).toEqual({ city: 'جدة', region: 'منطقة مكة المكرمة' });
    expect(canonicalPlace('Dammam')).toEqual({ city: 'الدمام', region: 'المنطقة الشرقية' });
    expect(canonicalPlace('محافظة الخرج')?.city).toBe('الخرج');
    expect(canonicalPlace('المزاحميه')?.city).toBe('المزاحمية');
  });
  it('a region written as a city gives the region only', () => {
    expect(canonicalPlace('الشرقية')).toEqual({ city: null, region: 'المنطقة الشرقية' });
    expect(canonicalPlace('Al Qassim')).toEqual({ city: null, region: 'منطقة القصيم' });
  });
  it('unknown towns keep their name under the region hint', () => {
    expect(canonicalPlace('قرية س', 'منطقة عسير')).toEqual({ city: 'قرية س', region: 'منطقة عسير' });
    expect(canonicalPlace('متعدد المدن')).toBeNull();
    expect(canonicalRegion('Eastern Province')).toBe('المنطقة الشرقية');
  });
  it('place filter values', () => {
    expect(parsePlace('city:جدة')).toEqual({ kind: 'city', name: 'جدة' });
    expect(parsePlace('nonsense')).toBeNull();
    expect(inPlace({ kind: 'region', name: 'منطقة القصيم' }, 'Unaizah')).toBe(true);
    expect(inPlace({ kind: 'city', name: 'الرياض' }, 'Riyadh')).toBe(true);
  });
  it('names an untitled Saudi Auctions auction from its plot', () => {
    const a: any = { externalId: '33823', title: 'مزاد 33823', city: 'Riyadh', region: 'الرياض', assets: [{ propertyType: 'land', areaSqm: 10000 }] };
    untitledName(a);
    expect(a.title).toBe('أرض 10,000 م² — الرياض');
  });
});
