// At any minute of the day at most one class is on. No dependencies: node --test scripts/test_now.mjs
// Runs the page's own script on the real timetable files, with stand-ins for the page and the clock.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const script = read('index.html').split('<script>').pop().split('</script>')[0];

function start() {
  const element = () => ({ style: {}, dataset: {}, innerHTML: '', classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    querySelector: () => null, querySelectorAll: () => [], setAttribute() {}, removeAttribute() {}, appendChild() {} });
  const byId = {};
  const clock = { now: 0 };
  class FakeDate extends Date { constructor(...a) { a.length ? super(...a) : super(clock.now); } }
  const page = vm.createContext({
    Date: FakeDate, fetch: () => new Promise(() => {}), setTimeout() {}, clearTimeout() {}, setInterval() {}, requestAnimationFrame() {},
    document: { getElementById: id => (byId[id] ??= element()), createElement: element, addEventListener() {}, querySelector: element, querySelectorAll: () => [], body: element() },
    window: { addEventListener() {}, scrollTo() {} }, addEventListener() {}, matchMedia: () => ({ matches: false }),
    localStorage: { getItem: key => (key === 'sem5_tt_electives' ? '{"PE":"UCS551","GE":"UMA069"}' : null), setItem() {}, removeItem() {} }, navigator: {}, location: new URL('https://timetable.test/'),
  });
  vm.runInContext(script, page);
  // Not under test, and they need a real page to measure.
  vm.runInContext('mountBrunoSVGs = moveBuddyToActive = renderDayRail = renderGreet = renderExamChip = () => {};', page);
  return { byId, clock, run: code => vm.runInContext(code, page) };
}
const count = (html, re) => (html.match(re) || []).length;

test('one class at a time, for every section, day and class change', () => {
  const { byId, clock, run } = start();
  const wrong = []; let checked = 0, live = 0;
  for (const batch of ['3q1', '3q2', '3q3']) {
    const data = JSON.parse(read(batch + '_timetable.json'));
    for (const section of Object.keys(data)) {
      run(`timetableData = ${JSON.stringify(data[section])}; currentSection = '${section}';`);
      for (let day = 0; day < 5; day++) {
        // 8:00 AM to 7:40 PM: each class change, and the minute either side of it.
        for (let change = 480; change <= 1180; change += 50) for (const minute of [change - 1, change, change + 1]) {
          clock.now = new Date(2026, 8, 7 + day, 0, minute, 30).getTime(); // the week of Monday 7 Sep 2026
          run(`selDay = DAYS[${day}]; renderToday(); renderWeek();`);
          const list = count(byId['timeline-slot'].innerHTML, /tl-item now"/g);
          const week = count(byId['timetable-container'].innerHTML, /st-current/g);
          const card = count(byId['now-slot'].innerHTML, /Right now/g);
          checked++; live += list;
          if (list > 1 || week > 1 || card !== list) wrong.push(`${section} day ${day + 1} minute ${minute}: list ${list}, week ${week}, card ${card}`);
        }
      }
    }
  }
  assert.ok(checked > 3000 && live > 500, `checked ${checked}, classes on ${live}`);
  assert.deepEqual(wrong.slice(0, 5), [], `${wrong.length} wrong`);
});
