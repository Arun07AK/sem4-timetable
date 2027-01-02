// The week's visual language: plain data, no DOM, read by the saved picture (prints/campus/print.js, canvas) and the live page (CSS).
// Lengths inside TILE are fractions of a column's width, so both can use any size. All of these values come from the finished picture.

export const COLOUR = {
  page: '#fdfdfd', ink: '#1b1c1a', quiet: '#5c605a', // quiet: small words that matter less, 6:1 on the page
  well: '#e4e7e2', line: '#cdd2cb',                  // the channel a day runs in, and the hairline on an hour. The picture uses neither
  tile: '#fbfbf9', lab: '#2b2c2b', labWord: '#ffffff',
  lime: '#d8fb2c', limeDeep: '#b9dc10',              // weekday keys, lab icons and lab names. Nowhere else in the week
  ivory: '#f3ece2', peach: '#f3d3b0', sun: '#d9601f',
};

// One family for everything: Google Sans Flex, corners rounded like the numerals. Long words get narrower letters, not smaller ones.
// White letters on charcoal look thinner than they are, so a room in a lab (lit) is drawn a little heavier to look the same.
export const TYPE = {
  family: 'Google Sans Flex', round: 100,
  name: { wght: 720 }, room: { wght: 550 }, lit: { wght: 610 }, time: { wght: 600, wdth: 76, features: 'tnum' }, small: { wght: 720 },
  widths: [92, 76, 62], // try them in this order and take the first that fits. Only after the last may a word shrink
};

export const TILE = {
  gap: .061, radius: .16, pad: .044, // the same on all four sides of every class, corner (eased, not a quarter circle), least room beside a word
  name: .266, room: .266, lab: .187, icon: .35,  // type sizes and the icon's box. Name and room are one size; weight tells them apart
  lead: .306,                                    // baseline of the name to baseline of the room: descenders never touch it
  lecture: { face: ['#ffffff', '#faf5ef'], top: 'rgba(255,255,255,1)', edge: 'rgba(136,112,88,.34)', shade: 'rgba(96,73,54,.30)' }, // a tile at midday
  labs: { face: ['#373431', '#272625'], top: 'rgba(255,234,212,.30)', edge: 'rgba(10,4,0,.6)', shade: 'rgba(96,73,54,.30)' },
  key: { face: ['#e0fd4a', '#cdf01f'], top: 'rgba(255,255,255,.8)', edge: 'rgba(110,136,0,.45)', shade: 'rgba(50,70,84,.26)' },
};

// One light crosses the week. Each pair is morning, evening: blend between them by where a thing stands in the day.
// A tile's face runs from top to low, rim is the lit upper left edge, edge the lower right one. Shadows fall right and down, and grow longer.
export const LIGHT = {
  page: [[0, '#fdfdfd'], [.12, '#f9faf8'], [.3, '#f4f2ec'], [.6, '#f9e8d7'], [1, '#f3d3b0']], // a shade below the white of a tile wherever there are tiles
  pale: { top: ['#ffffff', '#fffaf3'], low: ['#f9fbfa', '#fbecda'], rim: ['rgba(255,255,255,1)', 'rgba(255,255,255,.95)'], edge: ['rgba(96,112,118,.34)', 'rgba(176,112,58,.34)'] },
  dark: { top: ['#353736', '#39322d'], low: ['#272928', '#272321'], rim: ['rgba(255,255,255,.26)', 'rgba(255,214,170,.34)'], edge: ['rgba(0,0,0,.6)', 'rgba(20,8,0,.6)'] },
  lime: { top: ['#e0fd4a', '#e2fb52'], low: ['#cdf01f', '#c9e62a'], rim: ['rgba(255,255,255,.8)', 'rgba(255,255,255,.8)'], edge: ['rgba(110,136,0,.45)', 'rgba(120,120,0,.45)'] },
  hair: ['rgba(70,84,80,.19)', 'rgba(140,84,38,.27)'],
  // colour pair, then blur, right and down in points for a 65 point column: morning, and what evening adds
  soft: { colour: ['rgba(50,70,84,.30)', 'rgba(142,76,24,.27)'], blur: [6, 7], x: [1.4, 1.8], y: [2.2, 2.2] },
  close: { colour: ['rgba(40,56,66,.34)', 'rgba(120,60,16,.36)'], blur: [1.5, .8], x: [.3, .4], y: [.7, .4] },
};

// The lean week (the second composition of the saved picture, and the page that goes with it). Sizes are points in a column of 63.
// The name leads by weight, the room is nearly as large and nearly as dark. Crisp letters (round 0) on soft tiles; only Bruno is round.
export const LEAN = {
  family: 'Google Sans Flex', round: 0, widths: [100, 86, 72], type: { name: [15, 600], room: [14.5, 500], lit: [14.5, 550], small: [11, 450], lab: [12, 550], hour: [12.5, 550], code: [24, 650] },
  gap: 4, corner: 9, inset: 7.5, lead: 17.4, icon: 15, stroke: 2.1, // stroke on the icons' 24 grid
  room: '#3a3c35', roomLit: '#eceee6', quiet: '#63665e', softLit: '#b9bcb2', labLit: '#dcdfd5', hour: '#3a3c35', dusk: '#6b5a48', duskInk: '#43372a', // dusk: small words on the evening end of the page
  key: '#e3f571', // the days: a lime that stays quieter than a lab's icon. They lie flat, only classes are raised
  hair: ['rgba(70,84,80,.30)', 'rgba(140,84,38,.43)'], // the line of an hour, morning and evening: from its time to the last day, also in the gap between two classes. Only a class that goes on covers it
  depth: .8,      // how much of LIGHT's shadows a tile throws
  // Behind a phone's clock: dawn, soft blue, then cream, the white of the page behind the week, and its evening. The phone picks the colour of its
  // digits: white ones have 2 to 1 or more down to the foot of the clock (.225), black ones 8 to 1. Deeper helps the one and costs the other.
  sky: [[0, '#85b1d7'], [.1, '#8bb5d8'], [.17, '#90b7d9'], [.225, '#96bbda'], [.26, '#acc9e0'], [.29, '#cbdce7'], [.32, '#e4e8e6'], [.35, '#f4f0e7'], [.38, '#fbf9f2'], [.42, '#fdfbf6'], [.52, '#fcf5ed'], [.66, '#f9e9d9'], [.82, '#f6dcc2'], [1, '#f2cda5']],
};

// What this campus calls its subjects, where that differs from the data's own short code.
export const LABEL = { CC: 'Cog', ERM: 'Ethics' };
export const label = b => LABEL[b.tiny] || b.tiny;
export const room = b => b.room || (b.undecided ? 'not chosen' : 'no room yet');
// Classes run from 8 to 7:40, so no hour comes twice and the clock on the wall is enough.
export const time = m => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')}`;

// Subject icons on a 24 grid. line: stroked, round caps and joins, STROKE wide. dot: filled. Same live area and weight throughout.
export const STROKE = 2;
const o = (x, y, r = 1.5) => `M${(x - r).toFixed(2)} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
export const ICONS = {
  SE: { line: 'M7.5 6.8 2.8 12l4.7 5.2M16.5 6.8l4.7 5.2-4.7 5.2M13.9 4.2l-3.8 15.6' },
  EWA: { line: 'M5.8 3.8h12.4a2.8 2.8 0 0 1 2.8 2.8v10.8a2.8 2.8 0 0 1-2.8 2.8H5.8A2.8 2.8 0 0 1 3 17.4V6.6a2.8 2.8 0 0 1 2.8-2.8ZM3 9h18M7.4 12.4l2.5 2.1-2.5 2.1M13.2 16.8h3.4' },
  ML: { line: `${o(5, 5, 2.2)}${o(19, 5, 2.2)}${o(5, 19, 2.2)}${o(19, 19, 2.2)}M7.2 5h9.6M7.2 19h9.6M6.7 6.7l10.6 10.6M17.3 6.7 6.7 17.3` },
  CC: { line: 'M12 5.4C11.2 3.2 7.9 3 7 5.3 4.8 5.3 3.7 7.4 4.5 9.2 2.5 10.4 2.5 13.3 4.4 14.5 4 16.7 5.5 18.4 7.5 18.2 8.3 20.6 11.3 20.6 12 18.5M12 5.4C12.8 3.2 16.1 3 17 5.3 19.2 5.3 20.3 7.4 19.5 9.2 21.5 10.4 21.5 13.3 19.6 14.5 20 16.7 18.5 18.4 16.5 18.2 15.7 20.6 12.7 20.6 12 18.5M12 5.4v13.1M7.7 9.9c1.3-.2 2.1.5 2.1 1.7M16.3 14.1c-1.3.2-2.1-.5-2.1-1.7' },
  CAO: { line: 'M8.2 6h7.6A2.2 2.2 0 0 1 18 8.2v7.6a2.2 2.2 0 0 1-2.2 2.2H8.2A2.2 2.2 0 0 1 6 15.8V8.2A2.2 2.2 0 0 1 8.2 6ZM9.4 6V2.8M14.6 6V2.8M9.4 21.2V18M14.6 21.2V18M6 9.4H2.8M6 14.6H2.8M21.2 9.4H18M21.2 14.6H18', dot: o(12, 12, 2) },
  ERM: { line: 'M12 4v16M8 20.2h8M5.2 7h13.6M5.2 7 2.4 13.8h5.6ZM18.8 7 16 13.8h5.6Z', dot: o(12, 4, 1.7) },
  Cyber: { line: 'M7.3 10.4h9.4a2.5 2.5 0 0 1 2.5 2.5v5.3a2.5 2.5 0 0 1-2.5 2.5H7.3a2.5 2.5 0 0 1-2.5-2.5v-5.3a2.5 2.5 0 0 1 2.5-2.5ZM7.8 10.4V7.5a4.2 4.2 0 0 1 8.4 0v2.9', dot: o(12, 15.5, 1.7) },
  CNS: { line: 'M12 2.9l7.8 2.9v5.3c0 4.7-3.1 8.1-7.8 10-4.7-1.9-7.8-5.3-7.8-10V5.8ZM8.5 11.8l2.5 2.5 4.6-4.9' },
  ND: { line: 'M5.6 4.4h12.8a2.2 2.2 0 0 1 2.2 2.2v10.8a2.2 2.2 0 0 1-2.2 2.2H5.6a2.2 2.2 0 0 1-2.2-2.2V6.6a2.2 2.2 0 0 1 2.2-2.2ZM3.4 9.5h17.2M3.4 14.5h17.2M12 4.4v5.1M8 9.5v5M16 9.5v5M12 14.5v5.1' },
  Cloud: { line: 'M7.1 18.8a4.5 4.5 0 0 1-.5-9 5.8 5.8 0 0 1 11.3 1.2 3.95 3.95 0 0 1-.3 7.8Z' },
  CV: { line: 'M2.4 12C4.4 8.1 7.8 5.8 12 5.8s7.6 2.3 9.6 6.2c-2 3.9-5.4 6.2-9.6 6.2S4.4 15.9 2.4 12Z', dot: o(12, 12, 2.9) },
  ConvAI: { line: 'M6.2 4h11.6a2.8 2.8 0 0 1 2.8 2.8v7.4a2.8 2.8 0 0 1-2.8 2.8h-5.2L8 20.8V17H6.2a2.8 2.8 0 0 1-2.8-2.8V6.8A2.8 2.8 0 0 1 6.2 4Z', dot: o(8, 10.5, 1.35) + o(12, 10.5, 1.35) + o(16, 10.5, 1.35) },
  Edge: { line: 'M7.6 8.4h8.8a2.9 2.9 0 0 1 2.9 2.9v5.9a2.9 2.9 0 0 1-2.9 2.9H7.6a2.9 2.9 0 0 1-2.9-2.9v-5.9a2.9 2.9 0 0 1 2.9-2.9ZM12 8.4V5M1.9 12.8v3.2M22.1 12.8v3.2', dot: o(12, 3.9, 1.7) + o(9.1, 14, 1.5) + o(14.9, 14, 1.5) },
  FAV: { line: 'M5 4h14M5 9h14M5 4h4.6c3.5 0 5.7 1.9 5.7 5s-2.2 5-5.7 5H5l9.4 6.8' },
  CorpFin: { line: 'M3.4 14.6h3.9v5.6H3.4ZM10.05 9.4h3.9v10.8h-3.9ZM16.7 4h3.9v16.2h-3.9Z' },
  French: { line: 'M12 2.6v3M10.9 5.6h2.2M10.9 5.6C10.5 12 8 17.2 3.6 21h4.2c.6-2.6 2.2-3.9 4.2-3.9s3.6 1.3 4.2 3.9h4.2C16 17.2 13.5 12 13.1 5.6M9 13h6' },
  C2C: { line: 'M5.7 7.8h12.6a2.7 2.7 0 0 1 2.7 2.7v6.8a2.7 2.7 0 0 1-2.7 2.7H5.7A2.7 2.7 0 0 1 3 17.3v-6.8a2.7 2.7 0 0 1 2.7-2.7ZM8.4 7.8V6.2a2.3 2.3 0 0 1 2.3-2.3h2.6a2.3 2.3 0 0 1 2.3 2.3v1.6M3 13.3h5.8M15.2 13.3H21', dot: o(12, 13.3, 1.7) },
  SCM: { line: `${o(6.2, 5, 2.3)}${o(6.2, 19, 2.3)}${o(17.8, 7.4, 2.3)}M6.2 7.3v9.4M17.8 9.7c0 3.6-3.4 4.3-6.6 4.6-2.8.3-5 .8-5 2.4` },
  UX: { line: 'M4.6 4.2 18.2 9.6l-5.7 2.5-2.4 5.8Z', dot: o(17.6, 17.6, 2) },
  FDS: { line: 'M3.8 3.8v13.6a2.8 2.8 0 0 0 2.8 2.8h13.6', dot: o(8.8, 14.6, 1.6) + o(12.4, 10.2, 1.6) + o(15.6, 13, 1.6) + o(18.8, 6.4, 1.6) },
  LA: { line: 'M7.4 3.8H3.8v16.4h3.6M16.6 3.8h3.6v16.4h-3.6', dot: o(9.4, 9, 1.6) + o(14.6, 9, 1.6) + o(9.4, 15, 1.6) + o(14.6, 15, 1.6) },
  Graphs: { line: 'M7.6 4C2.4 6.6 2.4 9.4 7.6 12M7.6 4c5.2 2.6 5.2 5.4 0 8M7.6 12c-5.2 2.6-5.2 5.4 0 8M7.6 12c5.2 2.6 5.2 5.4 0 8M7.6 4 20.4 12 7.6 20', dot: o(7.6, 4, 1.9) + o(7.6, 12, 1.9) + o(7.6, 20, 1.9) + o(20.4, 12, 1.9) }, // after the bridges of Königsberg
  choose: { line: 'M3.4 8.2V6.2a2.8 2.8 0 0 1 2.8-2.8h2M15.8 3.4h2a2.8 2.8 0 0 1 2.8 2.8v2M20.6 15.8v2a2.8 2.8 0 0 1-2.8 2.8h-2M8.2 20.6h-2a2.8 2.8 0 0 1-2.8-2.8v-2M9.3 9.5a2.75 2.75 0 1 1 4.2 2.3c-1 .6-1.5 1.2-1.5 2.2', dot: o(12, 16.9, 1.3) },
  other: { line: 'M12 6.6C9.8 4.9 7 4.3 3.4 4.6v13.2c3.6-.3 6.4.3 8.6 2 2.2-1.7 5-2.3 8.6-2V4.6c-3.6-.3-6.4.3-8.6 2ZM12 6.6v13.2' },
};
export const icon = b => (b.undecided ? ICONS.choose : ICONS[b.tiny] || ICONS.other);
