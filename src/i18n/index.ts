import type { Locale } from '../core/storage';
import type { Translations } from './types';
import { fr } from './fr';
import { en } from './en';

const dictionaries: Record<Locale, Translations> = { fr, en };

export function getTranslations(locale: Locale): Translations {
    return dictionaries[locale];
}