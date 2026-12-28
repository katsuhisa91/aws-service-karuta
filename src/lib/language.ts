import type { Lang } from '../data/types';

/** The browser's languages, most preferred first. Falls back to `language` when the list is missing or empty. */
export function browserLanguages(
  nav: { languages?: readonly string[]; language?: string } | undefined,
): readonly string[] {
  if (nav?.languages?.length) return nav.languages;
  return nav?.language ? [nav.language] : [];
}

/** A manual choice always wins. Otherwise only the most preferred browser language counts. */
export function resolveLanguage(manual: Lang | null, languages: readonly string[]): Lang {
  if (manual) return manual;
  return languages[0]?.toLowerCase().startsWith('ja') ? 'ja' : 'en';
}
