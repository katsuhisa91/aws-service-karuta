import { Translation } from './Translation';
import { speechSupported } from '../lib/speech';
import { saveManualLang } from '../lib/storage';
import { useApp } from './AppContext';

interface Option<T> { value: T; label: string; lang?: string }

function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" lang={o.lang} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function LanguageToggle() {
  const { settings, update, s } = useApp();
  return (
    <Segmented
      label={s.language}
      value={settings.lang}
      options={[{ value: 'ja', label: '日本語', lang: 'ja' }, { value: 'en', label: 'EN', lang: 'en' }]}
      onChange={(lang) => {
        saveManualLang(lang);
        update({ lang });
      }}
    />
  );
}

export function PlayToggles() {
  const { settings, update, s } = useApp();
  const canSpeak = speechSupported();
  return (
    <div className="play-toggles">
      <Segmented
        label={s.cardFace}
        value={settings.cardMode}
        options={[{ value: 'icon', label: s.iconMode }, { value: 'text', label: s.textMode }]}
        onChange={(cardMode) => update({ cardMode })}
      />
      <button
        type="button"
        className="switch"
        role="switch"
        aria-checked={canSpeak && settings.voice}
        disabled={!canSpeak}
        title={canSpeak ? undefined : s.voiceUnsupported}
        onClick={() => update({ voice: !settings.voice })}
      >
        <span className="switch-track" aria-hidden="true" />
        <Translation value={s => s.voice} />
      </button>
    </div>
  );
}
