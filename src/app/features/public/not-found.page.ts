import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../core/i18n/t.pipe';
import { WuLogo } from '../../shared/wu-logo';
import { LanguageSwitch } from '../../shared/language-switch';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, TranslatePipe, WuLogo, LanguageSwitch],
  template: `
    <div class="nf-shell">
      <header class="nf-top">
        <a routerLink="/" class="brand" aria-label="Western Union"><wu-logo /></a>
        <app-language-switch />
      </header>

      <main class="nf-card">
        <div class="nf-code" aria-hidden="true">
          <span>4</span>
          <span class="nf-zero"><span class="material-symbols-rounded">travel_explore</span></span>
          <span>4</span>
        </div>
        <span class="eyebrow">{{ 'notFound.eyebrow' | t }}</span>
        <h1>{{ 'notFound.title' | t }}</h1>
        <p class="nf-text">{{ 'notFound.text' | t }}</p>

        <div class="nf-actions">
          <a routerLink="/" class="btn btn-dark">
            <span class="material-symbols-rounded">home</span>
            {{ 'notFound.home' | t }}
          </a>
          <a routerLink="/rastreo" class="btn btn-soft">
            <span class="material-symbols-rounded">search</span>
            {{ 'notFound.track' | t }}
          </a>
          <a routerLink="/agencias" class="btn btn-soft">
            <span class="material-symbols-rounded">location_on</span>
            {{ 'notFound.agencies' | t }}
          </a>
        </div>

        <div class="nf-links">
          <span class="small muted">{{ 'notFound.help' | t }}</span>
          <a routerLink="/login" class="link small">{{ 'notFound.login' | t }}</a>
          <a routerLink="/registro" class="link small">{{ 'notFound.register' | t }}</a>
        </div>
      </main>

      <footer class="nf-foot small muted">{{ 'notFound.foot' | t }}</footer>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .nf-shell {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      padding: 20px clamp(16px, 4vw, 40px);
      background:
        radial-gradient(600px 320px at 85% 8%, rgba(255, 216, 0, 0.22), transparent 70%),
        radial-gradient(520px 320px at 8% 92%, rgba(233, 227, 246, 0.9), transparent 70%),
        var(--wu-bg);
    }
    .nf-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      max-width: 1180px;
      width: 100%;
      margin: 0 auto 12px;
    }
    .brand {
      display: inline-flex;
      border-radius: 12px;
    }
    .nf-card {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      max-width: 640px;
      width: 100%;
      margin: 0 auto;
      padding: 28px 0 36px;
    }
    .nf-code {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: clamp(5rem, 18vw, 8.5rem);
      font-weight: 800;
      letter-spacing: -0.06em;
      line-height: 1;
      color: var(--wu-dark);
      margin-bottom: 14px;
      font-variant-numeric: tabular-nums;
    }
    .nf-zero {
      width: clamp(5rem, 17vw, 8.2rem);
      height: clamp(5rem, 17vw, 8.2rem);
      border-radius: 50%;
      background: var(--wu-yellow);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 18px 40px rgba(255, 216, 0, 0.4);
      transform: rotate(-8deg);
    }
    .nf-zero .material-symbols-rounded {
      font-size: clamp(2.4rem, 8vw, 4rem);
      color: var(--wu-black);
      transform: rotate(8deg);
    }
    h1 {
      font-size: clamp(1.5rem, 3.4vw, 2.1rem);
      font-weight: 800;
      letter-spacing: -0.035em;
      margin: 8px 0 10px;
    }
    .nf-text {
      color: var(--wu-muted);
      max-width: 480px;
      font-size: 0.96rem;
      line-height: 1.6;
    }
    .nf-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      justify-content: center;
      margin: 24px 0 20px;
    }
    .nf-links {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 8px 14px;
    }
    .nf-foot {
      text-align: center;
      padding-top: 8px;
    }
    @media (max-width: 420px) {
      .nf-actions .btn {
        width: 100%;
        justify-content: center;
      }
    }
  `,
})
export class NotFoundPage {}
