import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '../../core/i18n/t.pipe';
import { I18nService } from '../../core/i18n/i18n.service';
import { AuthService } from '../../core/services/auth.service';
import { TransferService } from '../../core/services/transfer.service';
import { ToastService } from '../../core/services/toast.service';
import { FormatService } from '../../core/format.service';
import { convertToUsd } from '../../core/currency';

@Component({
  selector: 'app-cashier-profile-page',
  imports: [RouterLink, TranslatePipe],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <span class="eyebrow">{{ 'cashierProfile.eyebrow' | t }}</span>
          <h1 class="page-title">{{ 'cashierProfile.title' | t }}</h1>
        </div>
        @if (session().closed) {
          <span class="badge badge-gray"><span class="dot"></span>{{ 'cashierProfile.offShift' | t }}</span>
        } @else {
          <span class="badge badge-green"><span class="dot"></span>{{ 'cashierProfile.onShift' | t }}</span>
        }
      </div>

      @if (user(); as u) {
        <section class="hero-card">
          <div class="avatar-wrap">
            <span class="avatar-fallback">{{ fmt.initials(u.name) }}</span>
          </div>
          <div class="hero-info">
            <h2>{{ u.name }}</h2>
            <span class="badge badge-yellow">
              <span class="material-symbols-rounded" style="font-size: 14px">support_agent</span>
              {{ 'cashierProfile.role' | t }}
            </span>
            <div class="hero-chips">
              <span class="chip-static"><span class="material-symbols-rounded icon-sm">badge</span>{{ 'cashierProfile.code' | t }}: <strong>{{ u.employeeCode ?? '—' }}</strong></span>
              <span class="chip-static"><span class="material-symbols-rounded icon-sm">point_of_sale</span>{{ u.terminal ?? '—' }}</span>
              <span class="chip-static"><span class="material-symbols-rounded icon-sm">schedule</span>{{ 'cashierProfile.shift' | t }} {{ u.shift ?? session().shift }}</span>
            </div>
            <div class="hero-contacts">
              <span><span class="material-symbols-rounded icon-sm">mail</span>{{ u.email }}</span>
              <span><span class="material-symbols-rounded icon-sm">call</span>{{ u.phone }}</span>
              <span><span class="material-symbols-rounded icon-sm">location_on</span>{{ u.address || '—' }}</span>
            </div>
          </div>
        </section>

        <div class="profile-grid">
          <div class="col">
            <section class="card shift-card">
              <div class="row-between card-head">
                <h2 class="title-xl">{{ 'cashierProfile.shiftTitle' | t }}</h2>
                @if (session().closed) {
                  <span class="badge badge-gray">{{ 'cashierProfile.shiftStatusClosed' | t }}</span>
                } @else {
                  <span class="badge badge-green">{{ 'cashierProfile.shiftStatusOpen' | t }}</span>
                }
              </div>

              <div class="fact-grid">
                <div class="fact">
                  <span class="eyebrow">{{ 'cashierProfile.openedAt' | t }}</span>
                  <strong>{{ fmt.dateTime(session().openedAt) }}</strong>
                </div>
                <div class="fact">
                  <span class="eyebrow">{{ 'cashierProfile.terminalShift' | t }}</span>
                  <strong>{{ session().terminal }} · {{ session().shift }}</strong>
                </div>
                <div class="fact">
                  <span class="eyebrow">{{ 'cashierProfile.initialCash' | t }}</span>
                  <strong>{{ fmt.money(session().initialCash, 'USD', true) }}</strong>
                </div>
                <div class="fact dark">
                  <span class="eyebrow">{{ 'cashierProfile.theoretical' | t }}</span>
                  <strong class="yellow">{{ fmt.money(theoretical(), 'USD', true) }}</strong>
                </div>
              </div>

              <div class="shift-moves">
                <span><span class="material-symbols-rounded icon-sm inflow">arrow_downward</span>{{ 'cashierProfile.inflow' | t }} <strong>+{{ fmt.money(session().inflow, 'USD', true) }}</strong> ({{ session().inflowCount }})</span>
                <span><span class="material-symbols-rounded icon-sm outflow">arrow_upward</span>{{ 'cashierProfile.outflow' | t }} <strong>-{{ fmt.money(session().outflow, 'USD', true) }}</strong> ({{ session().outflowCount }})</span>
              </div>

              <a routerLink="/cajero/arqueo" class="btn btn-soft btn-block">
                <span class="material-symbols-rounded">calculate</span>
                {{ 'cashierProfile.goArqueo' | t }}
              </a>
            </section>

            <section class="card activity-card">
              <h2 class="title-xl card-head">{{ 'cashierProfile.activityTitle' | t }}</h2>
              <div class="stats">
                <div class="stat">
                  <span class="stat-icon material-symbols-rounded">south_west</span>
                  <strong>{{ payoutsCount() }}</strong>
                  <span class="stat-label">{{ 'cashierProfile.payoutsSettled' | t }}</span>
                  <span class="stat-sub">{{ fmt.money(payoutsUsd(), 'USD', true) }}</span>
                </div>
                <div class="stat">
                  <span class="stat-icon material-symbols-rounded">north_east</span>
                  <strong>{{ sendsCount() }}</strong>
                  <span class="stat-label">{{ 'cashierProfile.sendsIssued' | t }}</span>
                  <span class="stat-sub">{{ fmt.money(sendsUsd(), 'USD', true) }}</span>
                </div>
                <div class="stat">
                  <span class="stat-icon material-symbols-rounded">payments</span>
                  <strong>{{ fmt.money(session().inflow, 'USD', true) }}</strong>
                  <span class="stat-label">{{ 'cashierProfile.cashHandled' | t }}</span>
                  <span class="stat-sub">{{ 'cashierProfile.cashHandledSub' | t }}</span>
                </div>
              </div>
            </section>
          </div>

          <div class="col">
            <section class="card prefs-card">
              <h2 class="title-xl card-head">{{ 'cashierProfile.prefsTitle' | t }}</h2>

              <div class="pref-row">
                <span class="pref-icon material-symbols-rounded">translate</span>
                <div class="grow">
                  <strong>{{ 'cashierProfile.language' | t }}</strong>
                  <span class="small muted">{{ 'cashierProfile.languageSub' | t }}</span>
                </div>
                <div class="seg" role="group" [attr.aria-label]="'cashierProfile.language' | t">
                  <button type="button" [class.active]="i18n.lang() === 'es'" (click)="setLang('es')">{{ 'cashierProfile.spanish' | t }}</button>
                  <button type="button" [class.active]="i18n.lang() === 'en'" (click)="setLang('en')">{{ 'cashierProfile.english' | t }}</button>
                </div>
              </div>

              <div class="pref-row">
                <span class="pref-icon material-symbols-rounded">notifications</span>
                <div class="grow">
                  <strong>{{ 'cashierProfile.notifications' | t }}</strong>
                  <span class="small muted">{{ 'cashierProfile.notificationsSub' | t }}</span>
                </div>
                <button
                  type="button"
                  class="switch"
                  role="switch"
                  [attr.aria-checked]="u.notificationsEnabled"
                  [attr.aria-label]="'cashierProfile.notifications' | t"
                  [class.on]="u.notificationsEnabled"
                  (click)="toggleNotifications()"
                >
                  <span></span>
                </button>
              </div>

              <p class="pref-note">
                <span class="material-symbols-rounded icon-sm">verified_user</span>
                {{ 'cashierProfile.securityNote' | t }}
              </p>
            </section>

            <section class="card session-card">
              <h2 class="title-xl card-head">{{ 'cashierProfile.sessionTitle' | t }}</h2>
              <p class="small muted" style="margin-bottom: 14px">{{ 'cashierProfile.sessionText' | t }}</p>
              <button type="button" class="btn btn-soft btn-block" (click)="askLogout.set(true)">
                <span class="material-symbols-rounded">logout</span>
                {{ 'profile.logout' | t }}
              </button>
              <button type="button" class="btn-link small reset-link" (click)="askReset.set(true)">
                {{ 'profile.resetDemo' | t }}
              </button>
              <p class="small muted version">{{ 'cashierProfile.version' | t }}</p>
            </section>
          </div>
        </div>
      }
    </div>

    @if (askLogout()) {
      <div class="modal-backdrop" style="z-index: 1100" (click)="askLogout.set(false)">
        <div class="modal-panel" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <h2 class="title-xl">{{ 'profile.logoutTitle' | t }}</h2>
          <p class="muted" style="margin: 10px 0 18px">{{ 'profile.logoutText' | t }}</p>
          <div class="row wrap" style="justify-content: flex-end">
            <button type="button" class="btn btn-soft" (click)="askLogout.set(false)">{{ 'common.cancel' | t }}</button>
            <button type="button" class="btn btn-dark" (click)="logout()">{{ 'profile.logout' | t }}</button>
          </div>
        </div>
      </div>
    }

    @if (askReset()) {
      <div class="modal-backdrop" style="z-index: 1100" (click)="askReset.set(false)">
        <div class="modal-panel" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <h2 class="title-xl">{{ 'profile.resetTitle' | t }}</h2>
          <p class="muted" style="margin: 10px 0 18px">{{ 'profile.resetText' | t }}</p>
          <div class="row wrap" style="justify-content: flex-end">
            <button type="button" class="btn btn-soft" (click)="askReset.set(false)">{{ 'common.cancel' | t }}</button>
            <button type="button" class="btn btn-danger" (click)="resetDemo()">{{ 'profile.resetConfirm' | t }}</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .badge .dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: currentColor;
      display: inline-block;
    }
    .hero-card {
      display: flex;
      align-items: center;
      gap: 22px;
      background: linear-gradient(120deg, #fff 55%, #fff7c2 100%);
      border-radius: 28px;
      padding: 24px;
      box-shadow: var(--wu-shadow);
      margin-bottom: 18px;
      flex-wrap: wrap;
    }
    .avatar-wrap {
      width: 88px;
      height: 88px;
      border-radius: 50%;
      padding: 4px;
      background: var(--wu-yellow);
      flex-shrink: 0;
    }
    .avatar-fallback {
      width: 100%;
      height: 100%;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--wu-dark);
      color: var(--wu-yellow);
      font-size: 1.7rem;
      font-weight: 800;
      letter-spacing: -0.03em;
    }
    .hero-info {
      flex: 1;
      min-width: 220px;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
    }
    .hero-info h2 {
      font-size: clamp(1.3rem, 2vw, 1.65rem);
      font-weight: 800;
      letter-spacing: -0.03em;
      line-height: 1.15;
    }
    .hero-chips,
    .hero-contacts {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 14px;
      align-items: center;
    }
    .chip-static {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: rgba(255, 255, 255, 0.85);
      border: 1px solid var(--wu-border);
      border-radius: 999px;
      padding: 5px 11px;
      font-size: 0.76rem;
      font-weight: 600;
      color: var(--wu-muted);
    }
    .chip-static strong {
      color: var(--wu-ink);
    }
    .hero-contacts {
      font-size: 0.8rem;
      color: var(--wu-muted);
      font-weight: 600;
    }
    .hero-contacts span {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      word-break: break-word;
    }
    .profile-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
      gap: 18px;
      align-items: start;
    }
    .col {
      display: flex;
      flex-direction: column;
      gap: 18px;
      min-width: 0;
    }
    .card-head {
      margin-bottom: 14px;
    }
    .shift-card,
    .activity-card,
    .prefs-card,
    .session-card {
      border-radius: 26px;
      padding: 24px;
    }
    .fact-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
      margin-bottom: 12px;
    }
    .fact {
      background: var(--wu-lavender);
      border-radius: 16px;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
    }
    .fact strong {
      font-size: 0.92rem;
      font-weight: 800;
      letter-spacing: -0.01em;
      font-variant-numeric: tabular-nums;
    }
    .fact.dark {
      background: var(--wu-dark);
      color: #fff;
    }
    .fact.dark .eyebrow {
      color: #c9c8d2;
    }
    .fact.dark strong.yellow {
      color: var(--wu-yellow);
    }
    .shift-moves {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 14px;
      font-size: 0.82rem;
      color: var(--wu-muted);
    }
    .shift-moves span {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .shift-moves strong {
      color: var(--wu-ink);
      font-variant-numeric: tabular-nums;
    }
    .shift-moves .inflow {
      color: #0f8a52;
    }
    .shift-moves .outflow {
      color: var(--wu-red);
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px;
    }
    .stat {
      background: var(--wu-lavender);
      border-radius: 18px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
    }
    .stat-icon {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: #fff;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 17px;
      margin-bottom: 4px;
    }
    .stat strong {
      font-size: 1.15rem;
      font-weight: 800;
      letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums;
      line-height: 1.2;
    }
    .stat-label {
      font-size: 0.74rem;
      font-weight: 700;
      color: var(--wu-ink);
      line-height: 1.25;
    }
    .stat-sub {
      font-size: 0.68rem;
      color: var(--wu-muted);
      font-weight: 600;
    }
    .pref-row {
      display: flex;
      align-items: center;
      gap: 12px;
      background: var(--wu-lavender);
      border-radius: 18px;
      padding: 12px 14px;
      margin-bottom: 10px;
    }
    .pref-row strong {
      display: block;
      font-size: 0.86rem;
      font-weight: 800;
      letter-spacing: -0.01em;
    }
    .pref-icon {
      width: 38px;
      height: 38px;
      border-radius: 50%;
      background: var(--wu-yellow);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 19px;
      flex-shrink: 0;
    }
    .seg {
      display: inline-flex;
      background: #fff;
      border-radius: 999px;
      padding: 3px;
      gap: 2px;
      flex-shrink: 0;
    }
    .seg button {
      border: none;
      background: transparent;
      border-radius: 999px;
      padding: 6px 11px;
      font-size: 0.72rem;
      font-weight: 800;
      color: var(--wu-muted);
    }
    .seg button.active {
      background: var(--wu-dark);
      color: var(--wu-yellow);
    }
    .switch {
      width: 48px;
      height: 28px;
      border-radius: 999px;
      border: none;
      background: #d7d3e2;
      padding: 3px;
      display: inline-flex;
      align-items: center;
      flex-shrink: 0;
      transition: background-color 0.18s ease;
    }
    .switch span {
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: #fff;
      transition: transform 0.18s ease;
      box-shadow: 0 2px 5px rgba(0, 0, 0, 0.16);
    }
    .switch.on {
      background: var(--wu-dark);
    }
    .switch.on span {
      transform: translateX(20px);
      background: var(--wu-yellow);
    }
    .pref-note {
      display: flex;
      align-items: flex-start;
      gap: 6px;
      font-size: 0.74rem;
      color: var(--wu-muted);
      background: var(--wu-green-soft);
      border-radius: 14px;
      padding: 10px 12px;
      margin-top: 12px;
      line-height: 1.35;
    }
    .pref-note .material-symbols-rounded {
      color: #0f8a52;
      margin-top: 1px;
    }
    .reset-link {
      display: block;
      margin: 10px auto 0;
      text-align: center;
    }
    .version {
      text-align: center;
      margin-top: 14px;
      font-size: 0.7rem;
    }
    @media (max-width: 980px) {
      .profile-grid {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 600px) {
      .hero-card {
        padding: 18px;
        gap: 16px;
      }
      .avatar-wrap {
        width: 72px;
        height: 72px;
      }
      .shift-card,
      .activity-card,
      .prefs-card,
      .session-card {
        padding: 18px 16px;
      }
      .stats {
        grid-template-columns: 1fr;
      }
      .fact-grid {
        grid-template-columns: 1fr;
      }
      .pref-row {
        flex-wrap: wrap;
      }
    }
  `,
})
export class CashierProfilePage {
  private readonly auth = inject(AuthService);
  private readonly transfer = inject(TransferService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  readonly i18n = inject(I18nService);
  readonly fmt = inject(FormatService);

  readonly user = this.auth.currentUser;
  readonly session = this.transfer.cashSession;
  readonly theoretical = this.transfer.theoreticalCash;
  readonly askLogout = signal(false);
  readonly askReset = signal(false);

  readonly payouts = computed(() => {
    const id = this.user()?.id;
    return this.transfer.transactions().filter((t) => t.payout && t.payout.agentId === id);
  });
  readonly payoutsCount = computed(() => this.payouts().length);
  readonly payoutsUsd = computed(() =>
    this.payouts().reduce((sum, t) => sum + convertToUsd(t.payout!.paidAmount, t.payout!.paidCurrency), 0),
  );

  readonly sends = computed(() => this.transfer.transactions().filter((t) => t.channel === 'agent'));
  readonly sendsCount = computed(() => this.sends().length);
  readonly sendsUsd = computed(() =>
    this.sends().reduce((sum, t) => sum + convertToUsd(t.amountOrigin, t.senderCurrency), 0),
  );

  setLang(lang: 'es' | 'en'): void {
    if (this.i18n.lang() === lang) return;
    this.i18n.setLang(lang);
    this.auth.updatePreferences({ preferredLanguage: lang });
    this.toast.success(this.i18n.t('cashierProfile.langChanged'));
  }

  toggleNotifications(): void {
    const u = this.user();
    if (!u) return;
    const next = !u.notificationsEnabled;
    this.auth.updatePreferences({ notificationsEnabled: next });
    this.toast.success(
      this.i18n.t(next ? 'cashierProfile.notifEnabled' : 'cashierProfile.notifDisabled'),
    );
  }

  logout(): void {
    this.auth.logout();
    this.askLogout.set(false);
    this.router.navigateByUrl('/login');
  }

  resetDemo(): void {
    this.auth.resetDemo();
    this.askReset.set(false);
    this.toast.info(this.i18n.t('profile.demoReset'));
    this.router.navigateByUrl('/login');
  }
}
