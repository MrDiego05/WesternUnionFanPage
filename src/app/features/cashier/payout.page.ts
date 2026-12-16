import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '../../core/i18n/t.pipe';
import { I18nService } from '../../core/i18n/i18n.service';
import { AuthService } from '../../core/services/auth.service';
import { TransferService } from '../../core/services/transfer.service';
import { PdfService } from '../../core/services/pdf.service';
import { ToastService } from '../../core/services/toast.service';
import { FormatService } from '../../core/format.service';
import { currencyByCode } from '../../core/currency';
import { Transaction } from '../../core/models';
import { StatusBadge } from '../../shared/status-badge';

@Component({
  selector: 'app-payout-page',
  imports: [FormsModule, TranslatePipe, StatusBadge],
  template: `
    <div class="page payout-page">
      <div class="page-head">
        <h1 class="page-title">{{ 'payout.title' | t }}</h1>
      </div>

      <form class="search-panel" (ngSubmit)="search()" novalidate>
        <label class="search-label" for="payout-mtcn">
          <span class="material-symbols-rounded icon-sm">pin</span>
          {{ 'payout.mtcnLabel' | t }}
        </label>
        <div class="search-row">
          <div class="mtcn-input">
            <input
              id="payout-mtcn"
              name="mtcn"
              [ngModel]="query()"
              (ngModelChange)="onQueryChange($event)"
              inputmode="numeric"
              maxlength="12"
              [placeholder]="'tracking.mtcnPlaceholder' | t"
              autocomplete="off"
              [attr.aria-invalid]="error() ? 'true' : null"
            />
            <span class="digits">{{ 'payout.tenDigits' | t }}</span>
          </div>
          <button type="submit" class="btn btn-yellow btn-lg search-btn">
            <span class="material-symbols-rounded">search</span>
            {{ 'payout.searchBtn' | t }}
          </button>
        </div>
        <div class="demo-row">
          <span class="small">{{ 'payout.tryDemo' | t }}</span>
          @for (d of demoMtcn; track d) {
            <button type="button" class="demo-chip" (click)="useDemo(d)">{{ fmt.formatMtcn(d) }}</button>
          }
        </div>
      </form>

      @if (error()) {
        <p class="search-error" role="alert">
          <span class="material-symbols-rounded icon-sm">error</span>
          {{ error() }}
        </p>
      }

      @if (tx(); as t) {
        <div class="payout-grid">
          <article class="card order-card">
            <div class="row-between order-top">
              <span class="eyebrow">{{ 'payout.orderMtcn' | t }} <strong class="mono">{{ fmt.formatMtcn(t.mtcn) }}</strong></span>
              <app-status-badge [status]="t.status" />
            </div>

            <div class="net-panel">
              <span class="eyebrow">{{ 'payout.netAmount' | t }}</span>
              <div class="net-amount">
                <strong>{{ netNumber(t) }}</strong>
                <span>{{ t.beneficiaryCurrency }}</span>
              </div>
              <span class="small muted">{{ 'payout.netSub' | t: { amount: fmt.money(t.amountDest, t.beneficiaryCurrency, true) } }}</span>
            </div>

            <div class="parties">
              <div class="party">
                <span class="eyebrow">{{ 'payout.sender' | t }}</span>
                <strong>{{ fmt.maskName(t.senderName) }}</strong>
                <span class="small muted"><span class="material-symbols-rounded icon-sm">public</span>{{ fmt.country(t.senderCountry) }} ({{ t.senderCurrency }})</span>
              </div>
              <div class="party">
                <span class="eyebrow">{{ 'payout.beneficiary' | t }}</span>
                <strong>{{ t.beneficiaryName }}</strong>
                <span class="small muted">
                  <span class="material-symbols-rounded icon-sm">location_on</span>{{ t.beneficiaryCity ? t.beneficiaryCity + ', ' : '' }}{{ fmt.country(t.beneficiaryCountry) }}
                </span>
              </div>
            </div>

            <div class="method-box">
              <span class="eyebrow">{{ 'payout.settlementMethod' | t }}</span>
              <strong>{{ 'payout.cashWindow' | t }}</strong>
              <span class="small muted">{{ 'payout.paymentCurrency' | t: { currency: fmt.currency(t.beneficiaryCurrency) } }}</span>
            </div>

            <div class="order-meta small muted">
              <span>{{ 'payout.originAmount' | t }}: <strong>{{ fmt.money(t.amountOrigin, t.senderCurrency, true) }}</strong></span>
              <span>{{ 'payout.rateApplied' | t }}: <strong>{{ fmt.rateLabel(t.fxRate, t.senderCurrency, t.beneficiaryCurrency) }}</strong></span>
              <span>{{ 'payout.createdAt' | t }}: <strong>{{ fmt.dateTime(t.createdAt) }}</strong></span>
            </div>
          </article>

          @if (canPay()) {
            <section class="card kyc-card">
              <div class="row-between">
                <h2 class="section-title">{{ 'payout.kycTitle' | t }}</h2>
                <span class="badge badge-soft">{{ 'payout.required' | t }}</span>
              </div>

              <div class="field">
                <label class="field-label" for="payout-doc-type">{{ 'payout.docType' | t }}</label>
                <div class="input-wrap">
                  <select id="payout-doc-type" name="docType" [ngModel]="docType()" (ngModelChange)="docType.set($event)">
                    @for (dt of docTypes; track dt.value) {
                      <option [value]="dt.value">{{ dt.labelKey | t }}</option>
                    }
                  </select>
                </div>
              </div>
              <div class="field">
                <label class="field-label" for="payout-doc-num">{{ 'payout.docNumber' | t }}</label>
                <div class="input-wrap">
                  <input
                    id="payout-doc-num"
                    name="docNumber"
                    [ngModel]="docNumber()"
                    (ngModelChange)="docNumber.set($event)"
                    [placeholder]="'payout.docNumberPlaceholder' | t"
                    autocomplete="off"
                  />
                </div>
              </div>

              <label class="check-item">
                <input type="checkbox" [ngModel]="idVerified()" (ngModelChange)="idVerified.set($event)" name="idVerified" />
                <span class="checkbox-box material-symbols-rounded">check</span>
                <span class="check-copy">
                  <strong>{{ 'payout.checkId' | t }}</strong>
                  <small class="muted">{{ 'payout.checkIdSub' | t }}</small>
                </span>
              </label>
              <label class="check-item">
                <input type="checkbox" [ngModel]="cashCounted()" (ngModelChange)="cashCounted.set($event)" name="cashCounted" />
                <span class="checkbox-box material-symbols-rounded">check</span>
                <span class="check-copy">
                  <strong>{{ 'payout.checkCash' | t }}</strong>
                  <small class="muted">{{ 'payout.checkCashSub' | t }}</small>
                </span>
              </label>

              @if (!formValid()) {
                <p class="small muted form-hint">
                  <span class="material-symbols-rounded icon-sm">info</span>{{ 'payout.completeHint' | t }}
                </p>
              }

              <button type="button" class="btn btn-yellow btn-block btn-lg" [disabled]="!formValid()" (click)="confirmOpen.set(true)">
                <span class="material-symbols-rounded">payments</span>
                {{ 'payout.confirmBtn' | t }}
              </button>
              <button type="button" class="btn btn-dark btn-block" (click)="printReceipt(t)">
                <span class="material-symbols-rounded">print</span>
                {{ 'payout.printBtn' | t }}
              </button>
              <button type="button" class="btn btn-danger-soft btn-block" (click)="openDiscrepancy()">
                <span class="material-symbols-rounded">warning</span>
                {{ 'payout.discrepancyBtn' | t }}
              </button>
            </section>
          } @else {
            <section class="card status-card">
              @if (t.status === 'COBRADO' && t.payout) {
                <span class="status-big ok material-symbols-rounded">task_alt</span>
                <h2 class="title-xl">{{ 'payout.paidTitle' | t }}</h2>
                <p class="muted small">{{ 'payout.paidText' | t: { mtcn: fmt.formatMtcn(t.mtcn) } }}</p>
                <div class="paid-facts">
                  <div><span class="eyebrow">{{ 'payout.paidAmount' | t }}</span><strong>{{ fmt.money(t.payout.paidAmount, t.payout.paidCurrency, true) }}</strong></div>
                  <div><span class="eyebrow">{{ 'payout.paidAt' | t }}</span><strong>{{ fmt.dateTime(t.payout.paidAt) }}</strong></div>
                  <div><span class="eyebrow">{{ 'payout.paidDoc' | t }}</span><strong>{{ t.payout.documentType }} {{ t.payout.documentNumber }}</strong></div>
                </div>
                <button type="button" class="btn btn-dark btn-block" (click)="printReceipt(t)">
                  <span class="material-symbols-rounded">print</span>{{ 'payout.printBtn' | t }}
                </button>
              } @else if (t.status === 'COBRADO') {
                <span class="status-big ok material-symbols-rounded">task_alt</span>
                <h2 class="title-xl">{{ 'payout.alreadyCreditedTitle' | t }}</h2>
                <p class="muted small">{{ 'payout.alreadyCreditedText' | t }}</p>
                <button type="button" class="btn btn-dark btn-block" (click)="printReceipt(t)">
                  <span class="material-symbols-rounded">print</span>{{ 'payout.printBtn' | t }}
                </button>
              } @else if (t.status === 'EN_REVISION_KYC' || t.status === 'EN_REVISION_CUMPLIMIENTO') {
                <span class="status-big warn material-symbols-rounded">gpp_maybe</span>
                <h2 class="title-xl">{{ 'payout.blockedTitle' | t }}</h2>
                <p class="muted small">{{ 'payout.blockedText' | t }}</p>
                @if (t.complianceReason) {
                  <p class="reason-box small"><span class="material-symbols-rounded icon-sm">policy</span>{{ t.complianceReason }}</p>
                }
                <button type="button" class="btn btn-dark btn-block" (click)="printReceipt(t)">
                  <span class="material-symbols-rounded">print</span>{{ 'payout.printBtn' | t }}
                </button>
              } @else if (t.status === 'CANCELADO') {
                <span class="status-big danger material-symbols-rounded">cancel</span>
                <h2 class="title-xl">{{ 'payout.cancelledTitle' | t }}</h2>
                <p class="muted small">{{ 'payout.cancelledText' | t }}</p>
                <button type="button" class="btn btn-dark btn-block" (click)="printReceipt(t)">
                  <span class="material-symbols-rounded">print</span>{{ 'payout.printBtn' | t }}
                </button>
              } @else {
                <span class="status-big warn material-symbols-rounded">account_balance</span>
                <h2 class="title-xl">{{ 'payout.notCashTitle' | t }}</h2>
                <p class="muted small">{{ 'payout.notCashText' | t }}</p>
                <button type="button" class="btn btn-dark btn-block" (click)="printReceipt(t)">
                  <span class="material-symbols-rounded">print</span>{{ 'payout.printBtn' | t }}
                </button>
              }
              <button type="button" class="btn btn-soft btn-block" (click)="resetSearch()">
                <span class="material-symbols-rounded">search</span>{{ 'payout.newSearch' | t }}
              </button>
            </section>
          }
        </div>
      } @else if (searched() && !error()) {
        <div class="card empty-state">
          <span class="material-symbols-rounded">search_off</span>
          <h2 class="title-xl">{{ 'payout.notFoundTitle' | t }}</h2>
          <p class="muted">{{ 'payout.notFoundText' | t }}</p>
          <button type="button" class="btn btn-soft" (click)="resetSearch()">{{ 'payout.newSearch' | t }}</button>
        </div>
      }
    </div>

    @if (confirmOpen()) {
      @if (tx(); as t) {
        <div class="modal-backdrop" style="z-index: 1100" (click)="confirmOpen.set(false)">
          <div class="modal-panel" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
            <div class="row">
              <span class="status-big ok material-symbols-rounded">payments</span>
              <div>
                <span class="eyebrow">{{ 'payout.confirmEyebrow' | t }}</span>
                <h2 class="title-xl">{{ fmt.money(t.amountDest, t.beneficiaryCurrency, true) }}</h2>
              </div>
            </div>
            <p class="muted" style="margin: 12px 0 6px">{{ 'payout.confirmText' | t: { name: t.beneficiaryName, mtcn: fmt.formatMtcn(t.mtcn) } }}</p>
            <div class="confirm-facts">
              <div><span class="eyebrow">{{ 'payout.docType' | t }}</span><strong>{{ docType() }}</strong></div>
              <div><span class="eyebrow">{{ 'payout.docNumber' | t }}</span><strong>{{ docNumber() }}</strong></div>
            </div>
            <p class="small muted" style="margin-bottom: 16px">{{ 'payout.confirmIrreversible' | t }}</p>
            <div class="row wrap" style="justify-content: flex-end">
              <button type="button" class="btn btn-soft" (click)="confirmOpen.set(false)">{{ 'common.cancel' | t }}</button>
              <button type="button" class="btn btn-yellow" (click)="settle()">
                <span class="material-symbols-rounded">task_alt</span>{{ 'payout.confirmAction' | t }}
              </button>
            </div>
          </div>
        </div>
      }
    }

    @if (discrepancyOpen()) {
      @if (tx(); as t) {
        <div class="modal-backdrop" style="z-index: 1100" (click)="discrepancyOpen.set(false)">
          <div class="modal-panel" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
            <div class="row-between" style="margin-bottom: 8px">
              <h2 class="title-xl">{{ 'payout.discrepancyTitle' | t }}</h2>
              <button type="button" class="icon-btn" (click)="discrepancyOpen.set(false)" [attr.aria-label]="'common.close' | t">
                <span class="material-symbols-rounded">close</span>
              </button>
            </div>
            <p class="muted small" style="margin-bottom: 12px">{{ 'payout.discrepancyText' | t: { mtcn: fmt.formatMtcn(t.mtcn) } }}</p>
            <label class="field-label" for="disc-note">{{ 'payout.discrepancyNote' | t }}</label>
            <div class="input-wrap" style="margin: 6px 0 6px">
              <textarea
                id="disc-note"
                name="note"
                rows="3"
                [ngModel]="discrepancyNote()"
                (ngModelChange)="discrepancyNote.set($event)"
                [placeholder]="'payout.discrepancyPlaceholder' | t"
                maxlength="300"
              ></textarea>
            </div>
            @if (discrepancyError()) {
              <p class="field-error" role="alert">{{ discrepancyError() }}</p>
            }
            <p class="small muted" style="margin: 8px 0 16px">{{ 'payout.discrepancyHint' | t }}</p>
            <div class="row wrap" style="justify-content: flex-end">
              <button type="button" class="btn btn-soft" (click)="discrepancyOpen.set(false)">{{ 'common.cancel' | t }}</button>
              <button type="button" class="btn btn-danger" (click)="submitDiscrepancy()">
                <span class="material-symbols-rounded">flag</span>{{ 'payout.discrepancySend' | t }}
              </button>
            </div>
          </div>
        </div>
      }
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .search-panel {
      background: var(--wu-dark);
      color: #fff;
      border-radius: 28px;
      padding: 22px 28px;
      margin-bottom: 18px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .search-label {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      color: var(--wu-yellow);
      font-size: 0.72rem;
      font-weight: 800;
      letter-spacing: 0.07em;
      text-transform: uppercase;
    }
    .search-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .mtcn-input {
      display: flex;
      align-items: center;
      gap: 10px;
      background: #fff;
      color: var(--wu-ink);
      border-radius: 999px;
      padding: 6px 22px;
      min-height: 62px;
      width: min(100%, 470px);
    }
    .mtcn-input input {
      flex: 1;
      min-width: 0;
      border: none;
      outline: none;
      background: transparent;
      font-size: 1.45rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      font-variant-numeric: tabular-nums;
      padding: 10px 0;
      color: var(--wu-ink);
    }
    .digits {
      font-size: 0.68rem;
      font-weight: 800;
      color: var(--wu-muted);
      letter-spacing: 0.04em;
      white-space: nowrap;
    }
    .search-btn {
      min-width: 240px;
    }
    .demo-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      flex-wrap: wrap;
      color: #c9c8d2;
    }
    .demo-chip {
      border: 1px solid rgba(255, 255, 255, 0.25);
      background: rgba(255, 255, 255, 0.08);
      color: #fff;
      border-radius: 999px;
      padding: 4px 12px;
      font-size: 0.74rem;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .demo-chip:hover {
      background: rgba(255, 255, 255, 0.18);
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
    .payout-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
      gap: 20px;
      align-items: start;
    }
    .order-card {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .order-top .eyebrow strong {
      font-size: 0.86rem;
      color: var(--wu-ink);
      letter-spacing: 0.03em;
      margin-left: 4px;
    }
    .mono {
      font-variant-numeric: tabular-nums;
    }
    .net-panel {
      background: var(--wu-lavender);
      border-radius: 20px;
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .net-amount {
      display: flex;
      align-items: baseline;
      gap: 8px;
      flex-wrap: wrap;
    }
    .net-amount strong {
      font-size: clamp(2.1rem, 4.4vw, 3rem);
      font-weight: 800;
      letter-spacing: -0.035em;
      line-height: 1.1;
      font-variant-numeric: tabular-nums;
    }
    .net-amount span {
      font-size: 1.15rem;
      font-weight: 800;
      color: var(--wu-muted);
    }
    .parties {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }
    .party {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
    }
    .party strong {
      font-size: 1rem;
      font-weight: 700;
      word-break: break-word;
    }
    .party .small {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .method-box {
      display: flex;
      flex-direction: column;
      gap: 2px;
      border-top: 1px solid var(--wu-border);
      padding-top: 14px;
    }
    .method-box strong {
      font-size: 1rem;
      font-weight: 800;
    }
    .order-meta {
      display: flex;
      flex-direction: column;
      gap: 4px;
      background: var(--wu-lavender);
      border-radius: 14px;
      padding: 10px 14px;
    }
    .order-meta strong {
      color: var(--wu-ink);
    }
    .kyc-card {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .kyc-card .field {
      gap: 5px;
    }
    .check-item {
      position: relative;
      display: flex;
      align-items: flex-start;
      gap: 12px;
      background: var(--wu-lavender);
      border-radius: 16px;
      padding: 12px 14px;
      cursor: pointer;
    }
    .check-item input {
      position: absolute;
      opacity: 0;
      width: 1px;
      height: 1px;
    }
    .checkbox-box {
      width: 22px;
      height: 22px;
      border-radius: 6px;
      background: #fff;
      border: 1.5px solid var(--wu-lavender-3);
      color: transparent;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 16px;
      flex-shrink: 0;
      margin-top: 1px;
      transition: all 0.12s ease;
    }
    .check-item input:checked + .checkbox-box {
      background: var(--wu-yellow);
      border-color: var(--wu-yellow);
      color: #111;
    }
    .check-item input:focus-visible + .checkbox-box {
      outline: 2px solid var(--wu-black);
      outline-offset: 2px;
      box-shadow: 0 0 0 4px rgba(255, 216, 0, 0.75);
    }
    .check-copy {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .check-copy strong {
      font-size: 0.86rem;
    }
    .check-copy small {
      font-size: 0.76rem;
      line-height: 1.35;
    }
    .form-hint {
      display: flex;
      align-items: center;
      gap: 5px;
      margin-top: -2px;
    }
    .status-card {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 10px;
      text-align: center;
    }
    .status-card .title-xl,
    .status-card .muted {
      text-align: center;
    }
    .status-big {
      align-self: center;
      width: 58px;
      height: 58px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 32px;
      flex-shrink: 0;
    }
    .status-big.ok {
      background: var(--wu-green-soft);
      color: #067647;
    }
    .status-big.warn {
      background: var(--wu-amber-soft);
      color: var(--wu-amber);
    }
    .status-big.danger {
      background: var(--wu-red-soft);
      color: var(--wu-red);
    }
    .paid-facts,
    .confirm-facts {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
      text-align: left;
      margin: 4px 0 6px;
    }
    .confirm-facts {
      margin: 12px 0;
    }
    .paid-facts > div,
    .confirm-facts > div {
      background: var(--wu-lavender);
      border-radius: 14px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 2px;
      word-break: break-word;
    }
    .paid-facts strong,
    .confirm-facts strong {
      font-size: 0.86rem;
    }
    .paid-facts > div:first-child {
      grid-column: 1 / -1;
    }
    .reason-box {
      display: flex;
      align-items: flex-start;
      gap: 6px;
      background: #fff5f4;
      color: #8f1d14;
      border-radius: 12px;
      padding: 10px 12px;
      text-align: left;
    }
    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 8px;
      padding: 44px 22px;
    }
    .empty-state > .material-symbols-rounded {
      font-size: 46px;
      color: var(--wu-muted-2);
    }
    @media (max-width: 860px) {
      .payout-grid {
        grid-template-columns: 1fr;
      }
    }
    @media (max-width: 600px) {
      .search-panel {
        padding: 18px 16px;
      }
      .mtcn-input {
        min-height: 54px;
        padding: 4px 16px;
      }
      .mtcn-input input {
        font-size: 1.2rem;
      }
      .digits {
        display: none;
      }
      .search-btn {
        width: 100%;
        min-width: 0;
      }
      .parties,
      .paid-facts,
      .confirm-facts {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class PayoutPage {
  private readonly auth = inject(AuthService);
  private readonly transfer = inject(TransferService);
  private readonly pdf = inject(PdfService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  readonly fmt = inject(FormatService);

  readonly demoMtcn = ['8492013840', '9021456670', '8402910391', '3129041182'];
  readonly docTypes = [
    { value: 'DNI / Documento Nacional', labelKey: 'kyc.types.nationalId' },
    { value: 'Pasaporte', labelKey: 'kyc.types.passport' },
    { value: 'Cédula de ciudadanía', labelKey: 'kyc.types.cedula' },
    { value: 'Licencia de conducir', labelKey: 'kyc.types.driverLicense' },
  ];

  readonly query = signal('');
  readonly searched = signal(false);
  readonly error = signal('');
  readonly selectedId = signal<string | null>(null);

  readonly docType = signal(this.docTypes[0].value);
  readonly docNumber = signal('');
  readonly idVerified = signal(false);
  readonly cashCounted = signal(false);

  readonly confirmOpen = signal(false);
  readonly discrepancyOpen = signal(false);
  readonly discrepancyNote = signal('');
  readonly discrepancyError = signal('');

  readonly tx = computed<Transaction | null>(() => {
    const id = this.selectedId();
    if (!id) return null;
    return this.transfer.transactions().find((t) => t.id === id) ?? null;
  });

  readonly canPay = computed(() => {
    const t = this.tx();
    return !!t && t.status === 'DISPONIBLE_PARA_COBRO' && t.deliveryMethod === 'cash';
  });

  readonly formValid = computed(
    () => this.canPay() && this.docNumber().trim().length >= 4 && this.idVerified() && this.cashCounted(),
  );

  private tr(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t(key, params);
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

  useDemo(mtcn: string): void {
    this.query.set(this.groupMtcn(mtcn));
    this.search();
  }

  netNumber(t: Transaction): string {
    return this.fmt.number(t.amountDest, currencyByCode(t.beneficiaryCurrency).decimals);
  }

  search(): void {
    this.error.set('');
    this.confirmOpen.set(false);
    this.discrepancyOpen.set(false);
    const digits = this.query().replace(/\D/g, '');
    if (digits.length !== 10) {
      this.error.set(this.tr('tracking.invalidMtcn'));
      this.selectedId.set(null);
      this.searched.set(false);
      return;
    }
    const found = this.transfer.findForPayout(digits);
    this.searched.set(true);
    this.selectedId.set(found?.id ?? null);
    this.docType.set(this.docTypes[0].value);
    this.docNumber.set('');
    this.idVerified.set(false);
    this.cashCounted.set(false);
  }

  resetSearch(): void {
    this.query.set('');
    this.searched.set(false);
    this.error.set('');
    this.selectedId.set(null);
  }

  openDiscrepancy(): void {
    this.discrepancyNote.set('');
    this.discrepancyError.set('');
    this.discrepancyOpen.set(true);
  }

  settle(): void {
    const t = this.tx();
    const agent = this.auth.currentUser();
    if (!t || !agent) return;
    if (!this.formValid()) {
      this.confirmOpen.set(false);
      this.toast.error(this.tr('payout.completeHint'));
      return;
    }
    const res = this.transfer.settlePayout(t.id, {
      documentType: this.docType(),
      documentNumber: this.docNumber().trim(),
      agent,
    });
    this.confirmOpen.set(false);
    if (res.ok) {
      this.toast.success(this.tr('payout.settleSuccess', { amount: this.fmt.money(res.data.amountDest, res.data.beneficiaryCurrency, true) }));
      this.docNumber.set('');
      this.idVerified.set(false);
      this.cashCounted.set(false);
    } else {
      this.toast.error(this.tr('payout.settleError'));
    }
  }

  submitDiscrepancy(): void {
    const t = this.tx();
    const agent = this.auth.currentUser();
    if (!t || !agent) return;
    const note = this.discrepancyNote().trim();
    if (note.length < 5) {
      this.discrepancyError.set(this.tr('payout.discrepancyRequired'));
      return;
    }
    const res = this.transfer.reportDiscrepancy(t.id, note, agent);
    this.discrepancyOpen.set(false);
    if (res.ok) {
      this.toast.success(this.tr('payout.discrepancySuccess'));
    } else {
      this.toast.error(this.tr('payout.discrepancyError'));
    }
  }

  async printReceipt(t: Transaction): Promise<void> {
    await this.pdf.downloadReceipt(t);
    this.toast.success(this.tr('cashier.pdfReady'));
  }
}
