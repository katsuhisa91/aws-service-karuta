import type { Lang } from '../data/types';

/** The browser's languages, most preferred first. Falls back to `language` when the list is missing or empty. */
export function browserLanguages(
  nav: { languages?: readonly string[]; language?: string } | undefined,
): readonly string[] {
  if (nav?.languages?.length) return nav.languages;
  return nav?.language ? [nav.language] : [];
}

/** A manual choice always wins. Otherwise use the first supported browser language. */
export function resolveLanguage(manual: Lang | null, languages: readonly string[]): Lang {
  if (manual) return manual;
  for (const tag of languages) {
    const [prefix] = tag.toLowerCase().split('-', 1);
    if (prefix === 'ja' || prefix === 'en') return prefix;
  }
  return 'en';
}
