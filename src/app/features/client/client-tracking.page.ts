import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '../../core/i18n/t.pipe';
import { I18nService } from '../../core/i18n/i18n.service';
import { AuthService } from '../../core/services/auth.service';
import { TransferService } from '../../core/services/transfer.service';
import { PdfService } from '../../core/services/pdf.service';
import { ToastService } from '../../core/services/toast.service';
import { TrackingPanel } from '../../shared/tracking-panel';
import { Transaction, TrackingView } from '../../core/models';

@Component({
  selector: 'app-client-tracking-page',
  imports: [FormsModule, TranslatePipe, TrackingPanel],
  template: `
    <div class="page">
      <div class="page-head">
        <h1 class="page-title">{{ 'tracking.titleClient' | t }}</h1>
      </div>

      <form class="search-card" (ngSubmit)="search()">
        <div class="search-input">
          <span class="material-symbols-rounded">pin</span>
          <label class="sr-only" for="mtcn-search">{{ 'tracking.mtcnPlaceholder' | t }}</label>
          <input
            id="mtcn-search"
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

      @if (error()) {
        <p class="search-error" role="alert">
          <span class="material-symbols-rounded icon-sm">error</span>
          {{ error() }}
        </p>
      }

      @if (result(); as view) {
        <app-tracking-panel
          [view]="view"
          [agency]="agencyFor(view)"
          [ownerTx]="ownedTx()"
          mode="owner"
          (cancelRequested)="askCancel($event)"
          (pdfRequested)="downloadPdf($event)"
        />
      } @else if (searched() && !error()) {
        <div class="empty-state card">
          <span class="material-symbols-rounded">search_off</span>
          <h2 class="title-xl">{{ 'tracking.notFoundTitle' | t }}</h2>
          <p class="muted">{{ 'tracking.notFoundText' | t }}</p>
        </div>
      }

      <section class="tip-card">
        <span class="material-symbols-rounded">lightbulb</span>
        <div>
          <strong>{{ 'tracking.tipTitle' | t }}</strong>
          <p class="small muted">{{ 'tracking.tipText' | t }}</p>
        </div>
      </section>
    </div>

    @if (cancelTx(); as tx) {
      <div class="modal-backdrop" (click)="cancelTx.set(null)">
        <div class="modal-panel" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <h2 class="title-xl">{{ 'tracking.cancelTitle' | t }}</h2>
          <p class="muted" style="margin: 10px 0 18px">{{ 'tracking.cancelText' | t: { mtcn: fmtMtcn(tx.mtcn) } }}</p>
          <div class="row wrap" style="justify-content: flex-end">
            <button type="button" class="btn btn-soft" (click)="cancelTx.set(null)">{{ 'tracking.keepTransfer' | t }}</button>
            <button type="button" class="btn btn-danger" (click)="confirmCancel(tx)">{{ 'tracking.confirmCancel' | t }}</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .search-card {
      background: #fff;
      border-radius: var(--wu-radius-xl);
      padding: 16px;
      box-shadow: var(--wu-shadow);
      display: flex;
      gap: 12px;
      align-items: center;
      margin-bottom: 18px;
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
      margin-bottom: 18px;
    }
    .empty-state .material-symbols-rounded {
      font-size: 46px;
      color: var(--wu-muted-2);
    }
    .tip-card {
      display: flex;
      gap: 12px;
      align-items: flex-start;
      background: #fffbe0;
      border-radius: 20px;
      padding: 16px 18px;
      margin-top: 20px;
    }
    .tip-card .material-symbols-rounded {
      color: #8a6c00;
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
    }
  `,
})
export class ClientTrackingPage {
  private readonly auth = inject(AuthService);
  private readonly transfer = inject(TransferService);
  private readonly pdf = inject(PdfService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);

  readonly query = signal('');
  readonly result = signal<TrackingView | null>(null);
  readonly searched = signal(false);
  readonly error = signal('');
  readonly cancelTx = signal<Transaction | null>(null);

  readonly ownedTx = computed(() => {
    const v = this.result();
    const user = this.auth.currentUser();
    if (!v || !user || !v.isOwner) return null;
    return (
      this.transfer
        .transactionsForUser(user.id)
        .find((t) => t.mtcn === v.mtcn) ?? null
    );
  });

  constructor() {
    const user = this.auth.currentUser();
    if (user) {
      const list = this.transfer.transactionsForUser(user.id).filter((t) => t.direction === 'out');
      if (list.length) {
        this.query.set(this.groupMtcn(list[0].mtcn));
        this.search();
      }
    }
  }

  groupMtcn(raw: string): string {
    const d = raw.replace(/\D/g, '').slice(0, 10);
    if (d.length <= 3) return d;
    if (d.length <= 6) return `${d.slice(0, 3)} ${d.slice(3)}`;
    return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
  }

  onQueryChange(value: string): void {
    this.query.set(this.groupMtcn(value));
  }

  fmtMtcn(m: string): string {
    return this.groupMtcn(m);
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
    const user = this.auth.currentUser();
    const view = this.transfer.track(digits, user);
    this.searched.set(true);
    if (!view) {
      this.result.set(null);
      return;
    }
    this.result.set(view);
  }

  agencyFor(view: TrackingView) {
    if (!view.agencyId) return null;
    return this.transfer.agencies().find((a) => a.id === view.agencyId) ?? null;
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
      this.search();
    } else {
      this.toast.error(this.i18n.t('tracking.cancelError'));
    }
  }
}
