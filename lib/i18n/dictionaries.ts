import type { Locale } from "./config";
import { am } from "./am";
import { en, type Dictionary } from "./en";

const dictionaries: Record<Locale, Dictionary> = { en, am };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}

export type { Dictionary };
