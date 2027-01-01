import { load } from '../load.js';
import { terrace } from '../act/terrace.js';
import { flight } from '../act/flight.js';
import { sun } from '../act/sun.js';
import { keys } from '../act/keys.js';
import { sheet } from '../props.js';
import { study } from './study.js';
import { person } from '../act/person.js';
import { SCRIPTS } from './scripts.js';
// 3Q11's sample week, for the sheet he folds
const WEEK = [[[580, 630], [630, 680], [680, 780, 1], [830, 930, 1], [930, 1030, 1]], [[480, 530], [530, 580], [580, 680, 1], [780, 830], [830, 880], [880, 930]], [[580, 630], [630, 680], [730, 780]], [[480, 530], [580, 630], [630, 680], [680, 780], [930, 980], [980, 1030]], [[580, 630], [630, 680], [680, 780, 1], [830, 880], [880, 930]]];
const R0 = '/scratch/world/r0/', layout = await fetch(R0 + 'layout.json').then(r => r.json());
// Stills that lie under the live Bruno, each with the piece of the scene it shows.
const layers = (scene, not = []) => layout[scene].layers.filter(l => !/^bruno/.test(l.name) && !not.includes(l.name.split('-')[0])).map(l => ({ src: R0 + l.src, box: l.box, name: l.name }));
export const under = n => n.startsWith('terrace') ? [{ src: R0 + 'terrace/wall.png', box: layout.wall || [-3.2, -.6, 3.2, 1.5] }, ...layers('terrace')] : n === 'study' || n.startsWith('person') ? [] : layers('morning', n.startsWith('sun') ? ['sun'] : []);
// The campus also stands inside the scene, so that the plane can pass behind it and the lens can bend it.
const campus = async () => { const l = layers('morning').find(l => l.name === 'campus'), img = new Image(); img.src = l.src; await img.decode(); return [{ img, box: l.box, z: -.02 }]; };
export const make = async (name, q) => name === 'study' ? study(q) : name.startsWith('person') ? person({ seed: +(q.get('seed') || 11), ...SCRIPTS[name.slice(7) || 'arrive'] }) : ({ terrace, flight, sun, keys }[name.split('-')[0]]({ quick: name.endsWith('-quick'), print: name.startsWith('flight') ? sheet(WEEK) : null, scenery: /^(flight|sun)/.test(name) ? await campus() : [], seed: +(q.get('seed') || 11), today: +(q.get('today') ?? 3), last: q.has('last') ? +q.get('last') : null, perch: (q.get('perch') || '0,0').split(',').map(Number) }));
export const ground = n => (n.startsWith('terrace') ? '#f3d3b0' : '#fdfdfd');
export const model = () => load('/scratch/stage/models/bruno.bin');
