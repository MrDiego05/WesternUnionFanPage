import { Component, input } from '@angular/core';

@Component({
  selector: 'wu-logo',
  host: {
    '[class.light]': "variant() === 'light'",
    '[class.sm]': "size() === 'sm'",
    '[class.lg]': "size() === 'lg'",
  },
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      line-height: 1;
      color: var(--wu-black);
    }
    :host(.light) {
      color: #fff;
    }
    :host(.light) .mark {
      color: var(--wu-yellow);
    }
    .mark {
      width: 44px;
      height: 30px;
      color: currentColor;
    }
    .word {
      display: flex;
      flex-direction: column;
      font-weight: 800;
      font-size: 1.02rem;
      letter-spacing: -0.03em;
      color: currentColor;
    }
    .word span {
      line-height: 1.02;
    }
    :host(.sm) .mark {
      width: 34px;
      height: 24px;
    }
    :host(.sm) .word {
      font-size: 0.82rem;
    }
    :host(.lg) .mark {
      width: 54px;
      height: 37px;
    }
    :host(.lg) .word {
      font-size: 1.25rem;
    }
  `,
  template: `
    <svg class="mark" viewBox="0 0 64 44" aria-hidden="true">
      <path
        d="M2 4h12.5l7.2 24.5L28.4 4h7.2l6.7 24.5L49.5 4H62L46.2 40h-11l-4.6-16.2L25.8 40h-11z"
        fill="currentColor"
      />
    </svg>
    @if (!compact()) {
      <span class="word">
        <span>Western</span>
        <span>Union</span>
      </span>
    }
  `,
})
export class WuLogo {
  readonly variant = input<'dark' | 'light'>('dark');
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  readonly compact = input(false);
}
