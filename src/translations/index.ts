import { en } from './en';
import { kn } from './kn';
import { hi } from './hi';
import { ml } from './ml';

export type TranslationKey = keyof typeof en;
export type SupportedLanguage = 'English' | 'Kannada' | 'Hindi' | 'Malayalam' | 'en' | 'kn' | 'hi' | 'ml';

export const dictionaries: Record<string, typeof en> = {
  en,
  English: en,
  kn,
  Kannada: kn,
  hi,
  Hindi: hi,
  ml,
  Malayalam: ml
};

export const normalizeLanguageCode = (lang: string): string => {
  const lower = (lang || 'English').toLowerCase();
  if (lower.startsWith('kn') || lower.includes('kannada')) return 'kn';
  if (lower.startsWith('hi') || lower.includes('hindi')) return 'hi';
  if (lower.startsWith('ml') || lower.includes('malayalam')) return 'ml';
  return 'en';
};

export const getSpeechLanguageCode = (lang: string): string => {
  const code = normalizeLanguageCode(lang);
  switch (code) {
    case 'kn': return 'kn-IN';
    case 'hi': return 'hi-IN';
    case 'ml': return 'ml-IN';
    default: return 'en-IN';
  }
};

export const translateUI = (key: TranslationKey, lang: string = 'English'): string => {
  const dict = dictionaries[lang] || dictionaries[normalizeLanguageCode(lang)] || en;
  return dict[key] || en[key] || key;
};
