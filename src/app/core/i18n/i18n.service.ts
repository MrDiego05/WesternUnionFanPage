import { Injectable, effect, signal } from '@angular/core';
import { Language } from '../models';
import { translations } from './translations';

const STORAGE_KEY = 'wu_digital_lang';

@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly lang = signal<Language>(this.initialLang());
  readonly locale = () => (this.lang() === 'es' ? 'es-ES' : 'en-US');

  constructor() {
    effect(() => {
      const lang = this.lang();
      try {
        localStorage.setItem(STORAGE_KEY, lang);
      } catch {
        /* almacenamiento no disponible */
      }
      if (typeof document !== 'undefined') {
        document.documentElement.lang = lang;
      }
    });
  }

  private initialLang(): Language {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'es' || saved === 'en') return saved;
    } catch {
      /* noop */
    }
    return 'es';
  }

  setLang(lang: Language): void {
    this.lang.set(lang);
  }

  toggle(): void {
    this.lang.set(this.lang() === 'es' ? 'en' : 'es');
  }

  t(key: string, params?: Record<string, string | number>): string {
    const dict = translations[this.lang()];
    let value = dict[key] ?? translations.es[key] ?? key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        value = value.replaceAll(`{${k}}`, String(v));
      }
    }
    return value;
  }
}
