// One deep ink for you, three pale ones for friends. Each set was chosen by its overlaps: yours is cool and deep,
// theirs are warm and pale, so printing one over another gives rose, mauve and clay rather than grey.
// deep: the class straight after this one. text: small type on white.
export const INKS = {
  petrol: { name: 'Petrol', ink: '#205165', deep: '#123f52', text: '#122a34', films: ['#f0cbb8', '#d9cae5', '#e9e3bd', '#c9dfd6'] },
  fig: { name: 'Fig', ink: '#623850', deep: '#502941', text: '#331f2a', films: ['#f3d0b4', '#c0d8e9', '#cbe2cb', '#eadfb8'] },
  pine: { name: 'Pine', ink: '#2c564d', deep: '#1d443c', text: '#112c26', films: ['#ebe2bc', '#f1cac5', '#bfd9e8', '#dccde4'] },
  dusk: { name: 'Dusk', ink: '#394f79', deep: '#2a3f67', text: '#1d2638', films: ['#f5cebd', '#ecc9d8', '#bee5d6', '#ebe2bc'] },
};
// An elective that is not known yet is drawn as an outline. Each film needs a line dark enough to see on white.
const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
export const line = (film, ink) => mix(film, ink, .55);
export const tint = (ink, k) => mix('#ffffff', ink, k);
