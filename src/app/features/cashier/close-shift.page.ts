import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '../../core/i18n/t.pipe';
import { I18nService } from '../../core/i18n/i18n.service';
import { AuthService } from '../../core/services/auth.service';
import { TransferService } from '../../core/services/transfer.service';
import { PdfService } from '../../core/services/pdf.service';
import { ToastService } from '../../core/services/toast.service';
import { FormatService } from '../../core/format.service';

interface DenomRow {
  value: number;
  labelKey: string;
}

@Component({
  selector: 'app-close-shift-page',
  imports: [FormsModule, TranslatePipe],
  template: `
    <div class="page">
      <div class="page-head close-head">
        <div>
          <h1 class="page-title">{{ 'close.title' | t }}</h1>
          <p class="page-subtitle close-sub">
            <span>{{ 'close.cashier' | t }}: <strong>{{ session().cashierName }}</strong></span>
            <span class="sep" aria-hidden="true">•</span>
            <span>{{ 'close.turn' | t }} {{ session().shift }}</span>
            <span class="sep" aria-hidden="true">•</span>
            <span>{{ session().terminal }}</span>
            <span class="sep" aria-hidden="true">•</span>
            <span>{{ fmt.date(session().openedAt) }}</span>
          </p>
        </div>
        <button type="button" class="btn btn-soft" (click)="printActa()">
          <span class="material-symbols-rounded">print</span>
          {{ 'close.printActa' | t }}
        </button>
      </div>

      @if (session().closed) {
        <div class="closed-banner" role="status">
          <span class="material-symbols-rounded">lock</span>
          <div class="grow">
            <strong>{{ 'close.closedTitle' | t }}</strong>
            <span class="small">{{ 'close.closedAt' | t: { date: fmt.dateTime(session().closedAt ?? session().openedAt) } }}</span>
          </div>
          <span class="badge" [class]="'badge ' + (diff() === 0 ? 'badge-green' : 'badge-amber')">{{ diffLabel() }}</span>
        </div>
      }

      <section class="metrics" [attr.aria-label]="'close.metricsLabel' | t">
        <div class="metric-card">
          <div class="m-top">
            <span class="m-label">{{ 'close.initialCash' | t }}</span>
            <span class="m-icon material-symbols-rounded">account_balance_wallet</span>
          </div>
          <strong>{{ fmt.money(session().initialCash, 'USD') }}</strong>
          <span class="m-sub">{{ 'close.usdOpening' | t }}</span>
        </div>

        <div class="metric-card">
          <div class="m-top">
            <span class="m-label">{{ 'close.inflow' | t }}</span>
            <span class="m-icon inflow material-symbols-rounded">arrow_downward</span>
          </div>
          <strong class="inflow-text">+{{ fmt.money(session().inflow, 'USD') }}</strong>
          <span class="m-sub">{{ 'close.opsLine' | t: { count: session().inflowCount } }}</span>
        </div>

        <div class="metric-card">
          <div class="m-top">
            <span class="m-label">{{ 'close.outflow' | t }}</span>
            <span class="m-icon material-symbols-rounded">arrow_upward</span>
          </div>
          <strong class="outflow-text">-{{ fmt.money(session().outflow, 'USD') }}</strong>
          <span class="m-sub">{{ 'close.opsLine' | t: { count: session().outflowCount } }}</span>
        </div>

        <div class="metric-card dark">
          <div class="m-top">
            <span class="m-label">{{ 'close.theoretical' | t }}</span>
            <span class="m-icon yellow material-symbols-rounded">savings</span>
          </div>
          <strong class="yellow">{{ fmt.money(theoretical(), 'USD') }}</strong>
          <span class="m-sub">{{ 'close.usdExpected' | t }}</span>
        </div>
      </section>

      <div class="close-grid">
        <section class="card count-card">
          <h2 class="title-xl card-title">{{ 'close.countTitle' | t }}</h2>
          <div class="count-head">
            <span>{{ 'close.denomination' | t }}</span>
            <span class="counted-col">{{ 'close.countedQty' | t }}</span>
            <span class="subtotal-col">{{ 'close.subtotal' | t }}</span>
          </div>

          <div class="denom-list">
            @for (d of denoms; track d.value) {
              <div class="denom-row">
                <div class="denom-label">
                  <span class="chip denom-chip">\${{ d.value }}</span>
                  <span class="denom-name">{{ d.labelKey | t }}</span>
                </div>
                <div class="qty-wrap">
                  <input
                    class="qty-input"
                    type="number"
                    inputmode="numeric"
                    min="0"
                    step="1"
                    [attr.aria-label]="d.labelKey | t"
                    [ngModel]="countFor(d.value)"
                    (ngModelChange)="onCount(d.value, $event)"
                  />
                </div>
                <span class="subtotal">{{ fmt.money(d.value * countFor(d.value), 'USD') }}</span>
              </div>
            }
          </div>

          <div class="units-bar">
            <span>{{ 'close.unitsCounted' | t }}: <strong>{{ units() }}</strong></span>
          </div>
        </section>

        <aside class="card reconcile-card">
          <h2 class="title-xl card-title">{{ 'close.reconcileTitle' | t }}</h2>

          <div class="reconcile-rows">
            <div class="rec-row">
              <span>{{ 'close.countedTotal' | t }}</span>
              <strong>{{ fmt.money(counted(), 'USD', true) }}</strong>
            </div>
            <div class="rec-row">
              <span>{{ 'close.theoreticalSystem' | t }}</span>
              <strong>{{ fmt.money(theoretical(), 'USD', true) }}</strong>
            </div>
            <div class="rec-row diff" [class]="'rec-row diff ' + diffClass()">
              <span class="row diff-label">
                <span class="material-symbols-rounded icon-sm">{{ diff() === 0 ? 'check_circle' : 'warning' }}</span>
                {{ 'close.difference' | t }}
              </span>
              <strong>{{ fmt.moneySigned(diff(), 'USD') }} ({{ diffLabel() }})</strong>
            </div>
          </div>

          @if (!session().closed) {
            <button type="button" class="btn btn-dark btn-block btn-close" (click)="confirmOpen.set(true)">
              <span class="material-symbols-rounded">lock</span>
              {{ 'close.doClose' | t }}
            </button>
          } @else {
            <div class="reopen-box">
              <label class="field-label" for="new-initial">{{ 'close.newInitial' | t }}</label>
              <div class="reopen-row">
                <div class="input-wrap">
                  <span class="input-prefix">$</span>
                  <input
                    id="new-initial"
                    type="number"
                    min="0"
                    step="50"
                    [ngModel]="newInitial()"
                    (ngModelChange)="newInitial.set(+$event || 0)"
                  />
                  <span class="input-suffix">USD</span>
                </div>
                <button type="button" class="btn btn-yellow" (click)="reopen()">
                  <span class="material-symbols-rounded">restart_alt</span>
                  {{ 'close.reopen' | t }}
                </button>
              </div>
              <p class="small muted">{{ 'close.reopenHint' | t }}</p>
            </div>
          }

          <button type="button" class="btn btn-soft btn-block" (click)="printActa()">
            <span class="material-symbols-rounded">receipt_long</span>
            {{ 'close.printActaFull' | t }}
          </button>
        </aside>
      </div>
    </div>

    @if (confirmOpen()) {
      <div class="modal-backdrop" style="z-index: 1100" (click)="confirmOpen.set(false)">
        <div class="modal-panel" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="modal-icon">
            <span class="material-symbols-rounded">lock</span>
          </div>
          <h2 class="title-xl">{{ 'close.confirmTitle' | t }}</h2>
          <p class="muted" style="margin: 10px 0 16px">
            {{ 'close.confirmText' | t: { counted: fmt.money(counted(), 'USD', true), theoretical: fmt.money(theoretical(), 'USD', true), diff: diffLabel() } }}
          </p>
          <div class="confirm-facts">
            <div>
              <span class="eyebrow">{{ 'close.countedTotal' | t }}</span>
              <strong>{{ fmt.money(counted(), 'USD', true) }}</strong>
            </div>
            <div>
              <span class="eyebrow">{{ 'close.theoretical' | t }}</span>
              <strong>{{ fmt.money(theoretical(), 'USD', true) }}</strong>
            </div>
            <div>
              <span class="eyebrow">{{ 'close.difference' | t }}</span>
              <strong>{{ fmt.moneySigned(diff(), 'USD') }}</strong>
            </div>
          </div>
          <p class="small muted" style="margin: 0 0 16px">{{ 'close.confirmIrreversible' | t }}</p>
          <div class="row wrap" style="justify-content: flex-end">
            <button type="button" class="btn btn-soft" (click)="confirmOpen.set(false)">{{ 'common.cancel' | t }}</button>
            <button type="button" class="btn btn-dark" (click)="doClose()">
              <span class="material-symbols-rounded">lock</span>
              {{ 'close.confirmBtn' | t }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .close-head {
      align-items: center;
      flex-wrap: wrap;
    }
    .close-sub {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      margin-top: 6px;
      font-size: 0.86rem;
    }
    .close-sub .sep {
      color: var(--wu-muted-2);
    }
    .closed-banner {
      display: flex;
      align-items: center;
      gap: 12px;
      background: var(--wu-lavender);
      border-radius: 20px;
      padding: 12px 18px;
      margin-bottom: 16px;
      flex-wrap: wrap;
    }
    .closed-banner > .material-symbols-rounded {
      width: 38px;
      height: 38px;
      border-radius: 50%;
      background: var(--wu-dark);
      color: var(--wu-yellow);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 20px;
      flex-shrink: 0;
    }
    .closed-banner strong {
      display: block;
      font-size: 0.9rem;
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
      min-height: 140px;
    }
    .metric-card.dark {
      background: var(--wu-dark);
      color: #fff;
    }
    .m-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .m-label {
      font-size: 0.64rem;
      font-weight: 800;
      letter-spacing: 0.07em;
      text-transform: uppercase;
      color: var(--wu-muted);
    }
    .metric-card.dark .m-label {
      color: #d5d4dd;
    }
    .m-icon {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: var(--wu-lavender);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 17px;
      flex-shrink: 0;
    }
    .m-icon.inflow {
      background: var(--wu-green-soft);
      color: #0f8a52;
    }
    .m-icon.yellow {
      background: rgba(255, 216, 0, 0.18);
      color: var(--wu-yellow);
    }
    .metric-card strong {
      font-size: clamp(1.4rem, 2.3vw, 1.9rem);
      font-weight: 800;
      letter-spacing: -0.03em;
      line-height: 1.15;
      font-variant-numeric: tabular-nums;
    }
    .metric-card strong.yellow {
      color: var(--wu-yellow);
    }
    .inflow-text {
      color: #7a6a00;
    }
    .metric-card.dark strong.yellow {
      color: var(--wu-yellow);
    }
    .m-sub {
      font-size: 0.75rem;
      color: var(--wu-muted);
      font-weight: 600;
    }
    .metric-card.dark .m-sub {
      color: #c9c8d2;
    }
    .close-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
      gap: 18px;
      align-items: start;
    }
    .count-card,
    .reconcile-card {
      border-radius: 26px;
      padding: 24px;
    }
    .card-title {
      margin-bottom: 16px;
    }
    .count-head {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 120px 120px;
      gap: 12px;
      padding: 0 4px 10px;
      font-size: 0.64rem;
      font-weight: 800;
      letter-spacing: 0.07em;
      text-transform: uppercase;
      color: var(--wu-muted);
      border-bottom: 1px solid var(--wu-border);
    }
    .counted-col,
    .subtotal-col {
      text-align: center;
    }
    .subtotal-col {
      text-align: right;
    }
    .denom-list {
      display: flex;
      flex-direction: column;
    }
    .denom-row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 120px 120px;
      gap: 12px;
      align-items: center;
      padding: 11px 4px;
      border-bottom: 1px solid var(--wu-border);
    }
    .denom-row:last-child {
      border-bottom: none;
    }
    .denom-label {
      display: flex;
      align-items: center;
      gap: 12px;
      min-width: 0;
    }
    .denom-chip {
      min-width: 44px;
      justify-content: center;
      background: var(--wu-lavender);
      border: none;
      font-weight: 800;
      font-size: 0.72rem;
      color: var(--wu-muted);
      padding: 5px 8px;
    }
    .denom-name {
      font-size: 0.88rem;
      font-weight: 700;
      letter-spacing: -0.01em;
    }
    .qty-wrap {
      display: flex;
      justify-content: center;
    }
    .qty-input {
      width: 100%;
      max-width: 104px;
      text-align: center;
      border: 1.5px solid transparent;
      background: var(--wu-lavender);
      border-radius: 999px;
      padding: 8px 12px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      transition: border-color 0.15s ease, background-color 0.15s ease;
    }
    .qty-input:focus {
      outline: none;
      background: #fff;
      border-color: var(--wu-ink);
    }
    .subtotal {
      text-align: right;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      font-size: 0.92rem;
    }
    .units-bar {
      margin-top: 16px;
      background: var(--wu-lavender);
      border-radius: 16px;
      padding: 13px 16px;
      font-size: 0.86rem;
      color: var(--wu-muted);
    }
    .units-bar strong {
      color: var(--wu-ink);
      font-weight: 800;
    }
    .reconcile-rows {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 16px;
    }
    .rec-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      background: var(--wu-lavender);
      border-radius: 16px;
      padding: 12px 16px;
      font-size: 0.84rem;
      color: var(--wu-muted);
    }
    .rec-row strong {
      color: var(--wu-ink);
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      text-align: right;
    }
    .rec-row.diff {
      align-items: center;
    }
    .diff-label {
      gap: 6px;
      font-weight: 700;
      color: var(--wu-ink);
    }
    .rec-row.diff.balanced {
      background: var(--wu-green-soft);
    }
    .rec-row.diff.balanced .diff-label,
    .rec-row.diff.balanced strong {
      color: #0f7a49;
    }
    .rec-row.diff.over {
      background: var(--wu-amber-soft);
    }
    .rec-row.diff.over .diff-label,
    .rec-row.diff.over strong {
      color: #8a4b06;
    }
    .rec-row.diff.short {
      background: var(--wu-red-soft);
    }
    .rec-row.diff.short .diff-label,
    .rec-row.diff.short strong {
      color: #a4241a;
    }
    .btn-close {
      background: var(--wu-dark);
      color: var(--wu-yellow);
      font-weight: 800;
      margin-bottom: 10px;
    }
    .btn-close:hover {
      background: #1c1c21;
    }
    .reopen-box {
      background: var(--wu-lavender);
      border-radius: 18px;
      padding: 14px;
      margin-bottom: 12px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .reopen-row {
      display: flex;
      gap: 8px;
      align-items: center;
    }
    .reopen-row .input-wrap {
      flex: 1;
      background: #fff;
    }
    .input-prefix {
      padding-left: 14px;
      font-weight: 700;
      color: var(--wu-muted);
    }
    .input-wrap:has(.input-prefix) input {
      padding-left: 6px;
    }
    .modal-icon {
      width: 52px;
      height: 52px;
      border-radius: 50%;
      background: var(--wu-yellow);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 12px;
    }
    .modal-icon .material-symbols-rounded {
      font-size: 26px;
    }
    .confirm-facts {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      margin-bottom: 14px;
    }
    .confirm-facts > div {
      background: var(--wu-lavender);
      border-radius: 14px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .confirm-facts strong {
      font-size: 0.86rem;
      font-variant-numeric: tabular-nums;
    }
    @media (max-width: 1050px) {
      .metrics {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .close-grid {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 600px) {
      .metrics {
        grid-template-columns: 1fr;
      }
      .metric-card {
        min-height: 118px;
      }
      .count-card,
      .reconcile-card {
        padding: 18px 16px;
      }
      .count-head,
      .denom-row {
        grid-template-columns: minmax(0, 1fr) 78px 86px;
        gap: 8px;
      }
      .denom-name {
        font-size: 0.78rem;
      }
      .subtotal {
        font-size: 0.82rem;
      }
      .denom-chip {
        min-width: 38px;
        padding: 4px 6px;
      }
      .confirm-facts {
        grid-template-columns: 1fr;
      }
      .reopen-row {
        flex-direction: column;
        align-items: stretch;
      }
    }
  `,
})
export class CloseShiftPage {
  private readonly auth = inject(AuthService);
  private readonly transfer = inject(TransferService);
  private readonly pdf = inject(PdfService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  readonly fmt = inject(FormatService);

  readonly session = this.transfer.cashSession;
  readonly theoretical = this.transfer.theoreticalCash;
  readonly counted = computed(() => this.transfer.countedTotal());
  readonly units = computed(() => this.transfer.countedUnits());
  readonly diff = computed(() => Math.round((this.counted() - this.theoretical()) * 100) / 100);
  readonly diffClass = computed(() => (this.diff() === 0 ? 'balanced' : this.diff() > 0 ? 'over' : 'short'));

  readonly denoms: DenomRow[] = [
    { value: 100, labelKey: 'close.denom100' },
    { value: 50, labelKey: 'close.denom50' },
    { value: 20, labelKey: 'close.denom20' },
    { value: 10, labelKey: 'close.denom10' },
    { value: 5, labelKey: 'close.denom5' },
    { value: 1, labelKey: 'close.denom1' },
  ];

  readonly confirmOpen = signal(false);
  readonly newInitial = signal(5000);

  private tr(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t(key, params);
  }

  countFor(value: number): number {
    return Number(this.session().counted[String(value)] ?? 0);
  }

  onCount(value: number, raw: number | string | null): void {
    const parsed = Number(raw);
    this.transfer.updateCountedDenomination(value, Number.isFinite(parsed) && parsed > 0 ? parsed : 0);
  }

  diffLabel(): string {
    const d = this.diff();
    if (Math.abs(d) < 0.005) return this.tr('close.balanced');
    return d > 0 ? this.tr('close.over') : this.tr('close.short');
  }

  async printActa(): Promise<void> {
    await this.pdf.downloadShiftReport(
      this.session(),
      this.theoretical(),
      this.counted(),
      this.units(),
    );
    this.toast.success(this.tr('close.pdfReady'));
  }

  doClose(): void {
    const user = this.auth.currentUser();
    if (!user) return;
    const res = this.transfer.closeShift(user);
    this.confirmOpen.set(false);
    if (res.ok) this.toast.success(this.tr('close.closedToast'));
    else this.toast.error(this.tr('close.errorGeneric'));
  }

  reopen(): void {
    const user = this.auth.currentUser();
    if (!user) return;
    const initial = Math.max(0, Number(this.newInitial()) || 0);
    this.transfer.reopenShift(user, initial);
    this.newInitial.set(5000);
    this.toast.success(this.tr('close.reopenToast'));
  }
}
