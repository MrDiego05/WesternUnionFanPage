import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../core/i18n/t.pipe';
import { I18nService } from '../../core/i18n/i18n.service';
import { AuthService } from '../../core/services/auth.service';
import { TransferService } from '../../core/services/transfer.service';
import { PdfService } from '../../core/services/pdf.service';
import { ToastService } from '../../core/services/toast.service';
import { FormatService } from '../../core/format.service';
import { StatusBadge } from '../../shared/status-badge';
import { convertToUsd } from '../../core/currency';
import { Transaction } from '../../core/models';

type Tab = 'all' | 'out' | 'in';
type StatusFilter = 'all' | 'available' | 'completed' | 'review' | 'cancelled';

@Component({
  selector: 'app-movements-page',
  imports: [FormsModule, RouterLink, TranslatePipe, StatusBadge],
  template: `
    <div class="page">
      <div class="page-head mov-head">
        <h1 class="page-title">{{ 'movements.title' | t }}</h1>
        <div class="head-actions">
          <div class="activity-card">
            <span class="activity-icon material-symbols-rounded">account_balance_wallet</span>
            <div>
              <span class="eyebrow">{{ 'movements.totalActivity' | t }}</span>
              <strong>{{ fmt.money(totalActivityUsd(), 'USD') }} <small>USD</small></strong>
            </div>
          </div>
          <button type="button" class="btn btn-dark" (click)="exportCsv()">
            <span class="material-symbols-rounded">download</span>
            {{ 'movements.export' | t }}
          </button>
        </div>
      </div>

      <div class="toolbar">
        <div class="tabs" role="tablist" [attr.aria-label]="'movements.tabsLabel' | t">
          <button type="button" role="tab" [attr.aria-selected]="tab() === 'all'" [class.active]="tab() === 'all'" (click)="tab.set('all')">
            {{ 'movements.tabAll' | t }} ({{ counts().all }})
          </button>
          <button type="button" role="tab" [attr.aria-selected]="tab() === 'out'" [class.active]="tab() === 'out'" (click)="tab.set('out')">
            {{ 'movements.tabSent' | t }} ({{ counts().out }})
          </button>
          <button type="button" role="tab" [attr.aria-selected]="tab() === 'in'" [class.active]="tab() === 'in'" (click)="tab.set('in')">
            {{ 'movements.tabReceived' | t }} ({{ counts().in }})
          </button>
        </div>
        <div class="search-box">
          <span class="material-symbols-rounded">search</span>
          <label class="sr-only" for="mov-search">{{ 'movements.searchPlaceholder' | t }}</label>
          <input
            id="mov-search"
            [ngModel]="search()"
            (ngModelChange)="search.set($event)"
            name="search"
            [placeholder]="'movements.searchPlaceholder' | t"
          />
        </div>
      </div>

      <div class="status-filters">
        <span class="eyebrow">{{ 'movements.statusLabel' | t }}:</span>
        <button type="button" class="chip" [class.active]="statusFilter() === 'all'" (click)="statusFilter.set('all')">
          {{ 'movements.filterAll' | t }}
        </button>
        <button type="button" class="chip" [class.active]="statusFilter() === 'available'" (click)="statusFilter.set('available')">
          {{ 'movements.filterAvailable' | t }} ({{ statusCounts().available }})
        </button>
        <button type="button" class="chip" [class.active]="statusFilter() === 'completed'" (click)="statusFilter.set('completed')">
          {{ 'movements.filterCompleted' | t }} ({{ statusCounts().completed }})
        </button>
        <button type="button" class="chip" [class.active]="statusFilter() === 'review'" (click)="statusFilter.set('review')">
          {{ 'movements.filterReview' | t }} ({{ statusCounts().review }})
        </button>
        @if (statusCounts().cancelled > 0) {
          <button type="button" class="chip" [class.active]="statusFilter() === 'cancelled'" (click)="statusFilter.set('cancelled')">
            {{ 'movements.filterCancelled' | t }} ({{ statusCounts().cancelled }})
          </button>
        }
      </div>

      <div class="mov-list">
        @for (tx of filtered(); track tx.id) {
          <article class="mov-row">
            <div class="mov-main">
              <span class="mov-direction" [class.incoming]="tx.direction === 'in'" [class.cancelled]="tx.status === 'CANCELADO'">
                <span class="material-symbols-rounded">{{ tx.direction === 'in' ? 'south_west' : 'north_east' }}</span>
              </span>
              <div class="mov-info">
                <div class="mov-name-line">
                  <strong>
                    @if (tx.direction === 'in') {
                      {{ 'movements.receivedFrom' | t: { name: tx.senderName } }}
                    } @else {
                      {{ tx.beneficiaryName }}
                    }
                  </strong>
                  <app-status-badge [status]="tx.status" />
                </div>
                <div class="mov-meta">
                  <span class="meta-item">
                    <span class="material-symbols-rounded icon-sm">location_on</span>
                    {{ tx.beneficiaryCity ? tx.beneficiaryCity + ', ' : '' }}{{ fmt.country(tx.beneficiaryCountry) }}
                  </span>
                  <span class="meta-sep">•</span>
                  <span class="meta-item mono">MTCN: {{ fmt.formatMtcnHyphen(tx.mtcn) }}</span>
                  <span class="meta-sep">•</span>
                  <span class="meta-item">{{ fmt.date(tx.createdAt) }}</span>
                </div>
              </div>
            </div>

            <div class="mov-amount">
              <strong [class.positive]="tx.direction === 'in'">
                {{ tx.direction === 'in' ? '+' : '-' }}{{ fmt.money(tx.amountOrigin, tx.senderCurrency, true) }}
              </strong>
              <span class="small muted">{{ subtitle(tx) }}</span>
            </div>

            <div class="mov-actions">
              <button type="button" class="btn btn-soft btn-sm" (click)="detailTx.set(tx)">
                {{ 'movements.viewDetail' | t }}
                <span class="material-symbols-rounded icon-sm">chevron_right</span>
              </button>
              <button type="button" class="icon-btn soft" (click)="downloadPdf(tx)" [attr.aria-label]="'movements.downloadPdf' | t">
                <span class="material-symbols-rounded icon-sm">receipt_long</span>
              </button>
            </div>
          </article>
        } @empty {
          <div class="empty card">
            <span class="material-symbols-rounded">receipt_long</span>
            <h2 class="title-xl">{{ 'movements.emptyTitle' | t }}</h2>
            <p class="muted">{{ 'movements.empty' | t }}</p>
            <a routerLink="/app/transferir" class="btn btn-yellow">{{ 'home.serviceSend' | t }}</a>
          </div>
        }
      </div>
    </div>

    <!-- Detalle -->
    @if (detailTx(); as tx) {
      <div class="modal-backdrop" (click)="detailTx.set(null)">
        <div class="modal-panel wide" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="row-between" style="margin-bottom: 12px">
            <div>
              <span class="eyebrow">{{ 'movements.detailTitle' | t }}</span>
              <h2 class="title-xl">{{ fmt.formatMtcn(tx.mtcn) }}</h2>
            </div>
            <button type="button" class="icon-btn" (click)="detailTx.set(null)" [attr.aria-label]="'common.close' | t">
              <span class="material-symbols-rounded">close</span>
            </button>
          </div>

          <div class="row wrap" style="margin-bottom: 14px">
            <app-status-badge [status]="tx.status" />
            <span class="badge badge-soft">{{ 'delivery.' + tx.deliveryMethod | t }}</span>
            @if (tx.promo) {
              <span class="badge badge-yellow">{{ 'transfer.firstPromo' | t }}</span>
            }
          </div>

          <div class="detail-grid">
            <div class="panel-lavender">
              <span class="eyebrow">{{ tx.direction === 'in' ? 'tracking.sender' : 'tracking.beneficiary' | t }}</span>
              <strong>{{ tx.direction === 'in' ? tx.senderName : tx.beneficiaryName }}</strong>
              <span class="small muted">
                {{ fmt.country(tx.direction === 'in' ? tx.senderCountry : tx.beneficiaryCountry) }}
                @if (tx.beneficiaryCity && tx.direction === 'out') {
                  · {{ tx.beneficiaryCity }}
                }
              </span>
            </div>
            <div class="panel-lavender">
              <span class="eyebrow">{{ 'movements.date' | t }}</span>
              <strong>{{ fmt.dateTime(tx.createdAt) }}</strong>
              <span class="small muted">{{ 'movements.channel.' + (tx.channel ?? 'web') | t }}</span>
            </div>
          </div>

          <div class="detail-breakdown">
            <div class="sum-row"><span>{{ 'transfer.summary.sendAmount' | t }}</span><strong>{{ fmt.money(tx.amountOrigin, tx.senderCurrency, true) }}</strong></div>
            <div class="sum-row">
              <span>{{ 'transfer.summary.fee' | t }}</span>
              <strong>{{ tx.fee === 0 ? ('transfer.promoFree' | t) : fmt.money(tx.fee, tx.senderCurrency, true) }}</strong>
            </div>
            <div class="sum-row"><span>{{ 'transfer.summary.rate' | t }}</span><strong>{{ fmt.rateLabel(tx.fxRate, tx.senderCurrency, tx.beneficiaryCurrency) }}</strong></div>
            <div class="sum-row"><span>{{ 'transfer.summary.total' | t }}</span><strong>{{ fmt.money(tx.totalPaid, tx.senderCurrency, true) }}</strong></div>
            <div class="sum-row highlight"><span>{{ 'transfer.summary.amountReceive' | t }}</span><strong>{{ fmt.money(tx.amountDest, tx.beneficiaryCurrency, true) }}</strong></div>
          </div>

          @if (tx.creditedTo) {
            <p class="small muted" style="margin-top: 10px">
              <span class="material-symbols-rounded icon-sm">account_balance</span> {{ tx.creditedTo }}
            </p>
          }
          @if (tx.payout) {
            <p class="small muted" style="margin-top: 8px">
              <span class="material-symbols-rounded icon-sm">task_alt</span>
              {{ 'movements.paidAt' | t }}: {{ fmt.dateTime(tx.payout.paidAt) }} · {{ tx.payout.documentType }} {{ tx.payout.documentNumber }}
            </p>
          }
          @if (tx.complianceReason) {
            <p class="small note-box">
              <span class="material-symbols-rounded icon-sm">policy</span>
              {{ tx.complianceReason }}
            </p>
          }
          @if (tx.refunded) {
            <p class="small note-box">
              <span class="material-symbols-rounded icon-sm">undo</span>
              {{ 'movements.refundedNote' | t }}
            </p>
          }

          <div class="row wrap" style="justify-content: flex-end; margin-top: 18px">
            @if (tx.status === 'DISPONIBLE_PARA_COBRO' && tx.direction === 'out') {
              <button type="button" class="btn btn-danger-soft" (click)="askCancel(tx)">
                <span class="material-symbols-rounded">cancel</span>
                {{ 'tracking.cancelTransfer' | t }}
              </button>
            }
            <button type="button" class="btn btn-dark" (click)="downloadPdf(tx)">
              <span class="material-symbols-rounded">picture_as_pdf</span>
              {{ 'tracking.downloadPdf' | t }}
            </button>
            <button type="button" class="btn btn-soft" (click)="detailTx.set(null)">{{ 'common.close' | t }}</button>
          </div>
        </div>
      </div>
    }

    <!-- Confirmar cancelación -->
    @if (cancelTx(); as tx) {
      <div class="modal-backdrop" style="z-index: 1100" (click)="cancelTx.set(null)">
        <div class="modal-panel" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <h2 class="title-xl">{{ 'tracking.cancelTitle' | t }}</h2>
          <p class="muted" style="margin: 10px 0 18px">{{ 'tracking.cancelText' | t: { mtcn: fmt.formatMtcn(tx.mtcn) } }}</p>
          <div class="row wrap" style="justify-content: flex-end">
            <button type="button" class="btn btn-soft" (click)="cancelTx.set(null)">{{ 'tracking.keepTransfer' | t }}</button>
            <button type="button" class="btn btn-danger" (click)="confirmCancel(tx)">{{ 'tracking.confirmCancel' | t }}</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .mov-head {
      align-items: flex-start;
    }
    .head-actions {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .activity-card {
      display: flex;
      align-items: center;
      gap: 10px;
      background: #fff;
      border-radius: 999px;
      padding: 8px 18px 8px 10px;
      box-shadow: var(--wu-shadow-soft);
    }
    .activity-icon {
      width: 38px;
      height: 38px;
      border-radius: 50%;
      background: var(--wu-lavender);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 19px;
      color: var(--wu-ink);
    }
    .activity-card div {
      display: flex;
      flex-direction: column;
      line-height: 1.2;
    }
    .activity-card strong {
      font-size: 0.95rem;
      font-weight: 800;
    }
    .activity-card small {
      font-size: 0.7rem;
      color: var(--wu-muted);
      font-weight: 700;
    }
    .toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      flex-wrap: wrap;
      margin-bottom: 14px;
    }
    .tabs {
      display: inline-flex;
      background: var(--wu-lavender);
      border-radius: 999px;
      padding: 4px;
      gap: 2px;
      max-width: 100%;
      overflow-x: auto;
    }
    .tabs button {
      border: none;
      background: transparent;
      border-radius: 999px;
      padding: 8px 18px;
      font-weight: 700;
      font-size: 0.82rem;
      color: var(--wu-muted);
      white-space: nowrap;
    }
    .tabs button.active {
      background: #fff;
      color: var(--wu-ink);
      box-shadow: 0 3px 8px rgba(20, 18, 32, 0.08);
    }
    .search-box {
      display: flex;
      align-items: center;
      gap: 8px;
      background: #fff;
      border: 1px solid var(--wu-border);
      border-radius: 999px;
      padding: 0 16px;
      min-height: 44px;
      flex: 1;
      max-width: 330px;
      min-width: 200px;
      color: var(--wu-muted);
    }
    .search-box input {
      border: none;
      outline: none;
      background: transparent;
      width: 100%;
      font-size: 0.85rem;
      padding: 10px 0;
      color: var(--wu-ink);
    }
    .status-filters {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: 18px;
    }
    .status-filters .chip {
      padding: 6px 14px;
      font-size: 0.76rem;
    }
    .mov-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .mov-row {
      background: #fff;
      border-radius: 18px;
      padding: 16px 20px;
      display: flex;
      align-items: center;
      gap: 18px;
      box-shadow: 0 4px 14px rgba(20, 18, 32, 0.035);
      flex-wrap: wrap;
    }
    .mov-main {
      display: flex;
      align-items: center;
      gap: 14px;
      flex: 1;
      min-width: 260px;
    }
    .mov-direction {
      width: 46px;
      height: 46px;
      border-radius: 50%;
      background: var(--wu-yellow);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      color: #111;
    }
    .mov-direction.incoming {
      background: var(--wu-lavender);
    }
    .mov-direction.cancelled {
      background: #eceaf1;
      color: var(--wu-muted);
    }
    .mov-info {
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .mov-name-line {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .mov-name-line strong {
      font-size: 1rem;
      font-weight: 700;
      letter-spacing: -0.01em;
    }
    .mov-meta {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      font-size: 0.78rem;
      color: var(--wu-muted);
    }
    .meta-item {
      display: inline-flex;
      align-items: center;
      gap: 3px;
    }
    .meta-item.mono {
      font-variant-numeric: tabular-nums;
      font-weight: 700;
      color: var(--wu-ink);
    }
    .meta-sep {
      color: var(--wu-muted-2);
    }
    .mov-amount {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 2px;
      text-align: right;
      margin-left: auto;
      min-width: 170px;
    }
    .mov-amount strong {
      font-size: 1.15rem;
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    .mov-amount strong.positive {
      color: #067647;
    }
    .mov-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 8px;
      padding: 44px 20px;
    }
    .empty > .material-symbols-rounded {
      font-size: 44px;
      color: var(--wu-muted-2);
    }
    .detail-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 14px;
    }
    .detail-grid .panel-lavender {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .detail-breakdown {
      display: flex;
      flex-direction: column;
      gap: 9px;
      background: var(--wu-lavender);
      border-radius: 18px;
      padding: 14px 16px;
    }
    .sum-row {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      font-size: 0.86rem;
      color: var(--wu-muted);
    }
    .sum-row strong {
      color: var(--wu-ink);
      text-align: right;
    }
    .sum-row.highlight {
      border-top: 1px solid var(--wu-lavender-3);
      padding-top: 9px;
      color: var(--wu-ink);
      font-weight: 700;
    }
    .sum-row.highlight strong {
      font-size: 1.05rem;
      font-weight: 800;
    }
    .note-box {
      display: flex;
      gap: 8px;
      align-items: flex-start;
      background: #fffbe0;
      border-radius: 12px;
      padding: 10px 12px;
      margin-top: 10px;
      color: #5b4a00;
    }
    @media (max-width: 820px) {
      .mov-amount {
        align-items: flex-start;
        text-align: left;
        margin-left: 60px;
        min-width: 0;
      }
      .mov-actions {
        margin-left: auto;
      }
      .detail-grid {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 560px) {
      .mov-row {
        padding: 14px;
      }
      .mov-amount {
        margin-left: 0;
        width: 100%;
        flex-direction: row;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
      }
      .search-box {
        max-width: none;
        width: 100%;
      }
    }
  `,
})
export class MovementsPage {
  private readonly auth = inject(AuthService);
  private readonly transfer = inject(TransferService);
  private readonly pdf = inject(PdfService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  readonly fmt = inject(FormatService);

  readonly tab = signal<Tab>('all');
  readonly statusFilter = signal<StatusFilter>('all');
  readonly search = signal('');
  readonly detailTx = signal<Transaction | null>(null);
  readonly cancelTx = signal<Transaction | null>(null);

  readonly allTx = computed(() => {
    const user = this.auth.currentUser();
    return user ? this.transfer.transactionsForUser(user.id) : [];
  });

  readonly counts = computed(() => ({
    all: this.allTx().length,
    out: this.allTx().filter((t) => t.direction === 'out').length,
    in: this.allTx().filter((t) => t.direction === 'in').length,
  }));

  readonly tabFiltered = computed(() => {
    const t = this.tab();
    if (t === 'all') return this.allTx();
    return this.allTx().filter((tx) => tx.direction === t);
  });

  readonly statusCounts = computed(() => {
    const list = this.tabFiltered();
    return {
      available: list.filter((t) => t.status === 'DISPONIBLE_PARA_COBRO').length,
      completed: list.filter((t) => t.status === 'COBRADO').length,
      review: list.filter((t) => t.status === 'EN_REVISION_KYC' || t.status === 'EN_REVISION_CUMPLIMIENTO').length,
      cancelled: list.filter((t) => t.status === 'CANCELADO').length,
    };
  });

  readonly filtered = computed(() => {
    const sf = this.statusFilter();
    const q = this.search().trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    return this.tabFiltered().filter((t) => {
      if (sf === 'available' && t.status !== 'DISPONIBLE_PARA_COBRO') return false;
      if (sf === 'completed' && t.status !== 'COBRADO') return false;
      if (sf === 'review' && t.status !== 'EN_REVISION_KYC' && t.status !== 'EN_REVISION_CUMPLIMIENTO') return false;
      if (sf === 'cancelled' && t.status !== 'CANCELADO') return false;
      if (q) {
        const hay = `${t.beneficiaryName} ${t.senderName} ${t.mtcn}`.toLowerCase();
        const mtcnMatch = qDigits.length > 0 && t.mtcn.includes(qDigits);
        if (!hay.includes(q) && !mtcnMatch) return false;
      }
      return true;
    });
  });

  readonly totalActivityUsd = computed(() =>
    this.allTx()
      .filter((t) => t.status !== 'CANCELADO')
      .reduce((sum, t) => sum + convertToUsd(t.amountOrigin, t.senderCurrency), 0),
  );

  subtitle(tx: Transaction): string {
    if (tx.direction === 'in') {
      return tx.creditedTo ?? this.i18n.t('movements.creditedBank');
    }
    const parts: string[] = [];
    if (tx.fee === 0) parts.push(this.i18n.t('movements.noFee'));
    else parts.push(`${this.i18n.t('transfer.summary.fee')}: ${this.fmt.money(tx.fee, tx.senderCurrency, true)}`);
    if (tx.senderCurrency !== tx.beneficiaryCurrency) {
      parts.push(`${this.i18n.t('movements.equivalent')}: ${this.fmt.money(tx.amountDest, tx.beneficiaryCurrency, true)}`);
    }
    return parts.join(' · ');
  }

  async downloadPdf(tx: Transaction): Promise<void> {
    await this.pdf.downloadReceipt(tx);
  }

  askCancel(tx: Transaction): void {
    this.cancelTx.set(tx);
  }

  confirmCancel(tx: Transaction): void {
    const user = this.auth.currentUser();
    if (!user) return;
    const res = this.transfer.cancelTransfer(tx.id, user);
    this.cancelTx.set(null);
    if (res.ok) {
      this.toast.success(this.i18n.t('tracking.cancelSuccess'));
      this.detailTx.set(res.data);
    } else {
      this.toast.error(this.i18n.t('tracking.cancelError'));
    }
  }

  exportCsv(): void {
    const rows = this.filtered();
    if (!rows.length) {
      this.toast.info(this.i18n.t('movements.nothingToExport'));
      return;
    }
    const headers = [
      'MTCN',
      this.i18n.t('movements.csv.type'),
      this.i18n.t('movements.csv.name'),
      this.i18n.t('movements.csv.country'),
      this.i18n.t('movements.csv.amount'),
      this.i18n.t('movements.csv.currency'),
      this.i18n.t('movements.csv.fee'),
      this.i18n.t('movements.csv.destAmount'),
      this.i18n.t('movements.csv.destCurrency'),
      this.i18n.t('movements.csv.status'),
      this.i18n.t('movements.csv.date'),
    ];
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = [headers.map(esc).join(',')];
    for (const t of rows) {
      lines.push(
        [
          t.mtcn,
          t.direction === 'in' ? 'IN' : 'OUT',
          t.direction === 'in' ? t.senderName : t.beneficiaryName,
          t.beneficiaryCountry,
          t.amountOrigin,
          t.senderCurrency,
          t.fee,
          t.amountDest,
          t.beneficiaryCurrency,
          t.status,
          t.createdAt,
        ]
          .map(esc)
          .join(','),
      );
    }
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `movimientos-wu-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    this.toast.success(this.i18n.t('movements.exported'));
  }
}
