import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { browserLanguages, resolveLanguage } from '../language';
import { loadSettings, saveManualLang, saveSettings } from '../storage';

describe('resolveLanguage', () => {
  it.each([
    ['ja', 'ja'],
    ['ja-JP', 'ja'],
    ['JA-jp', 'ja'],
    ['en-US', 'en'],
    ['fr-FR', 'en'],
  ])('detects %s as %s without a manual choice', (tag, expected) => {
    expect(resolveLanguage(null, [tag])).toBe(expected);
  });

  it('matches complete primary subtags only', () => {
    expect(resolveLanguage(null, ['jam', 'en-US'])).toBe('en');
    expect(resolveLanguage(null, ['eng', 'ja-JP'])).toBe('ja');
  });

  it('uses the first supported language', () => {
    expect(resolveLanguage(null, ['en-US', 'ja'])).toBe('en');
    expect(resolveLanguage(null, ['fr-FR', 'ja-JP'])).toBe('ja');
    expect(resolveLanguage(null, ['de-DE', 'en-GB', 'ja'])).toBe('en');
    expect(resolveLanguage(null, ['ja-JP', 'en-US'])).toBe('ja');
  });

  it('falls back to English when nothing is available', () => {
    expect(resolveLanguage(null, [])).toBe('en');
  });

  it('lets a manual choice win over the browser', () => {
    expect(resolveLanguage('en', ['ja-JP'])).toBe('en');
    expect(resolveLanguage('ja', ['en-US'])).toBe('ja');
  });
});

describe('browserLanguages', () => {
  it('prefers languages over language', () => {
    expect(browserLanguages({ languages: ['en-US', 'ja'], language: 'ja' })).toEqual(['en-US', 'ja']);
  });

  it('falls back to language when languages is missing or empty', () => {
    expect(browserLanguages({ language: 'ja-JP' })).toEqual(['ja-JP']);
    expect(browserLanguages({ languages: [], language: 'ja-JP' })).toEqual(['ja-JP']);
  });

  it('is empty when nothing is available', () => {
    expect(browserLanguages({})).toEqual([]);
    expect(browserLanguages(undefined)).toEqual([]);
  });
});

describe('loadSettings language', () => {
  let store: Map<string, string>;
  const browser = (...languages: string[]) => vi.stubGlobal('window', {
    navigator: { languages },
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
    },
  });

  beforeEach(() => { store = new Map(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('detects on a first visit', () => {
    browser('ja-JP');
    expect(loadSettings()).toEqual({ lang: 'ja', cardMode: 'icon', voice: false });
  });

  it('ignores a lang saved automatically, but keeps the other settings', () => {
    browser('ja-JP');
    store.set('aws-karuta:v1:settings', JSON.stringify({ lang: 'en', cardMode: 'text', voice: true }));
    expect(loadSettings()).toEqual({ lang: 'ja', cardMode: 'text', voice: true });
  });

  it('does not treat saving settings as a manual choice', () => {
    browser('ja-JP');
    saveSettings({ ...loadSettings(), cardMode: 'text', voice: true });
    browser('en-US');
    expect(loadSettings()).toEqual({ lang: 'en', cardMode: 'text', voice: true });
  });

  it('keeps a manual choice across reloads', () => {
    browser('ja-JP');
    saveManualLang('en');
    expect(loadSettings().lang).toBe('en');
    browser('en-US');
    saveManualLang('ja');
    expect(loadSettings().lang).toBe('ja');
  });
});
