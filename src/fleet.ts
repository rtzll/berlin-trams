export type Family = 'flex' | 'urban' | 'gt' | 'gamma' | 'mgt' | 'artic' | 'tatra' | 'gotha'
export type Group = 'BVG' | 'Regional' | 'Archive'

export type Rating = [
  before: number,
  critique: string,
  after: number,
  changes: string,
  remaining: string,
]

export interface Car {
  id: string
  code: string
  name: string
  maker: string
  family: Family
  year: string
  number: string
  variant?: string
  length: number
  width: number
  gauge: number
  sections: number
  doors: number
  oneWay?: boolean
  original?: boolean
  amber?: boolean
  group: Group
  sign: string
  story: string
  note?: string
  ref: string
  lines: string[]
}

// Numbers and signs describe the model. Line examples apply to its class.
const register = 'https://www.tram-info.de/wagenp/'
const flex = {
  name: 'Flexity Berlin',
  maker: 'Bombardier',
  family: 'flex' as const,
  year: '2008',
  width: 2.4,
  ref: 'https://ifs-design.de/en/references/tram-flexity-berlin-bombardier/',
}
const gt = {
  name: 'GT6N',
  family: 'gt' as const,
  maker: 'AEG / Adtranz',
  width: 2.3,
  length: 26.8,
  sections: 3,
  doors: 4,
  ref: 'https://www.strassenbahn-online.de/Betriebshof/LF100/GT6N_Berlin/index.html',
}
type Entry = Omit<Car, 'group' | 'gauge' | 'ref'> & Partial<Pick<Car, 'group' | 'gauge' | 'ref'>>

const entries: Entry[] = [
  {
    ...flex,
    id: 'f8z',
    code: 'F8Z',
    number: '9102',
    sections: 7,
    doors: 5,
    length: 40,
    sign: 'M10  Warschauer Str.',
    amber: true,
    story:
      'The long, two-cab Flexity has a pair of facing doors just off centre in its middle section. Its 40 m body reaches 40.55 m at the bumper tips.',
    note: 'The most complete drawing in the collection is Bombardier’s 2008 general arrangement. Details such as the roof equipment and the display combine references from different production years.',
    lines: ['M4', 'M5', 'M8', 'M10', 'M13'],
  },
  {
    ...flex,
    id: 'f6z',
    code: 'F6Z',
    number: '4021',
    sections: 5,
    doors: 4,
    length: 30.8,
    sign: 'M8  Ahrensfelde',
    amber: true,
    story:
      'Five sections, three bogies and two driving cabs. The short Flexity is 9.2 m shorter than its seven-section sibling and keeps four double doors on each side.',
    note: 'The section spacing follows the 10.6 m bogie pitch and the longer car’s drawing. The bumper projection is estimated.',
    lines: ['M6', 'M8', '12'],
  },
  {
    ...flex,
    id: 'f8e',
    code: 'F8E',
    number: '8001',
    sections: 7,
    doors: 5,
    length: 40,
    oneWay: true,
    sign: '16  Ahrensfelde',
    amber: true,
    story:
      'Look along the window-only left side. This one-way Flexity uses a loop to turn around and has passenger seats behind the curved rear glass.',
    lines: ['M6', 'M8', '16'],
  },
  {
    id: 'ubl',
    code: 'UBL',
    name: 'Urbanliner',
    maker: 'Alstom',
    family: 'urban',
    year: '2024',
    number: '5008',
    length: 50.89,
    width: 2.4,
    sections: 9,
    doors: 6,
    sign: 'M4  Falkenberg',
    story:
      'Berlin’s longest single tram entered M4 passenger service in July 2026. Look for its sloping windscreen, upswept silver lights and small yellow cameras instead of mirrors.',
    note: 'Alstom gives the length over buffers. The layout of the nine sections is inferred from photographs and footage of car 5002.',
    ref: 'https://www.bvg.de/de/verbindungen/urbanliner',
    lines: ['M4'],
  },
  {
    ...gt,
    id: 'gt6o',
    code: 'GT6O',
    number: '1201',
    year: '1994',
    oneWay: true,
    sign: 'M4  Zingster Str.',
    story:
      'An on-board computer and radio upgrade gave these first-generation low-floor cars their 1200 numbers. On the M4, look for two complete units coupled together.',
    lines: ['M4'],
  },
  {
    ...gt,
    id: 'gt6u',
    code: 'GT6U',
    number: '1507',
    year: '1994',
    oneWay: true,
    sign: '27  Pasedagplatz',
    amber: true,
    story:
      'A new drive system and control electronics distinguish the 1500 series. The 1200s share the same shell, so the fleet number is the best clue.',
    lines: ['M4', '27', '37', '60', '61', '67'],
  },
  {
    ...gt,
    id: 'gt98',
    code: 'GT6ZO',
    name: 'GT6N-ZR',
    variant: 'Series 98',
    maker: 'Adtranz',
    number: '2202',
    year: '1999',
    sign: '21  S Schöneweide',
    amber: true,
    story:
      'The earlier batch of two-way cars has a low roof edge and raised white covers over the cabs. Cars 2201–2215 share this profile.',
    lines: ['21', '27', '62', '63', '67', '68'],
  },
  {
    ...gt,
    id: 'gt99',
    code: 'GT6ZO',
    name: 'GT6N-ZR',
    variant: 'Series 99',
    maker: 'Bombardier',
    number: '2229',
    year: '2001',
    sign: '21  S+U Lichtenberg',
    story:
      'Cars 2216–2245 have a taller continuous white roof surround, tinted glazing and passenger air conditioning. Compare the roof view with Series 98.',
    lines: ['21', '27', '62', '63', '67', '68'],
  },
  {
    id: 'gamma',
    code: 'LF 10',
    name: 'Moderus Gamma',
    family: 'gamma',
    number: '41',
    maker: 'Modertrans',
    year: '2024',
    length: 14.91,
    width: 2.4,
    sections: 1,
    doors: 3,
    sign: '87  S Rahnsdorf',
    amber: true,
    group: 'Regional',
    story:
      'A single rigid car with a narrow door at either end and a double door in the middle. These cream trams took over the regular Woltersdorf timetable in 2025.',
    lines: ['87'],
  },
  {
    id: 'mgt',
    code: 'MGT6D',
    name: 'Duewag MGT6D',
    family: 'mgt',
    maker: 'Duewag / ABB',
    number: '61',
    year: '1994',
    length: 28.93,
    width: 2.3,
    sections: 3,
    doors: 5,
    sign: '88  Alt-Rüdersdorf',
    group: 'Regional',
    story:
      'Former Heidelberg cars entered service here in 2025. Look for the flat cab and the low middle section running on two single axles.',
    note: 'The Heidelberg body is listed at both 28.62 m and 28.93 m. This model uses the longer estimate.',
    gauge: 1,
    lines: ['88'],
  },
  {
    id: 'artic',
    code: 'Artic',
    name: 'ForCity Smart',
    maker: 'Škoda Transtech',
    family: 'artic',
    year: '2020',
    number: '53',
    length: 27.6,
    width: 2.4,
    sections: 3,
    doors: 4,
    oneWay: true,
    sign: '88  S Friedrichshagen',
    group: 'Regional',
    story:
      'A Finnish design with four bogies and a distinctive green lower body. Car 53 was bought new after two former Helsinki prototypes joined the line.',
    note: 'The published dimensions are for the Helsinki family. Car 53 returned to the roster in December 2026.',
    gauge: 1,
    lines: ['88'],
  },
  {
    id: 'ktnf',
    code: 'KTNF6',
    name: 'Tatra KTNF6',
    maker: 'ČKD / MGB',
    family: 'tatra',
    number: '27',
    year: '1998',
    length: 26.77,
    width: 2.2,
    sections: 3,
    doors: 5,
    oneWay: true,
    sign: '88  Alt-Rüdersdorf',
    group: 'Regional',
    story:
      'A Tatra with a low-floor centre inserted between two high-floor end sections. The change in window height gives it away.',
    note: 'Shown in a simplified operator livery without the advertising wrap. Only one example appeared in the active roster.',
    gauge: 1,
    lines: ['88'],
  },
  {
    id: 'kt4',
    code: 'KT4D',
    name: 'Tatra KT4Dmod',
    maker: 'ČKD Tatra',
    family: 'tatra',
    number: '6113',
    year: '1984',
    length: 18.11,
    width: 2.2,
    sections: 2,
    doors: 4,
    oneWay: true,
    sign: 'M8  Ahrensfelde',
    group: 'Archive',
    story:
      'These angular, high-floor cars often ran in pairs. Berlin’s final scheduled runs were M6 and M8 extras on 7 May 2021.',
    ref: 'https://www.strassenbahn-online.de/Betriebshof/Tatra/KT4D/index.html#Berlin',
    lines: ['M6', 'M8'],
  },
  {
    ...flex,
    id: 'f6e',
    code: 'F6E',
    number: '3001',
    sections: 5,
    doors: 4,
    length: 30.8,
    oneWay: true,
    sign: 'M5  Hackescher Markt',
    amber: true,
    group: 'Archive',
    story:
      'Berlin had one short, one-way Flexity. Car 3001 gained two sections and returned as F8E 8026 in March 2014.',
    lines: ['M5'],
  },
  {
    id: 'gotha',
    code: 'T57M',
    name: 'Gothawagen',
    maker: 'Waggonbau Gotha',
    family: 'gotha',
    number: '31',
    year: '1959',
    length: 10.9,
    width: 2.2,
    sections: 1,
    doors: 2,
    sign: '87  Schleuse',
    group: 'Archive',
    story:
      'Look for two fixed axles, one central headlight and the blue stripe. Regular use ended in March 2025. Check the operator’s historic service calendar for special runs.',
    ref: 'https://www.srs-tram.de/378.html',
    lines: ['87'],
  },
  {
    ...gt,
    id: 'gtn',
    original: true,
    code: 'GT6N',
    name: 'GT6N',
    maker: 'AEG',
    number: '1051',
    year: '1994',
    oneWay: true,
    group: 'Archive',
    sign: 'M1  Am Kupfergraben',
    amber: true,
    story:
      'The first low-floor generation. The original 1000 series split into two rebuild programmes: GT6U and GT6O. The grey apron and framed doors recall the early appearance.',
    lines: ['M1', 'M4', '1', '26'],
  },
  {
    ...gt,
    id: 'gtz98',
    original: true,
    code: 'GT6Z',
    name: 'GT6N-ZR',
    variant: 'Series 98',
    maker: 'Adtranz',
    number: '2003',
    year: '1999',
    group: 'Archive',
    sign: 'M10  Warschauer Str.',
    amber: true,
    story:
      'The first double-ended series added a cab at the other end and doors on the opposite side. Following the radio upgrade the same vehicles carried numbers 2201–2215.',
    lines: ['M6', 'M10'],
  },
  {
    ...gt,
    id: 'gtz99',
    original: true,
    code: 'GT6Z',
    name: 'GT6N-ZR',
    variant: 'Series 99',
    maker: 'Bombardier',
    number: '2032',
    year: '2001',
    group: 'Archive',
    sign: 'M4  Falkenberg',
    story:
      'Air conditioning arrived with the higher roofline. This batch of 30 cars became 2216–2245 during the computer and radio upgrade.',
    lines: ['M4', '13'],
  },
]
export const cars: Car[] = entries.map((c) => ({
  group: 'BVG',
  gauge: 1.435,
  ...c,
  ref: c.ref || register + (c.id === 'gamma' ? 'woltersdorf' : 'schoeneiche') + '.php',
}))

// Midpoints well away from conversion windows. These are service classes in
// each period; photographs, advertising and vehicle numbers span several years.
export const history: [year: number, title: string, text: string, ids: string][] = [
  [
    1997,
    'Low floors arrive',
    'The first GT6Ns share the streets with modernised high-floor Tatras.',
    'kt4 gtn gotha',
  ],
  [
    2002,
    'A cab at each end',
    'Two generations of double-ended GT6Z join the original one-way cars.',
    'gtz99 gtz98 gtn kt4 gotha',
  ],
  [
    2011,
    'Four Flexity prototypes',
    'The short, single-ended 3001 is still in its original five-section form.',
    'f6e f8e f6z f8z gtn gtz98 gtz99 kt4 gotha ktnf',
  ],
  [
    2019,
    'The GT6 rebuilds',
    'The GT6 rebuilds are complete. The short F6E has become a long F8E. The first Artic prototypes have reached line 88.',
    'gt6u gt6o gt98 gt99 kt4 f6z f8z f8e ktnf artic gotha',
  ],
  [
    2024,
    'The last full Gotha year',
    'After Berlin’s regular Tatra services ended, the two-axle Gotha still worked the Woltersdorf line.',
    'gotha gt6u gt6o gt98 gt99 f6z f8e f8z artic ktnf',
  ],
  [
    2026,
    'The nine-section tram',
    'The Urbanliner enters service on the M4. The Gamma and ex-Heidelberg MGT6D now run east of the city.',
    'ubl f8z gt6u gamma mgt gt98 f6z f8e gt6o gt99 ktnf artic',
  ],
]
function byId(id: string): Car {
  const car = cars.find((c) => c.id === id)
  if (!car) throw Error(`Unknown tram: ${id}`)
  return car
}
const order = 'f8z gt6u ubl kt4 gamma artic f6z gt98 mgt gt6o f8e gt99 ktnf gotha f6e gtn gtz98 gtz99'
  .split(' ')
  .map(byId)

export const lines = [...new Set(cars.flatMap((c) => c.lines))].sort((a, b) => {
  const metro = Number(b.startsWith('M')) - Number(a.startsWith('M'))
  return metro || a.localeCompare(b, 'en', { numeric: true })
})

export function selection(filter: string | number = 'all'): Car[] {
  filter = String(filter)
  if (filter === 'all') return order.slice()
  const era = history.find(([y]) => String(y) === filter)
  if (era) return era[3].split(' ').map(byId)
  if (filter.startsWith('line-')) {
    const line = filter.slice(5)
    return order
      .filter((c) => c.lines.includes(line))
      .sort((a, b) => Number(a.group === 'Archive') - Number(b.group === 'Archive'))
  }
  return order.filter((c) => filter === c.group || filter === `model-${c.family}`)
}
