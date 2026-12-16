import { Component, inject } from '@angular/core';
import { I18nService } from '../core/i18n/i18n.service';

@Component({
  selector: 'app-language-switch',
  template: `
    <div class="lang-switch" role="group" [attr.aria-label]="i18n.t('common.language')">
      <button
        type="button"
        [class.active]="i18n.lang() === 'es'"
        (click)="i18n.setLang('es')"
        [attr.aria-pressed]="i18n.lang() === 'es'"
      >
        ES
      </button>
      <button
        type="button"
        [class.active]="i18n.lang() === 'en'"
        (click)="i18n.setLang('en')"
        [attr.aria-pressed]="i18n.lang() === 'en'"
      >
        EN
      </button>
    </div>
  `,
  styles: `
    .lang-switch {
      display: inline-flex;
      align-items: center;
      background: var(--wu-lavender);
      border-radius: 999px;
      padding: 3px;
      gap: 2px;
    }
    button {
      border: none;
      background: transparent;
      border-radius: 999px;
      padding: 5px 10px;
      font-size: 0.7rem;
      font-weight: 800;
      color: var(--wu-muted);
      letter-spacing: 0.03em;
    }
    button.active {
      background: #1c1c21;
      color: #fff;
    }
  `,
})
export class LanguageSwitch {
  readonly i18n = inject(I18nService);
}
