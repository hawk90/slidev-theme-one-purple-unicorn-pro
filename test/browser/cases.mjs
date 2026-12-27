// The slides the browser tests open: every component with what it usually gets
// (`usual`), and those that take data with what it may get too: nothing, one
// item, many, a long Korean label without spaces, odd numbers, missing fields.
// A case: props (an object), or [props, slot content].

const LONG = '공유메모리를사용하는병렬축소연산의동기화비용분석과최적화방법론에대한정리'
const IMAGE = '/demo-loop.jpg'
const SVG = '<svg viewBox="0 0 220 60" width="60%" fill="none" stroke="currentColor"><path d="M10 50 C 50 50, 60 10, 210 10" /></svg>'

const many = make => Array.from({ length: 20 }, (_, i) => make(i + 1))
/** A list of items under `prop`: `make(title, i)` gives one */
const lists = (prop, make, rest = {}) => ({
  usual: { ...rest, [prop]: ['Tile', 'Reduce', 'Commit'].map(make) },
  empty: { ...rest, [prop]: [] },
  one: { ...rest, [prop]: [make('Tile', 0)] },
  many: { ...rest, [prop]: many(i => make(`Step ${i}`, i)) },
  long: { ...rest, [prop]: [LONG, 'Reduce', LONG].map(make) },
})
const numbers = (prop, rest = {}) => Object.fromEntries([['usual', 72], ['zero', 0], ['negative', -40], ['huge', 9_876_543_210], ['notANumber', 'n/a']]
  .map(([name, value]) => [name, { ...rest, [prop]: value }]))

export const CASES = {
  Badge: { usual: [{ variant: 'success' }, 'Stable'], long: [{}, LONG] },
  BeforeAfter: { usual: [{ delta: '3× faster' }, '<template #before>Slow</template><template #after>Fast</template>'], empty: {} },
  Benchmark: {
    ...lists('results', (label, i) => ({ label, value: 120 / (i + 1) }), { unit: 'ms', title: 'Latency' }),
    zero: { results: [{ label: 'Old', value: 0 }, { label: 'New', value: 0 }] },
    negative: { results: [{ label: 'Old', value: -5 }, { label: 'New', value: 10 }] },
    huge: { results: [{ label: 'Old', value: 9_876_543_210 }, { label: 'New', value: 0.0001 }], unit: 'ms' },
    missing: { results: [{ label: 'Old' }, { value: 3 }] },
  },
  BlockDiagram: {
    usual: { blocks: [{ id: 'sm', label: 'SM', sub: '32 KB', x: 4, y: 10, w: 40, h: 60 }, { id: 'mem', label: 'Memory', x: 55, y: 10, w: 40, h: 60, color: 'green' }], steps: ['sm', { block: 'mem', caption: 'Shared by all' }] },
    empty: { blocks: [] },
    long: { blocks: [{ id: 'a', label: LONG, sub: LONG, x: 4, y: 10, w: 30, h: 60 }], steps: [{ block: 'a', caption: LONG }] },
    missing: { blocks: [{ id: 'a', x: 4, y: 10, w: 30, h: 60 }], steps: ['gone', 'a'] },
  },
  Browser: { usual: [{ url: 'example.com', title: 'Demo', height: '10rem' }, 'A page'], picture: { src: IMAGE, alt: 'The demo', height: '12rem' }, long: [{ url: `https://example.com/${LONG}`, height: '8rem' }, LONG] },
  Chart: {
    ...lists('data', (_, i) => 10 * (i + 1), { labels: ['Q1', 'Q2', 'Q3'], title: 'Revenue', unit: 'M' }),
    long: { data: [1, 2, 3], labels: [LONG, 'Q2', LONG], title: LONG },
    line: { type: 'line', smooth: true, data: [{ name: 'A', values: [1, 4, 2] }, { name: 'B', values: [3, 1, 5] }], labels: ['a', 'b', 'c'] },
    lineOne: { type: 'line', data: [5], labels: ['a'] },
    lineEmpty: { type: 'line', data: [] },
    zero: { data: [0, 0, 0], labels: ['a', 'b', 'c'] },
    negative: { data: [-5, 10, -20], labels: ['a', 'b', 'c'] },
    huge: { data: [9_876_543_210, 1], labels: ['a', 'b'] },
    missing: { data: [{ name: 'A', values: [1] }, { name: 'B', values: [3, 1, 5] }], labels: ['a'] },
  },
  ChevronFlow: { ...lists('steps', title => ({ title, desc: 'A note' })), many: { steps: many(i => `Step ${i}`).slice(0, 8) }, strings: { steps: ['One', 'Two'], active: 2 } },
  ClickTabs: {
    usual: [{ tabs: ['First', 'Second', 'Third'] }, '<template #tab1>One</template><template #tab2>Two</template><template #tab3>Three</template>'],
    empty: { tabs: [] },
    one: [{ tabs: ['Only'] }, '<template #tab1>One</template>'],
    many: [{ tabs: many(i => `Tab ${i}`) }, '<template #tab1>One</template>'],
    long: [{ tabs: [LONG, LONG] }, `<template #tab1>${LONG}</template><template #tab2>Two</template>`],
  },
  ComplexityTable: { usual: {}, empty: { rows: [] }, long: { title: LONG, rows: [{ n: '10', target: LONG, algo: LONG, complexity: 'O(n)' }] }, missing: { rows: [{ n: '10' }] } },
  Countdown: { usual: { minutes: 5, label: 'Break', autoStart: false }, zero: { minutes: 0 }, negative: { minutes: -3 }, huge: { minutes: 100000, autoStart: false } },
  Cycle: lists('items', title => ({ title }), { center: 'Loop', size: '16rem' }),
  DrawOn: { usual: [{ duration: '0.4s' }, SVG], empty: {} },
  EChart: { usual: { height: '12rem', option: { xAxis: { data: ['a', 'b'] }, yAxis: {}, series: [{ type: 'bar', data: [1, 2] }] } }, empty: { height: '12rem', option: {} } },
  ErrorSpotlight: { usual: [{}, '<template #error>Segfault</template><template #cause>Null</template><template #fix>Check</template>'], empty: {}, long: [{ errorTitle: LONG }, `<template #error>${LONG}</template>`] },
  FloatImage: { usual: { src: IMAGE, alt: 'The demo', caption: 'A caption', width: '40%' }, long: { src: IMAGE, alt: '', caption: LONG, width: '30%' } },
  FocusText: { usual: { text: '먼저 재고, 하나만 바꾼다', steps: ['먼저 재고', '하나만'] }, words: { text: 'One two', whole: true }, missing: { text: 'One two', steps: ['gone'] }, empty: { text: '', steps: [] }, long: { text: LONG, steps: ['공유메모리'] } },
  Footnote: { usual: [{}, 'A source'], long: [{}, LONG.repeat(3)] },
  Ghost: { usual: { text: '42' }, long: { text: LONG } },
  GithubCard: { usual: { repo: 'slidevjs/slidev', title: 'A bug', number: 12, labels: ['bug'], author: 'someone' }, many: { repo: 'a/b', title: 'x', labels: many(i => `label-${i}`) }, long: { repo: `a/${LONG}`, title: LONG, state: 'unknown', labels: [LONG] } },
  GoogleForm: { usual: { url: 'https://forms.gle/abc', prompt: 'Tell us' }, long: { url: 'https://forms.gle/abc', prompt: LONG, title: LONG } },
  Handwriting: { usual: { text: '손글씨 note', duration: '0.4s' }, typed: { text: '漢 ok' }, empty: { text: '' }, long: { text: LONG, duration: '0.4s' } },
  HexGrid: lists('items', title => ({ title, icon: '⚙️' })),
  ImageCompare: { usual: { before: IMAGE, after: IMAGE, width: '60%' }, outOfRange: { before: IMAGE, after: IMAGE, position: 400, width: '60%', beforeLabel: LONG } },
  ImageTour: {
    usual: { src: IMAGE, alt: 'The demo', width: '55%', spots: [{ x: 0.3, y: 0.3, w: 0.2, h: 0.2, label: 'Here' }, { x: 0.7, y: 0.6, w: 0.2, h: 0.2, label: 'There' }] },
    mask: { src: IMAGE, alt: 'The demo', width: '55%', mode: 'mask', spots: [{ x: 0.3, y: 0.3, w: 0.2, h: 0.2, label: 'Here' }, { x: 0.7, y: 0.6, w: 0.2, h: 0.2, label: 'There' }] },
    zoom: { src: IMAGE, alt: 'The demo', width: '55%', mode: 'zoom', spots: [{ x: 0.3, y: 0.3, w: 0.2, h: 0.2, label: 'Here' }] },
    empty: { src: IMAGE, alt: 'The demo', width: '55%', spots: [] },
    long: { src: IMAGE, alt: 'The demo', width: '55%', spots: [{ x: 0.9, y: 0.9, w: 0.2, h: 0.2, label: LONG }] },
    missing: { src: IMAGE, alt: 'The demo', width: '55%', spots: [{ x: 0.5, y: 0.5 }] },
  },
  Interactive: { usual: { image: IMAGE, alt: 'The demo', width: '50%' } },
  Kbd: { usual: [{}, 'Ctrl'], long: [{}, LONG] },
  Lesson: { usual: [{ title: 'Measure first' }, 'Then change.'], long: [{ title: LONG, kicker: LONG }, LONG] },
  LinkCard: { usual: { href: 'https://example.com', title: 'Docs', description: 'Read them' }, long: { href: 'https://example.com', title: LONG, description: LONG } },
  LiveDemo: { usual: { src: '/logo.svg', poster: IMAGE, label: 'Demo', height: '10rem' } },
  LogoWall: { ...lists('logos', name => ({ name })), pictures: { logos: ['/logo.svg', '/logo.svg'], color: true } },
  Marker: { usual: [{}, 'A phrase'], click: [{ click: true, color: 'green' }, 'On a click'], empty: {}, long: [{ color: 'blue' }, LONG] },
  Meter: { ...numbers('value', { label: 'Used', unit: '%', warn: 60, danger: 90 }), long: { value: 5, label: LONG, unit: LONG }, maxZero: { value: 5, max: 0 } },
  PanZoom: { usual: [{ height: '10rem' }, `<img src="${IMAGE}" alt="The demo" style="width: 100%">`], empty: { height: '6rem' } },
  PatternCard: { usual: { signal: 'Sorted', template: 'Two pointers', alternatives: 'A map' }, empty: {}, long: { signal: LONG, template: LONG } },
  Person: { usual: { name: 'Ada Lovelace', role: 'Engineer', links: ['https://example.com', { github: 'ada' }] }, empty: { name: '' }, long: { name: LONG, role: LONG, affiliation: LONG } },
  Phone: { usual: [{ title: 'App', width: '9rem' }, 'Hello'] },
  PhotoWall: { ...lists('photos', caption => ({ src: IMAGE, caption }), { columns: 6 }), empty: { photos: [] } },
  PresenterNote: { usual: [{}, 'Only for me'] },
  ProsCons: { usual: { pros: ['Fast'], cons: ['Hard'] }, empty: {}, many: { pros: many(i => `Pro ${i}`), cons: [] }, long: { pros: [LONG], cons: [LONG], prosTitle: LONG } },
  Pyramid: lists('levels', title => ({ title, note: 'A note' })),
  QRCode: { usual: { url: 'https://example.com', caption: 'Scan me' }, long: { url: `https://example.com/${LONG.repeat(5)}`, caption: LONG } },
  Radar: {
    usual: { axes: ['Speed', 'Cost', 'Ease', 'Reach'], data: [{ name: 'A', values: [3, 4, 2, 5] }, { name: 'B', values: [5, 1, 4, 2] }] },
    empty: { axes: [], data: [] },
    one: { axes: ['Speed'], data: [3] },
    long: { axes: [LONG, LONG, LONG], data: [1, 2, 3], title: LONG },
    narrow: { style: 'width: 12rem', axes: ['Compute', 'Throughput', 'Latency', 'Occupancy'], data: [1, 2, 3, 4] },
    zero: { axes: ['a', 'b', 'c'], data: [0, 0, 0] },
    negative: { axes: ['a', 'b', 'c'], data: [-1, 2, 3] },
    missing: { axes: ['a', 'b', 'c', 'd'], data: [{ name: 'A', values: [1, 2] }] },
  },
  RollingNumber: { ...numbers('value'), clicks: { value: ['980 ms', '1,204 ms', '45 ms'] }, empty: { value: [] }, long: { value: LONG } },
  SpeechBubble: { usual: [{ name: 'Ada' }, 'Hello'], right: [{ name: 'Bob', side: 'right' }, 'Hi'], long: [{ name: LONG }, LONG] },
  SplitFlap: { usual: { text: 'GATE 7' }, clicks: { text: ['BOARDING', '탑승 중'] }, empty: { text: '' }, padded: { text: 42, length: 5 }, long: { text: LONG } },
  StackDiagram: { ...lists('layers', title => ({ title, note: 'A note' })), active: { layers: ['App', 'OS'], active: 'OS' } },
  StageProgress: { usual: {} },
  Stat: { ...numbers('value', { label: 'Users', delta: '+4%' }), counted: { value: 1234, count: true, label: 'Users' }, rolled: { value: '$1,234', roll: true, label: 'Users' }, long: { value: LONG, label: LONG } },
  StickyNote: { usual: [{ title: 'Todo' }, 'Buy milk'], long: [{ title: LONG }, LONG] },
  StoryBox: { usual: [{ title: 'Once', year: '2020' }, 'Upon a time'], long: [{ title: LONG, source: LONG }, LONG] },
  SwapText: { usual: { words: ['빠르게', 'Simpler'] }, morph: { words: ['빠르게', 'Simpler'], effect: 'morph' }, timed: { words: ['One', 'Two'], every: '0.3s' }, one: { words: ['Only'] }, empty: { words: [] } },
  TeamGrid: lists('people', name => ({ name, role: 'Engineer' })),
  TextIn: { usual: [{}, 'Words that rise, 하나씩'], blur: [{ by: 'letter', effect: 'blur' }, 'Sharp'], mask: [{ by: 'line', effect: 'mask' }, 'Two lines<br>of text'], decode: [{ effect: 'decode' }, '암호 2048'], draw: [{ effect: 'draw', delay: '0.1s' }, 'Outline'], empty: {}, long: [{ by: 'letter' }, LONG] },
  Timeline: {
    ...lists('items', (title, i) => ({ title, year: String(2000 + i), desc: 'A note' })),
    steps: { steps: true, items: [{ title: 'One' }, { title: 'Two' }, { title: 'Three' }] },
    many: { items: many(i => ({ title: `Step ${i}` })) },
    animate: { animate: true, items: [{ title: 'One' }, { title: 'Two' }] },
  },
  Transcript: { ...lists('turns', (text, i) => ({ role: i % 2 ? 'agent' : 'user', text }), { height: '14rem' }), missing: { turns: [{ text: 'x' }, { role: 'other' }] } },
  Typewriter: { usual: [{ text: '한글 typed', speed: '20ms', delay: '0.1s' }, ''], phrases: { text: ['One', 'Two words'], speed: '20ms', hold: '0.1s', delay: '0s' }, empty: { text: [] }, long: { text: LONG, speed: '10ms' } },
}

/** Drawn past their own box on purpose: the edge of the slide (a huge glyph
 *  bleeding off it), or of the component (labels centered on a ring, ink around its words) */
export const BLEEDS = { slide: ['Ghost'], component: ['Ghost', 'Cycle', 'Marker'] }

/** Slides whose own setup the component needs */
const FRONTMATTER = { StageProgress: { stages: ['Plan', 'Build', 'Ship'], stage: 2 } }

// Components global-bottom / global-top place themselves
const PLACED = ['StageProgress']

const attribute = ([name, value]) => (typeof value === 'string' ? ` ${name}="${value}"` : ` :${name}='${JSON.stringify(value).replaceAll('\'', '&#39;')}'`)

const NARROW = '290px' // a column of three

const slidesOf = width => Object.entries(CASES).flatMap(([component, cases]) => Object.entries(cases).map(([name, given]) => {
  const [props, content = ''] = Array.isArray(given) ? given : [given]
  // twenty items don't fit a slide, nor a table's seven rows in a column: `fit` is for that
  const own = { ...FRONTMATTER[component], ...(name === 'many' || (width && component === 'ComplexityTable') ? { fit: true } : {}) }
  const tag = PLACED.includes(component) ? '' : `<${component}${Object.entries(props).map(attribute).join('')}>${content}</${component}>`
  const placed = width ? `<div class="narrow" style="width: ${width}">${tag}</div>` : tag
  return { component, name, markdown: `---\ntitle: '${component}: ${name}'\n${Object.entries(own).map(([k, v]) => `${k}: ${JSON.stringify(v)}\n`).join('')}---\n\n# ${component}\n\n${placed}\n` }
}))

/** One slide per case: { component, name, markdown } */
export const slides = slidesOf()

// Not in a column: placed on the slide, or kept on one line on purpose (a
// word or two, never broken inside a table)
const WHOLE = ['Footnote', 'Badge: long', 'Kbd: long']

/** The same in a narrow column, without the twenty items */
export const narrow = slidesOf(NARROW).filter(s => s.name !== 'many'
  && ![...PLACED, ...WHOLE].some(w => w === s.component || w === `${s.component}: ${s.name}`))
