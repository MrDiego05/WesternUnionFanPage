import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../core/i18n/t.pipe';
import { I18nService } from '../../core/i18n/i18n.service';
import { AuthService } from '../../core/services/auth.service';
import { TransferService } from '../../core/services/transfer.service';
import { PdfService } from '../../core/services/pdf.service';
import { FxService } from '../../core/services/fx.service';
import { ToastService } from '../../core/services/toast.service';
import { FormatService } from '../../core/format.service';
import { convertToUsd } from '../../core/currency';
import { Transaction } from '../../core/models';
import { StatusBadge } from '../../shared/status-badge';

const DAILY_AML_LIMIT = 50000;

@Component({
  selector: 'app-cashier-home-page',
  imports: [RouterLink, TranslatePipe, StatusBadge],
  template: `
    <div class="page">
      <div class="page-head cash-head">
        <div class="title-wrap">
          <span class="title-bar" aria-hidden="true"></span>
          <h1 class="page-title">{{ 'cashier.title' | t }}</h1>
        </div>
        <a routerLink="/cajero/envio" class="btn btn-yellow">
          <span class="material-symbols-rounded">add_circle</span>
          {{ 'cashier.newTx' | t }}
        </a>
      </div>

      <section class="metrics" [attr.aria-label]="'cashier.metricsLabel' | t">
        <div class="metric-card dark">
          <div class="m-top">
            <span class="m-label">{{ 'cashier.cashDrawer' | t }}</span>
            <span class="m-icon yellow material-symbols-rounded">payments</span>
          </div>
          <strong class="yellow">{{ fmt.money(theoretical(), 'USD', true) }}</strong>
          <span class="m-sub">{{ 'cashier.cashDrawerSub' | t }}</span>
          <div class="bar"><span [style.width.%]="drawerPct()"></span></div>
        </div>

        <div class="metric-card">
          <div class="m-top">
            <span class="m-label">{{ 'cashier.payoutsToday' | t }}</span>
            <span class="m-icon material-symbols-rounded">south_west</span>
          </div>
          <strong>{{ fmt.money(payoutsUsd(), 'USD', true) }}</strong>
          <span class="m-sub dark-text">{{ 'cashier.settledCount' | t: { count: payoutsCount() } }}</span>
          <span class="m-sub">{{ 'cashier.avgTicket' | t: { amount: fmt.money(payoutsAvg(), 'USD', true) } }}</span>
        </div>

        <div class="metric-card">
          <div class="m-top">
            <span class="m-label">{{ 'cashier.sendsToday' | t }}</span>
            <span class="m-icon material-symbols-rounded">north_east</span>
          </div>
          <strong>{{ fmt.money(session().inflow, 'USD', true) }}</strong>
          <span class="m-sub dark-text">{{ 'cashier.authorizedOrders' | t: { count: session().inflowCount } }}</span>
          <span class="m-sub">{{ 'cashier.avgTicket' | t: { amount: fmt.money(sessionAvg(), 'USD', true) } }}</span>
        </div>

        <div class="metric-card lavender">
          <div class="m-top">
            <span class="m-label">{{ 'cashier.remainingLimit' | t }}</span>
            <span class="m-icon white material-symbols-rounded">speed</span>
          </div>
          <strong>{{ fmt.money(remainingLimit(), 'USD', true) }}</strong>
          <span class="m-sub dark-text">{{ 'cashier.dailyCeiling' | t: { amount: fmt.money(limit, 'USD', true) } }}</span>
          <div class="bar dark-bar"><span [style.width.%]="limitUsedPct()"></span></div>
        </div>
      </section>

      <section class="quick-actions" [attr.aria-label]="'cashier.quickActions' | t">
        <a routerLink="/cajero/cobro" class="quick yellow">
          <span class="q-icon dark material-symbols-rounded">download</span>
          <span class="q-copy">
            <strong>{{ 'cashier.qPayout' | t }}</strong>
            <small>{{ 'cashier.qPayoutSub' | t }}</small>
          </span>
          <span class="material-symbols-rounded q-arrow">arrow_forward</span>
        </a>
        <a routerLink="/cajero/envio" class="quick dark">
          <span class="q-icon yellow material-symbols-rounded">currency_exchange</span>
          <span class="q-copy">
            <strong>{{ 'cashier.qSend' | t }}</strong>
            <small>{{ 'cashier.qSendSub' | t }}</small>
          </span>
          <span class="material-symbols-rounded q-arrow">arrow_forward</span>
        </a>
        <a routerLink="/cajero/arqueo" class="quick soft">
          <span class="q-icon white material-symbols-rounded">calculate</span>
          <span class="q-copy">
            <strong>{{ 'cashier.qClose' | t }}</strong>
            <small>{{ 'cashier.qCloseSub' | t }}</small>
          </span>
          <span class="material-symbols-rounded q-arrow">arrow_forward</span>
        </a>
      </section>

      @if (alertTx(); as tx) {
        <section class="alert-banner" role="alert">
          <span class="alert-icon material-symbols-rounded">gpp_maybe</span>
          <div class="grow">
            <strong>{{ 'cashier.alertTitle' | t: { mtcn: fmt.formatMtcn(tx.mtcn) } }}</strong>
            <p class="small">
              @if (tx.complianceReason) {
                {{ tx.complianceReason }}
              } @else {
                {{ 'cashier.alertText' | t }}
              }
            </p>
          </div>
          @if (alerts().length > 1) {
            <span class="badge badge-red">+{{ alerts().length - 1 }}</span>
          }
          <button type="button" class="btn btn-danger btn-sm" (click)="openAlert(tx)">
            {{ 'cashier.reviewCase' | t }}
          </button>
        </section>
      }

      <section class="tx-section">
        <div class="row-between tx-head">
          <div class="row wrap">
            <h2 class="title-xl">{{ 'cashier.latestTitle' | t }}</h2>
            <span class="badge badge-soft">{{ 'cashier.today' | t }}</span>
          </div>
          <div class="row">
            <button type="button" class="btn btn-soft btn-sm" (click)="refresh()">
              <span class="material-symbols-rounded icon-sm">refresh</span>{{ 'cashier.refresh' | t }}
            </button>
          </div>
        </div>

        <div class="tx-table-card">
          <div class="tx-scroll">
            <table class="tx-table">
              <thead>
                <tr>
                  <th>{{ 'cashier.colMtcn' | t }}</th>
                  <th>{{ 'cashier.colType' | t }}</th>
                  <th>{{ 'cashier.colParty' | t }}</th>
                  <th class="num">{{ 'cashier.colAmount' | t }}</th>
                  <th>{{ 'cashier.colTime' | t }}</th>
                  <th>{{ 'cashier.colStatus' | t }}</th>
                  <th class="center">{{ 'cashier.colReceipt' | t }}</th>
                </tr>
              </thead>
              <tbody>
                @for (tx of latest(); track tx.id) {
                  <tr>
                    <td class="mono nowrap"><strong>{{ fmt.formatMtcnHyphen(tx.mtcn) }}</strong></td>
                    <td>
                      <span class="type-chip">
                        <span class="material-symbols-rounded icon-sm">{{ isSend(tx) ? 'north_east' : 'south_west' }}</span>
                        {{ (isSend(tx) ? 'cashier.typeSend' : 'cashier.typePayout') | t }}
                      </span>
                    </td>
                    <td>
                      <strong class="party-name">{{ partyName(tx) }}</strong>
                      <div class="small muted">{{ partySub(tx) }}</div>
                    </td>
                    <td class="num mono">
                      <strong>{{ txAmount(tx) }}</strong>
                    </td>
                    <td class="mono nowrap">{{ fmt.time(tx.createdAt) }}</td>
                    <td><app-status-badge [status]="tx.status" /></td>
                    <td class="center">
                      <button type="button" class="icon-btn soft" (click)="downloadPdf(tx)" [attr.aria-label]="'cashier.printReceipt' | t">
                        <span class="material-symbols-rounded icon-sm">print</span>
                      </button>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="7" class="small muted" style="text-align: center; padding: 26px">{{ 'cashier.noTx' | t }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <div class="tx-foot small muted">
            <span>{{ 'cashier.showing' | t: { shown: latest().length, total: totalTx() } }}</span>
            <span class="row" style="gap: 6px"><span class="material-symbols-rounded icon-sm">lock</span>{{ 'cashier.shiftOpen' | t }} · {{ session().terminal }} · {{ session().shift }}</span>
          </div>
        </div>
      </section>
    </div>

    @if (alertOpen(); as tx) {
      <div class="modal-backdrop" style="z-index: 1100" (click)="alertOpen.set(null)">
        <div class="modal-panel" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="row-between" style="margin-bottom: 10px">
            <div>
              <span class="eyebrow">{{ 'cashier.alertModalEyebrow' | t }}</span>
              <h2 class="title-xl">{{ fmt.formatMtcn(tx.mtcn) }}</h2>
            </div>
            <button type="button" class="icon-btn" (click)="alertOpen.set(null)" [attr.aria-label]="'common.close' | t">
              <span class="material-symbols-rounded">close</span>
            </button>
          </div>
          <div class="row wrap" style="margin-bottom: 12px">
            <app-status-badge [status]="tx.status" />
            @for (flag of tx.amlFlags ?? []; track flag) {
              <span class="badge badge-red">{{ flag }}</span>
            }
          </div>
          <div class="alert-facts">
            <div><span class="eyebrow">{{ 'cashier.alertSender' | t }}</span><strong>{{ tx.senderName }}</strong></div>
            <div><span class="eyebrow">{{ 'cashier.alertBeneficiary' | t }}</span><strong>{{ tx.beneficiaryName }}</strong></div>
            <div><span class="eyebrow">{{ 'cashier.alertAmount' | t }}</span><strong>{{ fmt.money(tx.totalPaid, tx.senderCurrency, true) }}</strong></div>
            <div><span class="eyebrow">{{ 'cashier.alertCreated' | t }}</span><strong>{{ fmt.dateTime(tx.createdAt) }}</strong></div>
          </div>
          @if (tx.complianceReason) {
            <p class="alert-reason small"><span class="material-symbols-rounded icon-sm">policy</span>{{ tx.complianceReason }}</p>
          }
          <p class="small muted" style="margin: 12px 0 16px">{{ 'cashier.alertModalNote' | t }}</p>
          <div class="row wrap" style="justify-content: flex-end">
            <a routerLink="/cajero/cobro" class="btn btn-soft" (click)="alertOpen.set(null)">
              <span class="material-symbols-rounded">search</span>{{ 'cashier.alertGoPayout' | t }}
            </a>
            <button type="button" class="btn btn-dark" (click)="alertOpen.set(null)">{{ 'cashier.understood' | t }}</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .cash-head {
      align-items: center;
    }
    .title-wrap {
      display: flex;
      align-items: center;
      gap: 14px;
      min-width: 0;
    }
    .title-bar {
      width: 8px;
      height: 38px;
      border-radius: 999px;
      background: var(--wu-yellow);
      flex-shrink: 0;
    }
    .metrics {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 14px;
      margin-bottom: 18px;
    }
    .metric-card {
      background: #fff;
      border-radius: 24px;
      padding: 18px 20px;
      box-shadow: var(--wu-shadow-soft);
      display: flex;
      flex-direction: column;
      gap: 5px;
      min-height: 150px;
    }
    .metric-card.dark {
      background: var(--wu-dark);
      color: #fff;
    }
    .metric-card.lavender {
      background: var(--wu-lavender);
      box-shadow: none;
    }
    .m-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .m-label {
      font-size: 0.66rem;
      font-weight: 800;
      letter-spacing: 0.07em;
      text-transform: uppercase;
      color: var(--wu-muted);
    }
    .metric-card.dark .m-label {
      color: #d5d4dd;
    }
    .m-icon {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      background: var(--wu-lavender);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
      flex-shrink: 0;
    }
    .m-icon.yellow {
      background: rgba(255, 216, 0, 0.18);
      color: var(--wu-yellow);
    }
    .m-icon.white {
      background: #fff;
    }
    .metric-card strong {
      font-size: clamp(1.45rem, 2.4vw, 1.95rem);
      font-weight: 800;
      letter-spacing: -0.03em;
      line-height: 1.15;
      font-variant-numeric: tabular-nums;
    }
    .metric-card strong.yellow {
      color: var(--wu-yellow);
    }
    .m-sub {
      font-size: 0.76rem;
      color: var(--wu-muted);
      font-weight: 600;
    }
    .m-sub.dark-text {
      color: var(--wu-ink);
      font-weight: 700;
    }
    .metric-card.dark .m-sub {
      color: #c9c8d2;
    }
    .m-sub + .m-sub {
      margin-top: -2px;
    }
    .bar {
      height: 6px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.14);
      overflow: hidden;
      margin-top: auto;
    }
    .bar span {
      display: block;
      height: 100%;
      border-radius: 999px;
      background: var(--wu-yellow);
      transition: width 0.3s ease;
    }
    .bar.dark-bar {
      background: #e3ddf0;
    }
    .bar.dark-bar span {
      background: #1c1c21;
    }
    .quick-actions {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px;
      margin-bottom: 18px;
    }
    .quick {
      display: flex;
      align-items: center;
      gap: 14px;
      border-radius: 999px;
      padding: 14px 24px 14px 16px;
      min-height: 76px;
      transition: transform 0.15s ease, filter 0.15s ease;
    }
    .quick:hover {
      transform: translateY(-2px);
    }
    .quick.yellow {
      background: var(--wu-yellow);
      color: var(--wu-black);
    }
    .quick.dark {
      background: #1c1c21;
      color: #fff;
    }
    .quick.soft {
      background: var(--wu-lavender-2);
      color: var(--wu-ink);
    }
    .q-icon {
      width: 46px;
      height: 46px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .q-icon.dark {
      background: #1c1c21;
      color: var(--wu-yellow);
    }
    .q-icon.yellow {
      background: var(--wu-yellow);
      color: #111;
    }
    .q-icon.white {
      background: #fff;
    }
    .q-copy {
      display: flex;
      flex-direction: column;
      gap: 2px;
      flex: 1;
      min-width: 0;
    }
    .q-copy strong {
      font-size: 0.92rem;
      font-weight: 800;
      letter-spacing: -0.01em;
    }
    .q-copy small {
      font-size: 0.72rem;
      opacity: 0.78;
      font-weight: 600;
    }
    .q-arrow {
      flex-shrink: 0;
    }
    .alert-banner {
      display: flex;
      align-items: center;
      gap: 14px;
      flex-wrap: wrap;
      background: #fdeeec;
      border-radius: 22px;
      padding: 14px 18px;
      margin-bottom: 20px;
      color: #8f1d14;
    }
    .alert-banner strong {
      font-size: 0.88rem;
      display: block;
    }
    .alert-banner p {
      color: #a13a32;
      margin-top: 2px;
    }
    .alert-icon {
      width: 42px;
      height: 42px;
      border-radius: 50%;
      background: #fff;
      color: var(--wu-red);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .tx-head {
      margin-bottom: 12px;
      flex-wrap: wrap;
    }
    .tx-table-card {
      background: #fff;
      border-radius: 24px;
      box-shadow: var(--wu-shadow);
      overflow: hidden;
    }
    .tx-scroll {
      overflow-x: auto;
    }
    .tx-table {
      width: 100%;
      border-collapse: collapse;
      min-width: 860px;
      font-size: 0.84rem;
    }
    .tx-table th {
      text-align: left;
      font-size: 0.64rem;
      letter-spacing: 0.07em;
      text-transform: uppercase;
      color: var(--wu-muted);
      padding: 14px 16px 10px;
      white-space: nowrap;
    }
    .tx-table th.num,
    .tx-table td.num {
      text-align: right;
    }
    .tx-table th.center,
    .tx-table td.center {
      text-align: center;
    }
    .tx-table td {
      padding: 12px 16px;
      border-top: 1px solid var(--wu-border);
      vertical-align: middle;
    }
    .mono {
      font-variant-numeric: tabular-nums;
    }
    .nowrap {
      white-space: nowrap;
    }
    .type-chip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: var(--wu-lavender);
      border-radius: 999px;
      padding: 5px 11px;
      font-size: 0.72rem;
      font-weight: 700;
      white-space: nowrap;
    }
    .party-name {
      font-size: 0.86rem;
    }
    .tx-foot {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      padding: 22px 16px 12px;
      background: var(--wu-lavender);
    }
    .alert-facts {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    .alert-facts > div {
      background: var(--wu-lavender);
      border-radius: 14px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .alert-facts strong {
      font-size: 0.88rem;
    }
    .alert-reason {
      display: flex;
      align-items: flex-start;
      gap: 6px;
      background: #fdeeec;
      color: #8f1d14;
      border-radius: 12px;
      padding: 10px 12px;
      margin-top: 12px;
    }
    @media (max-width: 1050px) {
      .metrics {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .quick-actions {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 560px) {
      .metrics {
        grid-template-columns: 1fr;
      }
      .metric-card {
        min-height: 128px;
      }
      .alert-facts {
        grid-template-columns: 1fr;
      }
      .alert-banner .btn {
        width: 100%;
      }
    }
  `,
})
export class CashierHomePage {
  private readonly auth = inject(AuthService);
  private readonly transfer = inject(TransferService);
  private readonly pdf = inject(PdfService);
  private readonly fx = inject(FxService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  readonly fmt = inject(FormatService);

  readonly limit = DAILY_AML_LIMIT;
  readonly session = this.transfer.cashSession;
  readonly theoretical = this.transfer.theoreticalCash;
  readonly alerts = this.transfer.complianceQueue;
  readonly alertTx = computed(() => this.alerts()[0] ?? null);
  readonly alertOpen = signal<Transaction | null>(null);
  readonly user = this.auth.currentUser;

  private isToday(iso?: string): boolean {
    if (!iso) return false;
    const d = new Date(iso);
    const now = new Date();
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  }

  readonly payouts = computed(() =>
    this.transfer.transactions().filter((t) => t.payout && this.isToday(t.payout.paidAt)),
  );

  readonly payoutsCount = computed(() => this.payouts().length);
  readonly payoutsUsd = computed(() =>
    this.payouts().reduce((sum, t) => sum + convertToUsd(t.payout!.paidAmount, t.payout!.paidCurrency), 0),
  );
  readonly payoutsAvg = computed(() => (this.payoutsCount() ? this.payoutsUsd() / this.payoutsCount() : 0));

  readonly sessionAvg = computed(() =>
    this.session().inflowCount ? this.session().inflow / this.session().inflowCount : 0,
  );

  readonly usedLimitUsd = computed(() =>
    this.transfer
      .transactions()
      .filter((t) => t.direction === 'out' && t.status !== 'CANCELADO' && this.isToday(t.createdAt))
      .reduce((sum, t) => sum + convertToUsd(t.totalPaid, t.senderCurrency), 0),
  );
  readonly remainingLimit = computed(() => Math.max(0, this.limit - this.usedLimitUsd()));
  readonly limitUsedPct = computed(() => Math.min(100, Math.round((this.usedLimitUsd() / this.limit) * 100)));
  readonly drawerPct = computed(() =>
    Math.min(100, Math.round((this.theoretical() / this.limit) * 100)),
  );

  readonly latest = computed(() => this.transfer.latestTransactions(6));
  readonly totalTx = computed(() => this.transfer.transactions().length);

  private tr(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t(key, params);
  }

  openAlert(tx: Transaction): void {
    this.alertOpen.set(tx);
  }

  refresh(): void {
    this.fx.refreshRates();
    this.toast.success(this.tr('cashier.refreshed'));
  }

  async downloadPdf(tx: Transaction): Promise<void> {
    await this.pdf.downloadReceipt(tx);
    this.toast.success(this.tr('cashier.pdfReady'));
  }

  isSend(tx: Transaction): boolean {
    if (tx.channel === 'agent') return true;
    if (tx.direction === 'in') return false;
    if (tx.status === 'EN_REVISION_KYC' || tx.status === 'EN_REVISION_CUMPLIMIENTO') return true;
    if (tx.senderId) return true;
    return false;
  }

  partyName(tx: Transaction): string {
    return this.isSend(tx) ? tx.beneficiaryName : tx.beneficiaryName;
  }

  partySub(tx: Transaction): string {
    if (this.isSend(tx)) {
      const place = tx.beneficiaryCity ? `${tx.beneficiaryCity}, ` : '';
      return this.tr('cashier.towards', {
        place: `${place}${this.fmt.country(tx.beneficiaryCountry)} (${tx.beneficiaryCurrency})`,
      });
    }
    return this.tr('cashier.from', {
      place: `${this.fmt.country(tx.senderCountry)} (${tx.senderCurrency})`,
    });
  }

  txAmount(tx: Transaction): string {
    return this.isSend(tx)
      ? this.fmt.money(tx.amountOrigin, tx.senderCurrency, true)
      : this.fmt.money(tx.amountDest, tx.beneficiaryCurrency, true);
  }
}
