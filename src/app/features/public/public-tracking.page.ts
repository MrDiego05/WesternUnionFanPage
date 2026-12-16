import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../core/i18n/t.pipe';
import { I18nService } from '../../core/i18n/i18n.service';
import { AuthService } from '../../core/services/auth.service';
import { TransferService } from '../../core/services/transfer.service';
import { WuLogo } from '../../shared/wu-logo';
import { LanguageSwitch } from '../../shared/language-switch';
import { TrackingPanel } from '../../shared/tracking-panel';
import { TrackingView } from '../../core/models';

@Component({
  selector: 'app-public-tracking-page',
  imports: [FormsModule, RouterLink, TranslatePipe, WuLogo, LanguageSwitch, TrackingPanel],
  template: `
    <header class="pub-header">
      <a routerLink="/" aria-label="Western Union"><wu-logo /></a>
      <div class="row">
        <app-language-switch />
        <a routerLink="/login" class="btn btn-dark btn-sm">{{ 'landing.login' | t }}</a>
        <a routerLink="/registro" class="btn btn-yellow btn-sm hide-sm">{{ 'landing.footer.createAccount' | t }}</a>
      </div>
    </header>

    <main class="page page-narrow">
      <div class="hero-head">
        <span class="eyebrow">{{ 'tracking.publicEyebrow' | t }}</span>
        <h1 class="page-title">{{ 'tracking.titlePublic' | t }}</h1>
        <p class="page-subtitle">{{ 'tracking.publicSubtitle' | t }}</p>
      </div>

      <form class="search-card" (ngSubmit)="search()">
        <div class="search-input">
          <span class="material-symbols-rounded">pin</span>
          <label class="sr-only" for="public-mtcn">{{ 'tracking.mtcnPlaceholder' | t }}</label>
          <input
            id="public-mtcn"
            [ngModel]="query()"
            (ngModelChange)="onQueryChange($event)"
            name="mtcn"
            inputmode="numeric"
            maxlength="12"
            [placeholder]="'tracking.mtcnPlaceholder' | t"
            autocomplete="off"
          />
          <span class="small muted">{{ 'tracking.tenDigits' | t }}</span>
        </div>
        <button type="submit" class="btn btn-yellow btn-lg">
          <span class="material-symbols-rounded">search</span>
          {{ 'tracking.searchBtn' | t }}
        </button>
      </form>

      <div class="demo-chips">
        <span class="small muted">{{ 'tracking.tryDemo' | t }}</span>
        @for (d of demoMtcn; track d) {
          <button type="button" class="chip" (click)="useDemo(d)">{{ fmtMtcn(d) }}</button>
        }
      </div>

      @if (error()) {
        <p class="search-error" role="alert">
          <span class="material-symbols-rounded icon-sm">error</span>
          {{ error() }}
        </p>
      }

      @if (result(); as view) {
        <div class="privacy-note">
          <span class="material-symbols-rounded icon-sm">shield</span>
          {{ 'tracking.publicPrivacy' | t }}
        </div>
        <app-tracking-panel [view]="view" [agency]="agencyFor(view)" mode="public" />
      } @else if (searched() && !error()) {
        <div class="empty-state card">
          <span class="material-symbols-rounded">search_off</span>
          <h2 class="title-xl">{{ 'tracking.notFoundTitle' | t }}</h2>
          <p class="muted">{{ 'tracking.notFoundText' | t }}</p>
        </div>
      }

      <footer class="pub-footer">
        <span>Western Union © 2026 · WU-Digital Core</span>
        <span class="row" style="gap: 16px">
          <a routerLink="/agencias" class="link">{{ 'landing.footer.findAgents' | t }}</a>
          <a routerLink="/" class="link">{{ 'common.backHome' | t }}</a>
        </span>
      </footer>
    </main>
  `,
  styles: `
    :host {
      display: block;
      min-height: 100vh;
      background: var(--wu-bg);
    }
    .pub-header {
      max-width: 1280px;
      margin: 0 auto;
      padding: 18px 24px 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .hero-head {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 20px;
    }
    .search-card {
      background: #fff;
      border-radius: var(--wu-radius-xl);
      padding: 16px;
      box-shadow: var(--wu-shadow);
      display: flex;
      gap: 12px;
      align-items: center;
    }
    .search-input {
      flex: 1;
      min-width: 0;
      display: flex;
      align-items: center;
      gap: 10px;
      background: var(--wu-lavender);
      border-radius: 18px;
      padding: 0 18px;
      min-height: 56px;
      border: 1.5px solid transparent;
    }
    .search-input:focus-within {
      border-color: var(--wu-black);
      background: #fff;
    }
    .search-input input {
      flex: 1;
      min-width: 0;
      border: none;
      outline: none;
      background: transparent;
      font-size: 1.15rem;
      font-weight: 800;
      letter-spacing: 0.06em;
      padding: 12px 0;
    }
    .search-card .btn {
      min-width: 210px;
    }
    .demo-chips {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      margin: 12px 2px 18px;
    }
    .demo-chips .chip {
      padding: 6px 12px;
      font-size: 0.76rem;
      font-variant-numeric: tabular-nums;
    }
    .privacy-note {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: var(--wu-green-soft);
      color: #067647;
      border-radius: 999px;
      padding: 7px 14px;
      font-size: 0.78rem;
      font-weight: 700;
      margin-bottom: 14px;
    }
    .search-error {
      display: flex;
      align-items: center;
      gap: 8px;
      background: var(--wu-red-soft);
      color: var(--wu-red);
      padding: 12px 16px;
      border-radius: 14px;
      font-weight: 600;
      font-size: 0.86rem;
      margin-bottom: 16px;
    }
    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 8px;
      padding: 46px 24px;
      margin-top: 10px;
    }
    .empty-state .material-symbols-rounded {
      font-size: 46px;
      color: var(--wu-muted-2);
    }
    .pub-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-top: 34px;
      padding-top: 18px;
      border-top: 1px solid var(--wu-border);
      font-size: 0.8rem;
      color: var(--wu-muted);
    }
    @media (max-width: 680px) {
      .search-card {
        flex-direction: column;
        align-items: stretch;
      }
      .search-card .btn {
        min-width: 0;
      }
      .search-input .small {
        display: none;
      }
      .hide-sm {
        display: none;
      }
    }
  `,
})
export class PublicTrackingPage {
  private readonly auth = inject(AuthService);
  private readonly transfer = inject(TransferService);
  private readonly i18n = inject(I18nService);

  readonly demoMtcn = ['8492013840', '8402910391', '3129041182'];
  readonly query = signal('');
  readonly result = signal<TrackingView | null>(null);
  readonly searched = signal(false);
  readonly error = signal('');

  groupMtcn(raw: string): string {
    const d = raw.replace(/\D/g, '').slice(0, 10);
    if (d.length <= 3) return d;
    if (d.length <= 6) return `${d.slice(0, 3)} ${d.slice(3)}`;
    return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
  }

  fmtMtcn(m: string): string {
    return this.groupMtcn(m);
  }

  onQueryChange(value: string): void {
    this.query.set(this.groupMtcn(value));
  }

  useDemo(mtcn: string): void {
    this.query.set(this.groupMtcn(mtcn));
    this.search();
  }

  search(): void {
    this.error.set('');
    const digits = this.query().replace(/\D/g, '');
    if (digits.length !== 10) {
      this.error.set(this.i18n.t('tracking.invalidMtcn'));
      this.result.set(null);
      this.searched.set(false);
      return;
    }
    const view = this.transfer.track(digits, this.auth.currentUser());
    this.searched.set(true);
    this.result.set(view);
  }

  agencyFor(view: TrackingView) {
    if (!view.agencyId) return null;
    return this.transfer.agencies().find((a) => a.id === view.agencyId) ?? null;
  }
}
