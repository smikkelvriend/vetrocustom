import test from 'node:test';
import assert from 'node:assert/strict';
import { parseChapters, chapterAt, chapterMarks, chapterJump, secondsOf } from '../utils/chapters.js';

test('times', () => {
  assert.deepEqual(['0:00', '1:09', '13:02:52', '61:05'].map(secondsOf), [0, 69, 46972, 3665]);
  for (const odd of ['', null, 'LIVE', '12', '1:2:3:4', '-1:00']) assert.equal(secondsOf(odd), null);
});

test('chapters in the shapes makers write them', () => {
  const starts = (text) => parseChapters(text).map((c) => `${c.start}|${c.title}`);
  assert.deepEqual(starts('Hi!\n\n0:00 Intro\n1:30 - The plan\n(1:02:03) Part 3: end\nThanks'), ['0|Intro', '90|The plan', '3723|Part 3: end']);
  assert.deepEqual(starts('▶ [00:00] Start\n▶ [02:10] Midden\n▶ [05:00] Slot'), ['0|Start', '130|Midden', '300|Slot']);
  assert.deepEqual(starts('Intro - 0:00\nUitleg - 2:10\nEinde (4:00)'), ['0|Intro', '130|Uitleg', '240|Einde']);
  assert.deepEqual(starts('0:00 - 1:00 Één\n1:00 - 2:00 Twee\n2:00 - 3:00 Drie'), ['0|Één', '60|Twee', '120|Drie']);
  assert.deepEqual(starts('*0:00* 3 dingen\n*1:00* 10 tips\n*2:00* Klaar').map((s) => s.replace(/\*/g, '')), ['0|3 dingen', '60|10 tips', '120|Klaar']);
});

test('no chapters: too few, not from the start, out of order, or just text', () => {
  for (const text of ['', null, 'At 1:30 it gets good', '0:00 a\n1:00 b', '1:00 a\n2:00 b\n3:00 c', '0:00 a\n2:00 b\n1:00 c', 'Live every day 20:00\nand 21:00']) {
    assert.deepEqual(parseChapters(text), [], String(text));
  }
});

test('the chapter at a time, and marks that never crowd', () => {
  const list = parseChapters('0:00 a\n1:00 b\n1:01 c\n5:00 d');
  assert.equal(chapterAt(list, 0).title, 'a');
  assert.equal(chapterAt(list, 60).title, 'b');
  assert.equal(chapterAt(list, 9999).title, 'd');
  assert.equal(chapterAt([], 5), null);
  assert.deepEqual(chapterMarks(list, 600, 1000), [100, 500]);
  assert.deepEqual(chapterMarks(list, 0, 1000), []);
});

test('jumping: next, back to the start, and one further back when it has just begun', () => {
  const list = parseChapters('0:00 a\n1:00 b\n5:00 c');
  const to = (at, by) => { const c = chapterJump(list, at, by); return c && c.title; };
  assert.deepEqual([to(0, 1), to(60, 1), to(300, 1)], ['b', 'c', null]);
  assert.deepEqual([to(100, -1), to(61, -1), to(1, -1), to(400, -1)], ['b', 'a', 'a', 'c']);
});

test('no marks when there are so many that the bar would become a dotted line', () => {
  const many = (n) => Array.from({ length: n }, (_, i) => ({ start: i * 10, title: 'c' + i }));
  assert.equal(chapterMarks(many(24), 240, 1728).length, 23);
  assert.deepEqual(chapterMarks(many(80), 800, 1728), []);
});
