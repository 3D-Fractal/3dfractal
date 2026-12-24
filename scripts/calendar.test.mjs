import { test } from 'node:test';
import assert from 'node:assert/strict';
import { occasionOn } from '../js/calendar.js';

function checkDay(year, month, day, expected) {
  for (const lang of ['no', 'sv', 'en']) {
    const key = typeof expected === 'string' ? expected : expected?.[lang] ?? null;
    for (const hour of [0, 23]) {
      const local = new Date(year, month - 1, day, hour, hour ? 59 : 0);
      assert.equal(occasionOn(local, lang), key, lang + ' ' + local.toString());
    }
  }
}

test('Every local day of the year matches only the intended languages and periods', () => {
  const calendar = new Map();
  function mark(month, from, to, expected) {
    for (let day = from; day <= to; day++) calendar.set(month * 100 + day, expected);
  }
  mark(1, 1, 3, 'newyear');
  mark(4, 2, 6, 'easter');
  mark(4, 30, 30, { sv: 'valborg' });
  mark(5, 17, 17, { no: 'norway' });
  mark(6, 6, 6, { sv: 'sweden' });
  mark(6, 19, 20, { sv: 'midsummer' });
  mark(6, 23, 23, { no: 'sankthans' });
  mark(10, 31, 31, 'halloween');
  mark(12, 13, 13, { sv: 'lucia', no: 'lucia' });
  mark(12, 20, 26, 'christmas');
  mark(12, 27, 29, 'holidays');
  mark(12, 30, 31, 'newyear');
  for (let month = 1; month <= 12; month++) {
    const days = new Date(2026, month, 0).getDate();
    for (let day = 1; day <= days; day++) checkDay(2026, month, day, calendar.get(month * 100 + day));
  }
  checkDay(2027, 1, 1, 'newyear');
  checkDay(2027, 1, 3, 'newyear');
  checkDay(2027, 1, 4, null);
});

test('Easter includes Thursday through Monday across month boundaries and clock changes', () => {
  for (const [year, month, sunday] of [[1818, 3, 22], [1954, 4, 18], [2024, 3, 31], [2029, 4, 1], [2038, 4, 25]]) {
    for (let offset = -4; offset <= 2; offset++) {
      checkDay(year, month, sunday + offset, offset >= -3 && offset <= 1 ? 'easter' : null);
    }
  }
});

test('Midsummer can fall as late as June 25–26 and can coincide with Norwegian Sankthans', () => {
  checkDay(2027, 6, 24, null);
  checkDay(2027, 6, 25, { sv: 'midsummer' });
  checkDay(2027, 6, 26, { sv: 'midsummer' });
  checkDay(2027, 6, 27, null);
  checkDay(2023, 6, 23, { sv: 'midsummer', no: 'sankthans' });
  checkDay(2023, 6, 24, { sv: 'midsummer' });
});
