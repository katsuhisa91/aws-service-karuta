import { createContext, useContext } from 'react';
import { STRINGS } from '../data/i18n';
import type { Text } from '../data/types';
import type { Settings } from '../lib/storage';

export interface AppContextValue {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used inside AppContext');
  const { lang } = value.settings;
  return { ...value, lang, s: STRINGS[lang], tx: (text: Text) => text[lang] };
}
