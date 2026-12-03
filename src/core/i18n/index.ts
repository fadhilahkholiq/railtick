import { enDictionary } from './en';
import { idDictionary } from './id';
import type { Dictionary, Locale } from './types';

export * from './types';
export { enDictionary } from './en';
export { idDictionary } from './id';

export function resolveDictionary(locale: Locale): Dictionary {
  return locale === 'id' ? idDictionary : enDictionary;
}
