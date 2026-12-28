import { describe, expect, it } from 'vitest';
import { mergeNotebooks } from '../amplifyBackend';
import { addDays, nextEase, recordSlap, reviewQueue, type Notebook } from '../srs';
import { parseNotebook } from '../storage';

const DAY = '2026-12-26';
const miss = (book: Notebook, answerId = 'sqs', pickedId = 'sns', day = DAY) =>
  recordSlap(book, { answerId, pickedId, tier: 1, correct: false }, day);
const hit = (book: Notebook, day: string, answerId = 'sqs') =>
  recordSlap(book, { answerId, pickedId: answerId, tier: 1, correct: true }, day);

describe('recordSlap', () => {
  it('ignores correct slaps on services never missed', () => {
    expect(hit({}, DAY)).toEqual({});
  });

  it('files a mistake in box 1, due today, with what it was confused with', () => {
    const book = miss(miss({}));
    expect(book.sqs).toMatchObject({ mistakes: 2, box: 1, due: DAY, intervalDays: 0, confusions: { sns: 2 } });
  });

  it('lengthens the interval at every successful review until mastered', () => {
    let book = miss({});
    const intervals: number[] = [];
    for (let i = 0; i < 5; i++) {
      book = hit(book, book.sqs!.due);
      intervals.push(book.sqs!.intervalDays);
    }
    expect(intervals.slice(0, 2)).toEqual([1, 3]);
    expect(intervals.every((d, i) => i === 0 || d > intervals[i - 1]!)).toBe(true);
    expect(book.sqs!.box).toBe(5);
  });

  it('does not promote a card that is not due yet', () => {
    const once = hit(miss({}), DAY);
    const again = hit(once, DAY);
    expect(again.sqs).toEqual({ ...once.sqs, correct: 2 });
  });

  it('sends a mastered card back to box 1 after a miss', () => {
    let book = miss({});
    for (let i = 0; i < 4; i++) book = hit(book, book.sqs!.due);
    const day = book.sqs!.due;
    expect(miss(book, 'sqs', 'kinesis-data-streams', day).sqs).toMatchObject({ box: 1, due: day, mistakes: 2 });
  });

  it('does not mutate the previous notebook', () => {
    const before = miss({});
    const copy = structuredClone(before);
    miss(before);
    hit(before, DAY);
    expect(before).toEqual(copy);
  });
});

describe('scheduling helpers', () => {
  it('raises ease for fast recall, lowers it for misses, never below 1.3', () => {
    expect(nextEase(2.5, 5)).toBe(2.6);
    expect(nextEase(2.5, 4)).toBe(2.5);
    expect(nextEase(2.5, 2)).toBeLessThan(2.5);
    expect(nextEase(1.3, 0)).toBe(1.3);
  });

  it('crosses month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('queues due cards only, or everything when nothing is due', () => {
    let book = miss({}, 'sqs', 'sns');
    book = hit(book, DAY);
    expect(reviewQueue(book, DAY)).toEqual(['sqs']);
    book = miss(book, 'alb', 'nlb');
    expect(reviewQueue(book, DAY)).toEqual(['alb']);
    expect(reviewQueue(book, addDays(DAY, 1))).toEqual(['alb', 'sqs']);
    expect(reviewQueue({}, DAY)).toEqual([]);
  });
});

describe('stored notebooks', () => {
  it('drops corrupt or unknown entries instead of crashing', () => {
    const good = miss({});
    expect(parseNotebook({ ...good, bad: { serviceId: 'nope' }, worse: null })).toEqual(good);
    expect(parseNotebook('garbage')).toEqual({});
  });

  it('merges two devices by keeping the copy with more history', () => {
    const phone = miss({});
    const laptop = miss(miss(phone), 'alb', 'nlb');
    expect(mergeNotebooks(phone, laptop)).toEqual(laptop);
    expect(mergeNotebooks(laptop, phone)).toEqual(laptop);
  });
});
