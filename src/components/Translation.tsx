import { STRINGS } from '../data/i18n';
import type { Text } from '../data/types';
import { useApp } from './AppContext';

// Both translations size the same grid cell so switching languages never moves the next control.
export function Translation({ value }: { value: Text | ((strings: typeof STRINGS.en) => string | undefined) }) {
  const { lang } = useApp();
  return (
    <span className="translation">
      {(['en', 'ja'] as const).map((code) => (
        <span key={code} lang={code} aria-hidden={lang !== code}>
          {typeof value === 'function' ? value(STRINGS[code]) : value[code]}
        </span>
      ))}
    </span>
  );
}
