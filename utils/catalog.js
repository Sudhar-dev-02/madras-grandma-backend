const countryCodes =
  'AF AX AL DZ AS AD AO AI AQ AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BQ BA BW BV BR IO BN BG BF BI CV KH CM CA KY CF TD CL CN CX CC CO KM CG CD CK CR CI HR CU CW CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FK FO FJ FI FR GF PF TF GA GM GE DE GH GI GR GL GD GP GU GT GG GN GW GY HT HM VA HN HK HU IS IN ID IR IQ IE IM IL IT JM JP JE JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX FM MD MC MN ME MS MA MZ MM NA NR NP NL NC NZ NI NE NG NU NF MK MP NO OM PK PW PS PA PG PY PE PH PN PL PT PR QA RE RO RU RW BL SH KN LC MF PM VC WS SM ST SA SN RS SC SL SG SX SK SI SB SO ZA GS SS ES LK SD SR SJ SE CH SY TW TJ TZ TH TL TG TK TO TT TN TR TM TC TV UG UA AE GB US UM UY UZ VU VE VN VG VI WF EH YE ZM ZW'.split(
    ' ',
  );

const names = new Intl.DisplayNames(['en'], { type: 'region' });
const countries = countryCodes
  .map((code) => ({ code, name: names.of(code) || code }))
  .sort((a, b) => a.name.localeCompare(b.name));

const defaultSettings = {
  announcement: 'A little Madras. A lot of love. Shipped to your corner of the world.',
  headline: 'Good mornings begin with good coffee.',
  subheading:
    'Find your everyday ritual in a cup. Explore our collection of comforting coffee blends, made for moments worth slowing down for.',
  contact: '',
  email: '',
  address: '',
  payments: { online: true, cod: true, whatsapp: true },
  zones: [
    {
      id: 'india',
      name: 'India',
      countries: ['IN'],
      enabled: true,
      base: 60,
      perKg: 20,
      freeAbove: 799,
      days: '3–7 business days',
      online: true,
      cod: true,
      whatsapp: true,
    },
    {
      id: 'world',
      name: 'Rest of the world',
      countries: [],
      enabled: true,
      base: 900,
      perKg: 450,
      freeAbove: 0,
      days: '10–20 business days',
      online: true,
      cod: false,
      whatsapp: true,
    },
  ],
  offer: {
    enabled: true,
    title: 'Your first cup comes with a little love.',
    description: 'Enjoy 10% off your coffee order above ₹499. A warm welcome from Madras Grandma.',
    code: 'HELLOCOFFEE',
    percent: 10,
    min: 499,
    start: '',
    end: '',
    delay: 5,
    image: '',
    buttonText: 'Find my coffee',
  },
};

const items = [
  [
    'madras-classic',
    'Madras Classic',
    'The everyday favourite',
    'Filter Coffee',
    'Comforting, full-bodied and wonderfully familiar. A sample blend for your morning filter coffee ritual.',
    'Balanced',
    '80:20 coffee & chicory',
    'Chocolate · Caramel',
    '#f1e4cf',
    245,
    280,
  ],
  [
    'grandmas-strong',
    'Grandma’s Strong',
    'For a bold beginning',
    'Filter Coffee',
    'A bolder sample coffee blend, for those who enjoy a strong, lingering cup with milk.',
    'Bold',
    '70:30 coffee & chicory',
    'Dark cocoa · Roasted nuts',
    '#ead9ce',
    230,
    260,
  ],
  [
    'pure-arabica',
    'Pure Arabica',
    'Slow mornings, softer notes',
    'Pure Coffee',
    'An aromatic pure coffee concept with a rounded character. Explore it with your favourite brewing method.',
    'Smooth',
    '100% coffee',
    'Cocoa · Soft fruit',
    '#e6e8d8',
    350,
    395,
  ],
  [
    'heritage-blend',
    'Heritage Blend',
    'A little taste of home',
    'Filter Coffee',
    'A comforting sample blend inspired by the familiar warmth of a South Indian coffee ritual.',
    'Rich',
    '85:15 coffee & chicory',
    'Toffee · Toasted almond',
    '#e4ddd5',
    275,
    310,
  ],
  [
    'bold-robusta',
    'Bold Robusta',
    'A beautifully bold cup',
    'Pure Coffee',
    'A sample full-bodied pure coffee for those who prefer an intense cup and a lingering finish.',
    'Intense',
    '100% coffee',
    'Dark chocolate · Earthy',
    '#ded7ca',
    285,
    320,
  ],
  [
    'morning-light',
    'Morning Light',
    'An easy start to your day',
    'Filter Coffee',
    'A mellow sample filter coffee blend with a gentle finish, designed for everyday cups.',
    'Mellow',
    '90:10 coffee & chicory',
    'Caramel · Biscuit',
    '#f0dfc4',
    265,
    295,
  ],
  [
    'weekend-special',
    'Weekend Special',
    'Make a little more time',
    'Special Blends',
    'A sample weekend blend for unhurried breakfasts and a second conversation over coffee.',
    'Balanced',
    '100% coffee',
    'Cocoa · Hazelnut',
    '#dfded2',
    325,
    365,
  ],
  [
    'house-reserve',
    'House Reserve',
    'Your new coffee ritual',
    'Special Blends',
    'A special sample coffee concept with a layered character, for moments when you want something different.',
    'Rich',
    '100% coffee',
    'Chocolate · Brown sugar',
    '#eddfd8',
    395,
    440,
  ],
];

const sampleProducts = items.map((a, i) => ({
  id: String(a[0]),
  title: String(a[1]),
  subtitle: String(a[2]),
  category: String(a[3]),
  description: String(a[4]),
  strength: String(a[5]),
  ratio: String(a[6]),
  notes: String(a[7]),
  color: String(a[8]),
  grind: 'South Indian filter grind',
  ingredients: 'Sample specification — confirm with brand',
  shelfLife: 'To be confirmed by brand',
  storage: 'Store airtight in a cool, dry place.',
  image: '',
  active: true,
  featured: i < 4,
  variants: [
    { size: 250, price: Number(a[9]), mrp: Number(a[10]), stock: 40 },
    { size: 500, price: Number(a[9]) * 1.9, mrp: Number(a[10]) * 2, stock: 25 },
    { size: 1000, price: Number(a[9]) * 3.7, mrp: Number(a[10]) * 4, stock: 15 },
  ],
}));

const money = (n) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(n);

function activeOffer(s) {
  const o = s.offer;
  if (!o) return false;
  const now = new Date().toISOString().slice(0, 10);
  return o.enabled && (!o.start || o.start <= now) && (!o.end || o.end >= now);
}

function getZone(s, country) {
  if (!s || !s.zones) return undefined;
  const specific = s.zones.find((z) => z.countries && z.countries.includes(country));
  return specific
    ? specific.enabled
      ? specific
      : undefined
    : s.zones.find((z) => z.enabled && (!z.countries || z.countries.length === 0));
}

function shippingCost(z, subtotal, grams) {
  return z.freeAbove > 0 && subtotal >= z.freeAbove
    ? 0
    : Math.round((z.base + (z.perKg * grams) / 1000) * 100) / 100;
}

module.exports = {
  countryCodes,
  countries,
  defaultSettings,
  sampleProducts,
  money,
  activeOffer,
  getZone,
  shippingCost,
};

