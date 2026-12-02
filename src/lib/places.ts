/**
 * Saudi cities → one canonical Arabic name + its region, so "جدة / جده / Jeddah" is one place.
 * Used by the city menus (counts) and the `place` filter (city:<name> | region:<name>).
 */
import { placeKey } from './geo';

export const RIYADH_REGION = 'منطقة الرياض';

/** region → cities; each city is "canonical|alias|alias…" */
const TABLE: Record<string, string[]> = {
  [RIYADH_REGION]: [
    'الرياض|Riyadh|Ar Riyadh', 'الخرج|Al Kharj|Kharj', 'الدرعية|Diriyah|Ad Diriyah|Dir\'iyah', 'المزاحمية|المزاحميه|Al Muzahimiyah|Muzahmiyah|Muzahimiyah',
    'الدوادمي|Dawadmi|Ad Dawadmi', 'المجمعة|المجمعه|Majmaah|Al Majmaah', 'القويعية|القويعيه|Quwaiyah|Al Quwaiiyah', 'وادي الدواسر|Wadi ad-Dawasir|Wadi Al Dawasir',
    'الأفلاج|الافلاج|Aflaj|Al Aflaj|ليلى|Layla', 'الزلفي|Zulfi|Az Zulfi', 'شقراء|Shaqra', 'حوطة بني تميم|Hotat Bani Tamim', 'عفيف|Afif', 'السليل|Sulayyil|As Sulayyil',
    'ضرماء|ضرما|Dhurma', 'رماح|Rumah', 'ثادق|Thadiq', 'حريملاء|حريملا|Huraymila', 'الحريق|Al Hariq', 'الغاط|Al Ghat', 'مرات|Marat', 'الدلم|Ad Dilam|Dilam',
    'الرين|Ar Rayn', 'العيينة|العيينه|Uyaynah', 'ساجر|Sajir', 'تمير|Tumair', 'جلاجل', 'حوطة سدير', 'روضة سدير', 'الأرطاوية|الارطاويه|Artawiyah', 'البجادية', 'نفي', 'الحائر', 'الجبيلة',
  ],
  'منطقة مكة المكرمة': ['جدة|جده|Jeddah|Jiddah', 'مكة المكرمة|مكة|مكه|Makkah|Mecca', 'الطائف|Taif|At Taif', 'رابغ|Rabigh', 'القنفذة|القنفذه|Qunfudhah', 'الليث|Al Lith', 'الجموم|Al Jumum', 'الكامل', 'خليص|Khulais', 'تربة|Turabah', 'رنية|Ranyah', 'الخرمة|Khurmah'],
  'المنطقة الشرقية': ['الدمام|Dammam|Ad Dammam', 'الخبر|Khobar|Al Khobar', 'الظهران|Dhahran', 'الأحساء|الاحساء|الهفوف|Al Ahsa|Hofuf|Al Hofuf', 'القطيف|Qatif|Al Qatif', 'المبرز|Mubarraz|Al Mubarraz', 'الجفر|Al Jafr', 'الجبيل|Jubail|Al Jubail', 'حفر الباطن|Hafar Al Batin', 'الخفجي|Khafji', 'رأس تنورة|راس تنوره|Ras Tanura', 'بقيق|Abqaiq', 'النعيرية|Nairyah', 'سيهات|Saihat', 'صفوى', 'القريه'],
  'منطقة المدينة المنورة': ['المدينة المنورة|المدينه المنوره|Madinah|Medina|Al Madinah', 'ينبع|Yanbu', 'العلا|AlUla|Al Ula', 'بدر|Badr', 'خيبر|Khaybar', 'الحناكية|Hanakiyah', 'المهد'],
  'منطقة القصيم': ['بريدة|بريده|Buraydah|Buraidah', 'عنيزة|عنيزه|Unaizah|Unayzah', 'الرس|Ar Rass|Al Rass', 'البكيرية|Bukayriyah', 'المذنب', 'البدائع', 'رياض الخبراء', 'الأسياح', 'عيون الجواء'],
  'منطقة عسير': ['أبها|ابها|Abha', 'خميس مشيط|Khamis Mushait', 'بيشة|بيشه|Bisha', 'محايل عسير|محايل|Muhayil', 'النماص', 'رجال ألمع', 'أحد رفيدة', 'سراة عبيدة', 'ظهران الجنوب', 'بلقرن', 'تثليث'],
  'منطقة تبوك': ['تبوك|Tabuk', 'أملج|املج|Umluj', 'الوجه|Al Wajh', 'ضباء|Duba', 'تيماء|Tayma', 'حقل|Haql'],
  'منطقة حائل': ['حائل|Hail|Ha\'il', 'بقعاء', 'الغزالة', 'الشنان'],
  'منطقة الحدود الشمالية': ['عرعر|Arar', 'رفحاء|Rafha', 'طريف|Turaif'],
  'منطقة جازان': ['جازان|جيزان|Jazan|Jizan', 'صبيا|Sabya', 'أبو عريش|ابو عريش|Abu Arish', 'صامطة|Samtah', 'بيش', 'الدرب', 'فرسان|Farasan', 'الشقيق|Ash Shuqayq'],
  'منطقة نجران': ['نجران|Najran', 'شرورة|شروره|Sharurah', 'حبونا'],
  'منطقة الباحة': ['الباحة|الباحه|Al Baha|Baha', 'بلجرشي|Baljurashi', 'المخواة', 'قلوة|قلوه|Qilwah'],
  'منطقة الجوف': ['سكاكا|Sakaka', 'القريات|Qurayyat', 'دومة الجندل|Dumat al-Jandal', 'الجوف|Al Jouf|Al Jawf'],
};

/** Region names as sources write them → canonical region. */
const REGION_ALIASES: Record<string, string[]> = {
  [RIYADH_REGION]: ['الرياض', 'منطقة الرياض', 'Riyadh', 'Riyadh Region', 'Ar Riyadh'],
  'منطقة مكة المكرمة': ['مكة المكرمة', 'منطقة مكة', 'منطقة مكة المكرمة', 'Makkah', 'Makkah Region', 'Mecca'],
  'المنطقة الشرقية': ['الشرقية', 'الشرقيه', 'المنطقة الشرقية', 'Eastern', 'Eastern Province', 'Eastern Region', 'Ash Sharqiyah'],
  'منطقة المدينة المنورة': ['المدينة المنورة', 'منطقة المدينة', 'منطقة المدينة المنورة', 'Madinah', 'Al Madinah', 'Medina'],
  'منطقة القصيم': ['القصيم', 'منطقة القصيم', 'Qassim', 'Al Qassim', 'Al-Qassim'],
  'منطقة عسير': ['عسير', 'منطقة عسير', 'Asir', 'Aseer'],
  'منطقة تبوك': ['تبوك', 'منطقة تبوك', 'Tabuk'],
  'منطقة حائل': ['حائل', 'منطقة حائل', 'Hail', 'Ha\'il'],
  'منطقة الحدود الشمالية': ['الحدود الشمالية', 'منطقة الحدود الشمالية', 'Northern Borders'],
  'منطقة جازان': ['جازان', 'جيزان', 'منطقة جازان', 'Jazan', 'Jizan'],
  'منطقة نجران': ['نجران', 'منطقة نجران', 'Najran'],
  'منطقة الباحة': ['الباحة', 'منطقة الباحة', 'Al Baha', 'Baha'],
  'منطقة الجوف': ['الجوف', 'منطقة الجوف', 'Al Jouf', 'Al Jawf'],
};

export const OTHER_REGION = 'أماكن أخرى';
export const REGION_ORDER = [RIYADH_REGION, ...Object.keys(TABLE).filter((r) => r !== RIYADH_REGION), OTHER_REGION];

const CITY = new Map<string, { city: string; region: string }>();
for (const [region, cities] of Object.entries(TABLE)) {
  for (const entry of cities) {
    const [canon, ...aliases] = entry.split('|');
    for (const n of [canon, ...aliases]) CITY.set(placeKey(n), { city: canon, region });
  }
}
const REGION = new Map<string, string>();
for (const [region, aliases] of Object.entries(REGION_ALIASES)) for (const n of aliases) REGION.set(placeKey(n), region);

/** Words that are not a place ("متعدد المدن", "غير محدد"…). */
const NOT_A_PLACE = /متعدد|غير محدد|^-+$|^—$/;

export function canonicalRegion(raw?: string | null): string | null {
  if (!raw || NOT_A_PLACE.test(raw)) return null;
  return REGION.get(placeKey(raw)) ?? null;
}

/**
 * A raw city string → { city, region }. Known cities get their canonical name and region; a region name
 * used as a city ("الشرقية") gives the region only; unknown names are kept as written under the region hint.
 */
export function canonicalPlace(raw?: string | null, regionHint?: string | null): { city: string | null; region: string } | null {
  const clean = raw?.trim();
  if (!clean || NOT_A_PLACE.test(clean)) {
    const r = canonicalRegion(regionHint);
    return r ? { city: null, region: r } : null;
  }
  const hit = CITY.get(placeKey(clean));
  if (hit) return hit;
  const asRegion = canonicalRegion(clean);
  if (asRegion) return { city: null, region: asRegion };
  return { city: clean, region: canonicalRegion(regionHint) ?? OTHER_REGION };
}

export type Place = { kind: 'city' | 'region'; name: string };
export function parsePlace(v?: string | null): Place | null {
  const m = /^(city|region):(.+)$/.exec(v ?? '');
  return m ? { kind: m[1] as Place['kind'], name: m[2] } : null;
}

/** Does a raw city/region pair belong to the chosen place? */
export function inPlace(p: Place, rawCity?: string | null, rawRegion?: string | null): boolean {
  const c = canonicalPlace(rawCity, rawRegion);
  if (!c) return false;
  return p.kind === 'city' ? c.city === p.name : c.region === p.name;
}
