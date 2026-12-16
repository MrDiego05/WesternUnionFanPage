import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../core/i18n/t.pipe';
import { I18nService } from '../../core/i18n/i18n.service';
import { WuLogo } from '../../shared/wu-logo';
import { LanguageSwitch } from '../../shared/language-switch';

@Component({
  selector: 'app-landing-page',
  imports: [RouterLink, TranslatePipe, WuLogo, LanguageSwitch],
  template: `
    <div class="landing">
      <header class="landing-top">
        <app-language-switch />
        <a routerLink="/login" class="btn btn-dark login-btn">
          <span class="material-symbols-rounded">person</span>
          {{ 'landing.login' | t }}
        </a>
      </header>

      <section class="hero-card">
        <div class="hero-photo">
          <img src="images/landing-hero.jpg" [alt]="'landing.photoAlt' | t" />
        </div>
        <div class="hero-copy">
          <h1>{{ 'landing.headline' | t }}</h1>
          <p>{{ 'landing.subtitle' | t }}</p>
          <div class="hero-actions">
            <a routerLink="/login" class="btn btn-dark btn-lg hero-cta">
              {{ 'landing.cta' | t }}
            </a>
            <a routerLink="/rastreo" class="btn btn-outline hero-secondary">
              <span class="material-symbols-rounded">search</span>
              {{ 'landing.track' | t }}
            </a>
          </div>
        </div>
      </section>

      <footer class="landing-footer">
        <div class="footer-brand">
          <wu-logo variant="light" size="lg" />
        </div>
        <div class="footer-cols">
          <div class="footer-col">
            <h3>{{ 'landing.footer.userTools' | t }}</h3>
            <a routerLink="/registro">{{ 'landing.footer.createAccount' | t }}</a>
            <a routerLink="/login">{{ 'landing.footer.sendMoney' | t }}</a>
            <a routerLink="/rastreo">{{ 'landing.footer.withdrawMoney' | t }}</a>
            <a routerLink="/agencias">{{ 'landing.footer.findAgents' | t }}</a>
          </div>
          <div class="footer-col">
            <h3>{{ 'landing.footer.cashierTools' | t }}</h3>
            <a routerLink="/login">{{ 'landing.footer.verifyInfo' | t }}</a>
            <a routerLink="/login">{{ 'landing.footer.checkBalance' | t }}</a>
            <a routerLink="/login">{{ 'landing.footer.modifyMovement' | t }}</a>
          </div>
          <div class="footer-col">
            <h3>{{ 'landing.footer.legal' | t }}</h3>
            <button type="button" class="foot-link" (click)="openLegal('terms')">
              {{ 'landing.footer.terms' | t }}
            </button>
            <button type="button" class="foot-link" (click)="openLegal('profile')">
              {{ 'landing.footer.profileTerms' | t }}
            </button>
            <button type="button" class="foot-link" (click)="openLegal('privacy')">
              {{ 'landing.footer.privacy' | t }}
            </button>
          </div>
        </div>
      </footer>
    </div>

    @if (legal()) {
      <div class="modal-backdrop" (click)="legal.set(null)">
        <div class="modal-panel" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="row-between">
            <h2 class="title-xl">{{ 'landing.legal.' + legal() + '.title' | t }}</h2>
            <button type="button" class="icon-btn" (click)="legal.set(null)" [attr.aria-label]="'common.close' | t">
              <span class="material-symbols-rounded">close</span>
            </button>
          </div>
          <p class="legal-body">{{ 'landing.legal.' + legal() + '.body' | t }}</p>
          <button type="button" class="btn btn-yellow btn-block" (click)="legal.set(null)">
            {{ 'common.close' | t }}
          </button>
        </div>
      </div>
    }
  `,
  styles: `
    .landing {
      min-height: 100vh;
      background: #fff;
      padding: 12px 20px 28px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      max-width: 1480px;
      margin: 0 auto;
    }
    .landing-top {
      display: flex;
      justify-content: flex-end;
      align-items: center;
      gap: 12px;
      padding: 8px 6px 2px;
    }
    .login-btn {
      background: #0b0b0d;
      color: #fff;
      padding: 13px 24px;
    }
    .hero-card {
      background: var(--wu-yellow);
      border-radius: 34px;
      padding: 22px;
      display: grid;
      grid-template-columns: minmax(0, 0.94fr) minmax(0, 1.06fr);
      gap: 18px;
      align-items: stretch;
      min-height: 560px;
    }
    .hero-photo {
      border-radius: 14px;
      overflow: hidden;
      min-height: 320px;
    }
    .hero-photo img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: center top;
    }
    .hero-copy {
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: flex-end;
      text-align: right;
      padding: 24px clamp(8px, 3vw, 44px) 24px 8px;
      gap: 22px;
    }
    .hero-copy h1 {
      font-size: clamp(2rem, 4.4vw, 3.9rem);
      font-weight: 800;
      letter-spacing: -0.035em;
      line-height: 1.08;
      color: #0b0b0d;
      max-width: 14ch;
    }
    .hero-copy p {
      max-width: 46ch;
      font-size: clamp(0.95rem, 1.2vw, 1.08rem);
      font-weight: 600;
      line-height: 1.45;
      color: #17170f;
    }
    .hero-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 12px;
      margin-top: 4px;
    }
    .hero-cta {
      background: #0b0b0d;
      color: var(--wu-yellow);
      padding-left: 34px;
      padding-right: 34px;
    }
    .hero-secondary {
      border-color: rgba(11, 11, 13, 0.35);
    }
    .landing-footer {
      background: #0b0b0d;
      color: #fff;
      border-radius: 26px;
      padding: 34px clamp(22px, 4vw, 56px);
      display: flex;
      gap: 36px;
      align-items: flex-start;
      justify-content: space-between;
      flex-wrap: wrap;
    }
    .footer-brand {
      flex-shrink: 0;
    }
    .footer-cols {
      display: grid;
      grid-template-columns: repeat(3, minmax(160px, 1fr));
      gap: clamp(24px, 5vw, 74px);
      flex: 1;
      max-width: 900px;
    }
    .footer-col {
      display: flex;
      flex-direction: column;
      gap: 9px;
    }
    .footer-col h3 {
      font-size: 0.98rem;
      font-weight: 800;
      margin-bottom: 5px;
    }
    .footer-col a,
    .foot-link {
      color: #f1f0f4;
      font-size: 0.88rem;
      font-weight: 500;
      text-decoration: underline;
      text-underline-offset: 3px;
      text-decoration-color: rgba(255, 255, 255, 0.5);
      background: none;
      border: none;
      padding: 0;
      text-align: left;
      width: fit-content;
    }
    .footer-col a:hover,
    .foot-link:hover {
      color: var(--wu-yellow);
    }
    .legal-body {
      margin: 16px 0 22px;
      color: var(--wu-muted);
      line-height: 1.65;
      font-size: 0.94rem;
      white-space: pre-line;
    }
    @media (max-width: 960px) {
      .hero-card {
        grid-template-columns: 1fr;
        min-height: 0;
      }
      .hero-photo {
        min-height: 0;
        aspect-ratio: 16 / 10;
      }
      .hero-copy {
        align-items: flex-start;
        text-align: left;
        padding: 12px 10px 14px;
      }
      .hero-copy h1 {
        max-width: none;
      }
      .hero-actions {
        justify-content: flex-start;
      }
    }
    @media (max-width: 640px) {
      .landing {
        padding: 8px 12px 20px;
      }
      .hero-card {
        border-radius: 26px;
        padding: 14px;
      }
      .hero-photo {
        border-radius: 16px;
        aspect-ratio: 4 / 3;
      }
      .footer-cols {
        grid-template-columns: 1fr 1fr;
      }
      .landing-footer {
        border-radius: 22px;
        padding: 26px 20px;
      }
    }
    @media (max-width: 420px) {
      .footer-cols {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class LandingPage {
  readonly i18n = inject(I18nService);
  readonly legal = signal<'terms' | 'profile' | 'privacy' | null>(null);

  openLegal(kind: 'terms' | 'profile' | 'privacy'): void {
    this.legal.set(kind);
  }
}
