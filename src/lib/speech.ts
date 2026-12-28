import type { Lang } from '../data/types';

const LOCALE: Record<Lang, string> = { en: 'en-US', ja: 'ja-JP' };

export const speechSupported = (): boolean =>
  typeof window !== 'undefined' && 'speechSynthesis' in window &&
  typeof window.SpeechSynthesisUtterance === 'function';

export function stopSpeaking(): void {
  if (speechSupported()) window.speechSynthesis.cancel();
}

export function speak(text: string, lang: Lang): void {
  if (!speechSupported()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = LOCALE[lang];
  const voice = synth.getVoices().find((v) => v.lang.replace('_', '-').startsWith(lang));
  if (voice) utterance.voice = voice;
  utterance.rate = lang === 'ja' ? 1 : 0.98;
  synth.speak(utterance);
}
