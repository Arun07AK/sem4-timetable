// What he says. Short, dry, and only about things that are true right now.
import { clock, duration, formatDate, daysBetween, weekdayOf } from '../../core/app.js';
import { random } from './ink.js';

const t = m => clock(m).text;
// Each situation has its lines. {room} {time} {n} {name} {next} {clock} are filled in from the day.
const L = {
  start: ['You made it. Look awake.', 'I’ll hold the card. You take the notes.', 'Here we go, then.', 'Phone under the desk, please.'],
  mid: ['Still going. So are you.', 'I’d write that one down.', 'Nothing has moved. I’d have said.', 'Someone asked a question. Look at your notes.', 'You could listen, you know.'],
  ending: ['Nearly. Don’t pack up yet.', 'My arms are going too.', 'Close your bag quietly.', 'Look interested. It’s almost over.'],
  stay: ['Stay put. The next one’s in here too.', 'Same room after this. Keep the seat.', 'Don’t get up. It comes to you.'],
  walk: ['Then {room}, straight after.', '{room} next. No gap.', 'Pack early. {room} is right after this.'],
  freeAfter: ['Then you’re free till {time}.', 'Nothing after this till {time}.', 'Free till {time} once this is done.'],
  lab: ['Long one. Sit near the door.', 'Save your work. You know why.', 'I’ve stood through worse.', 'Two slots, one chair. Choose well.'],
  labLunch: ['A lab after lunch. Brave of them.', 'Lab after lunch. Cold water helps.'],
  last: ['Last one. Then you’re done.', 'After this, nothing. I checked.', 'One more, and I can put my arms down.'],
  lastFriday: ['Last one of the week. Act surprised.', 'After this I’m off till Monday.'],
  eight: ['Eight o’clock. Not my idea.', 'The bed will still be there tonight.', 'Eight. I’m up. You can be up.', 'Breakfast takes five minutes. You have {n}.'],
  lateStart: ['Nothing at eight. Somebody likes you.', 'Nothing till {time}. Go back to sleep.', 'First one’s at {time}. Take your time.'],
  morning: ['First one’s at {time}. You’re early.', 'Not yet. Eat something.', 'Morning. That’s all I’ve got.'],
  soon: ['You could leave now. People do.', 'I’d start walking.', '{room}. Go on.'],
  now: ['It’s about to start. Why are you looking at me?', 'Now, please.'],
  gapLong: ['Plenty of time. You’ll still be late.', 'Eat something that comes on a plate.', 'That’s most of a film.', 'Go and sit in the sun.'],
  gap: ['Enough for chai. Not for sleep.', 'Free. Don’t spend it on me.', 'A whole slot of nothing.'],
  lunch: ['Lunch. Sit down for it.', 'Eat now. Not at ten to.'],
  done: ['That’s your last one. Go on.', 'No more cards. See?', 'Nothing left. Check my sleeves.', 'That’s all of them. Go outside.'],
  doneEarly: ['Done, and it’s still morning. Suspicious.', 'Done already. Don’t tell the others.'],
  doneEight: ['Eight tomorrow. Sleep like you mean it.', 'It’s an eight o’clock. I’d go to bed.'],
  doneLate: ['Nothing till {time} tomorrow. Stay up, then.'],
  doneFriday: ['That’s the week. Well carried.', 'Done till Monday. Don’t think about it.'],
  night: ['It’s {clock}. Nothing is on.', 'Go to sleep. I was.', '{room} isn’t open yet.', 'Count the hours lying down.'],
  saturday: ['It’s Saturday. I’m not getting up.', 'Nothing today. Lovely, isn’t it.', 'You don’t need me today.'],
  sunday: ['Sunday. The cards can wait.', 'Still the weekend. Just about.', 'Do your laundry.'],
  holiday: ['No classes. I didn’t ask why.', 'A day off. Don’t study all of it.'],
  holidayTomorrow: ['Nothing tomorrow. {name}.', 'Tomorrow’s off. Plan nothing.'],
  swapSoon: ['This Saturday runs {name}’s classes. I know.', 'Saturday is a {name} this week. Sorry.'],
  swapTomorrow: ['Tomorrow is Saturday with {name}’s classes.'],
  swap: ['Yes, it’s Saturday. Yes, it’s {name}’s classes.', 'I also thought it was Saturday.'],
  examSoon: ['{name} in {n} days. I’m only saying.', '{n} days to {name}. Start with the one you hate.'],
  examEve: ['It starts tomorrow. You know more than you think.'],
  mst: ['I’m not here. Read your exam slip.', 'The seating plan isn’t on me.', 'One at a time. That’s how I do the cards.', 'Drink some water.'],
  est: ['Last big ones. Then the summer.', 'I can’t help with this one.'],
  examEnd: ['Last day of it. Nearly out.'],
  holi: ['I didn’t start it.', 'Not near the cards, please.', 'It doesn’t come off. I tried.'],
  before: ['I’m early. You don’t have to be.', '{n} cards. I’ve counted.', 'Nothing yet. Enjoy it.'],
  beforeEve: ['Tomorrow, then. Find your bag.'],
  lastDay: ['The last day. Look around a bit.', 'After these I’m out of cards.'],
  lastCard: ['This is the last card. Take your time.'],
  over: ['I’ve gone home. You should too.'],
  again: ['You again.', 'It’s still {room}.', 'I’d have told you if it moved.', 'Same card as a minute ago.'],
  away: ['{n} days. I held your place.', 'You were gone. I didn’t move.'],
  undecided: ['Pick one. I can’t hold them all.', 'One of these is yours. Tell me which.'],
  noRoom: ['No room yet. Ask someone tall.', 'They haven’t said where. I’ll wait.'],
  unscheduled: ['{name} has no hours yet. Enjoy them.'],
  ahead: ['You can’t do anything about it yet.', 'That’s later. Fine, look.', 'One thing at a time, but all right.'],
  behind: ['That one’s over. Let it go.', 'I had just put that down.'],
  back: ['That’s all I know about it.', 'Happy? Can I turn it back?'],
  days: ['{n} cards. You’re out by {end}.', '{n} that day. Done at {end}.'],
  one: ['Just the one card. Hardly worth it.'],
  offday: ['Nothing to hold that day.'],
  straight: ['Straight after the last one.', 'No gap before this one.'],
  same: ['Same room as the one before.'],
  hole: ['You’re free from {end} till this.'],
  lastThat: ['Last one that day.'],
  saved: ['There’s the file. Your calendar knows what to do.', 'Open that, and your calendar has them all.'],
  shared: ['There. Looks better than I do.'],
  poke: ['Yes?', 'That’s my hat.', 'I’m holding something.', 'Please don’t.'],
  first: ['Two numbers and I’ll leave you alone.'],
  chosen: ['{name}. Good. Don’t lose the other ones.'],
  week: ['There. All of it.'],
};
export const COUNT = Object.values(L).flat().length;

const fillIn = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
export function pick(key, v = {}, seed = '') {
  const list = (L[key] || L.mid).filter(s => ![...s.matchAll(/\{(\w+)\}/g)].some(m => v[m[1]] === undefined || v[m[1]] === null));
  const s = list[Math.floor(random(key + seed, 3) * list.length)] || L.mid[0];
  return fillIn(s, v);
}

// The situation the student is in, most particular first. S is me().at(now()).
export function sayNow(S, { table, opens = 1, awayDays = 0 } = {}) {
  const c = S.current, n = S.next, seed = S.iso + (c ? c.start : Math.floor(S.minute / 50)), day = S.today, friday = weekdayOf(S.iso) === 5, v = { room: n?.room, time: n && t(n.start), clock: t(S.minute), n: n && S.until < 600 ? Math.round(S.until) : null };
  const weekdayName = iso => { const r = table.day(iso).runs || ''; return r[0]?.toUpperCase() + r.slice(1); };
  const say = (k, more) => pick(k, { ...v, ...more }, seed + (opens > 4 ? opens : ''));
  if (awayDays >= 3 && !['before', 'over'].includes(S.phase)) return say('away', { n: awayDays });
  if (S.phase === 'over') return say('over');
  if (S.phase === 'exam') return daysBetween(S.iso, day.exam.to) === 0 ? say('examEnd') : say(day.exam.id === 'MST' ? 'mst' : 'est');
  if (S.phase === 'break') return say(day.label === 'Holi break' ? 'holi' : 'holiday');
  if (S.phase === 'before') return S.nextIso && daysBetween(S.iso, S.nextIso) === 1 ? say('beforeEve') : say('before', { n: table.semester().length });
  if (opens >= 5 && (c || n)) return say('again', { room: (c || n).room });
  if (S.minute < 300 && n) return say('night', { room: n.room });
  if (c) {
    if (c.undecided) return say('undecided');
    if (!c.room) return say('noRoom');
    const lastEver = S.iso === '2027-05-07' && !S.nextIso; if (lastEver || (S.iso === table.semester().at(-1).iso && S.remaining === 1)) return say('lastCard');
    if (day.swapped && S.progress < .3) return say('swap', { name: weekdayName(S.iso) });
    if (S.left > 10) {
      if (S.sameRoom) return say('stay');
      if (S.remaining === 1) return say(friday ? 'lastFriday' : 'last');
      if (S.progress < .16) return say('start');
      if (c.lab && c.start >= 780 && c.start < 840) return say('labLunch');
      if (c.lab && S.progress < .75) return say('lab');
      if (S.progress < .5) return say('mid');
    }
    if (S.sameRoom) return say('stay');
    if (S.remaining === 1) return say(friday ? 'lastFriday' : 'last');
    if (S.freeAfter === 0 && n.room) return say('walk');
    if (S.freeAfter >= 50) return say('freeAfter');
    return say('ending');
  }
  const tomorrow = table.day(nextIso(S.iso));
  if (S.phase === 'morning' || S.phase === 'gap') {
    if (S.until <= 4) return say('now'); if (S.until <= 15) return say('soon');
    if (S.iso === table.semester().at(-1).iso) return say('lastDay');
    if (day.swapped) return say('swap', { name: weekdayName(S.iso) });
    if (S.phase === 'morning') return say(n.start === 480 ? 'eight' : n.start >= 570 ? 'lateStart' : 'morning');
    if (S.minute >= 690 && S.minute < 800) return say('lunch');
    return say(S.until >= 75 ? 'gapLong' : 'gap');
  }
  if (S.swapSoon) return S.swapSoon === tomorrow.iso ? say('swapTomorrow', { name: weekdayName(S.swapSoon) }) : say('swapSoon', { name: weekdayName(S.swapSoon) });
  if (S.examIn === 1) return say('examEve');
  if (S.phase === 'done') {
    if (tomorrow.kind === 'holiday') return say('holidayTomorrow', { name: tomorrow.label });
    if (S.examIn && S.examIn <= 12) return say('examSoon', { name: S.exam.id, n: S.examIn });
    if (friday) return say('doneFriday');
    if (S.minute < 720) return say('doneEarly');
    if (S.minute > 1140 && tomorrow.start === 480) return say('doneEight');
    if (S.minute > 1140 && tomorrow.start >= 570) return say('doneLate');
    return say('done');
  }
  if (S.examIn && S.examIn <= 9) return say('examSoon', { name: S.exam.id, n: S.examIn });
  if (S.phase === 'holiday') return say('holiday');
  return say(weekdayOf(S.iso) === 0 ? 'sunday' : 'saturday');
}
// What he says about a card you went and looked at.
const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];
export function sayLook(desc, table) {
  const d = table.day(desc.iso), i = desc.i, b = d.blocks[i], p = d.blocks[i - 1], say = (k, v) => pick(k, v, desc.iso + i);
  if (desc.after) return say(d.start === 480 ? 'doneEight' : 'done');
  if (!b) return d.exam ? say(d.exam.id === 'MST' ? 'mst' : 'est') : say('offday');
  if (desc.iso === desc.S.iso) return b.end <= desc.S.minute ? say('behind') : say('ahead');
  if (b.undecided) return say('undecided');
  if (!b.room) return say('noRoom');
  if (desc.iso < desc.S.iso) return say('behind');
  if (!i) return d.blocks.length === 1 ? say('one') : say('days', { n: NUM[d.blocks.length], end: t(d.end) });
  if (i === d.blocks.length - 1) return say('lastThat');
  return p.end === b.start ? say(p.room === b.room ? 'same' : 'straight') : say('hole', { end: t(p.end) });
}
const nextIso = iso => new Date(Date.parse(iso + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10);
export { duration, formatDate };
