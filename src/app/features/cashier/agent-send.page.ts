import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '../../core/i18n/t.pipe';
import { I18nService } from '../../core/i18n/i18n.service';
import { AuthService } from '../../core/services/auth.service';
import { TransferService } from '../../core/services/transfer.service';
import { FxService } from '../../core/services/fx.service';
import { PdfService } from '../../core/services/pdf.service';
import { ToastService } from '../../core/services/toast.service';
import { FormatService } from '../../core/format.service';
import { COUNTRIES, currencyByCode, roundTo } from '../../core/currency';
import { Transaction } from '../../core/models';

@Component({
  selector: 'app-agent-send-page',
  imports: [FormsModule, TranslatePipe],
  template: `
    <div class="page agent-page">
      <div class="head-band">
        <h1 class="page-title">{{ 'agent.title' | t }}</h1>
      </div>

      <div class="send-layout">
        <div class="form-col">
          <section class="card form-card">
            <h2 class="section-title"><span class="material-symbols-rounded">person</span>{{ 'agent.s1' | t }}</h2>
            <div class="form-grid">
              <div class="field">
                <label class="field-label" for="ag-doc">{{ 'agent.doc' | t }}</label>
                <div class="input-wrap">
                  <input id="ag-doc" name="doc" [ngModel]="senderDocument()" (ngModelChange)="senderDocument.set($event)" placeholder="001-290483-0002A" autocomplete="off" />
                  <span class="material-symbols-rounded icon-sm muted-ic">badge</span>
                </div>
                @if (submitted() && !checks().senderDocument) {
                  <span class="field-error">{{ 'agent.errDoc' | t }}</span>
                }
              </div>
              <div class="field">
                <label class="field-label" for="ag-sender">{{ 'agent.senderName' | t }}</label>
                <div class="input-wrap">
                  <input id="ag-sender" name="senderName" [ngModel]="senderName()" (ngModelChange)="senderName.set($event)" [placeholder]="'agent.senderNamePlaceholder' | t" autocomplete="off" />
                </div>
                @if (submitted() && !checks().senderName) {
                  <span class="field-error">{{ 'agent.errName' | t }}</span>
                }
              </div>
              <div class="field">
                <label class="field-label" for="ag-phone">{{ 'agent.phone' | t }}</label>
                <div class="input-wrap">
                  <input id="ag-phone" name="phone" [ngModel]="senderPhone()" (ngModelChange)="senderPhone.set($event)" placeholder="+1 305 555 0142" autocomplete="off" />
                  <span class="material-symbols-rounded icon-sm muted-ic">smartphone</span>
                </div>
              </div>
              <div class="field">
                <label class="field-label" for="ag-origin">{{ 'agent.originCountry' | t }}</label>
                <div class="input-wrap">
                  <select id="ag-origin" name="origin" [ngModel]="senderCountry()" (ngModelChange)="senderCountry.set($event)">
                    @for (c of countries; track c.code) {
                      <option [value]="c.code">{{ fmt.country(c.code) }} ({{ c.currency }})</option>
                    }
                  </select>
                </div>
              </div>
              <div class="field">
                <label class="field-label" for="ag-kyc">{{ 'agent.kycProfile' | t }}</label>
                <div class="input-wrap">
                  <select id="ag-kyc" name="kyc" [ngModel]="senderKycLevel()" (ngModelChange)="setKyc($event)">
                    <option [ngValue]="0">{{ 'agent.kyc0' | t }}</option>
                    <option [ngValue]="1">{{ 'agent.kyc1' | t }}</option>
                    <option [ngValue]="2">{{ 'agent.kyc2' | t }}</option>
                  </select>
                  <span class="material-symbols-rounded icon-sm muted-ic">verified_user</span>
                </div>
              </div>
            </div>
          </section>

          <section class="card form-card">
            <h2 class="section-title"><span class="material-symbols-rounded">location_on</span>{{ 'agent.s2' | t }}</h2>
            <div class="form-grid">
              <div class="field">
                <label class="field-label" for="ag-dest">{{ 'agent.destCountry' | t }}</label>
                <div class="input-wrap">
                  <select id="ag-dest" name="dest" [ngModel]="destCountry()" (ngModelChange)="destCountry.set($event)">
                    @for (c of countries; track c.code) {
                      <option [value]="c.code">{{ fmt.country(c.code) }} ({{ c.currency }})</option>
                    }
                  </select>
                </div>
              </div>
              <div class="field">
                <label class="field-label" for="ag-city">{{ 'agent.city' | t }}</label>
                <div class="input-wrap">
                  <input id="ag-city" name="city" [ngModel]="beneficiaryCity()" (ngModelChange)="beneficiaryCity.set($event)" [placeholder]="'agent.cityPlaceholder' | t" autocomplete="off" />
                  <span class="material-symbols-rounded icon-sm muted-ic">apartment</span>
                </div>
                @if (submitted() && !checks().city) {
                  <span class="field-error">{{ 'agent.errCity' | t }}</span>
                }
              </div>
              <div class="field span-2">
                <label class="field-label" for="ag-ben">{{ 'agent.beneficiaryName' | t }}</label>
                <div class="input-wrap">
                  <input id="ag-ben" name="beneficiaryName" [ngModel]="beneficiaryName()" (ngModelChange)="beneficiaryName.set($event)" [placeholder]="'agent.beneficiaryPlaceholder' | t" autocomplete="off" />
                </div>
                @if (submitted() && !checks().beneficiaryName) {
                  <span class="field-error">{{ 'agent.errBeneficiary' | t }}</span>
                }
              </div>
            </div>
            <p class="small muted delivery-note">
              <span class="material-symbols-rounded icon-sm">storefront</span>{{ 'agent.cashDeliveryNote' | t }}
            </p>
          </section>

          <section class="card form-card">
            <div class="row-between wrap s4-head">
              <h2 class="section-title"><span class="material-symbols-rounded">payments</span>{{ 'agent.s4' | t }}</h2>
              <span class="badge badge-soft">{{ 'agent.cashierBadge' | t: { terminal: (user()?.terminal ?? 'Ventanilla 04') } }}</span>
            </div>
            <div class="pay-grid">
              <div class="field">
                <label class="field-label" for="ag-cash">{{ 'agent.cashReceived' | t }} ({{ quote().originCurrency }})</label>
                <div class="input-wrap">
                  <input
                    id="ag-cash"
                    name="cash"
                    type="number"
                    min="0"
                    step="0.01"
                    [ngModel]="cashReceived()"
                    (ngModelChange)="cashReceived.set(num($event))"
                  />
                  <span class="suffix">{{ originSymbol() }}</span>
                </div>
              </div>
              <div class="field">
                <label class="field-label" for="ag-card">{{ 'agent.cardAmount' | t }}</label>
                <div class="input-wrap">
                  <input
                    id="ag-card"
                    name="card"
                    type="number"
                    min="0"
                    step="0.01"
                    [ngModel]="cardAmount()"
                    (ngModelChange)="cardAmount.set(num($event))"
                  />
                  <span class="suffix">{{ originSymbol() }}</span>
                </div>
              </div>
              <div class="change-box" [class.short]="!paymentSufficient()">
                <span class="eyebrow">{{ 'agent.change' | t }}</span>
                <strong>{{ fmt.money(change(), quote().originCurrency, true) }}</strong>
                @if (!paymentSufficient() && (cashReceived() > 0 || cardAmount() > 0)) {
                  <span class="small short-text">{{ 'agent.missing' | t: { amount: fmt.money(shortBy(), quote().originCurrency, true) } }}</span>
                }
              </div>
            </div>
            @if (submitted() && !paymentSufficient()) {
              <p class="field-error" role="alert">{{ 'agent.errPayment' | t }}</p>
            }
          </section>
        </div>

        <aside class="quote-col">
          <section class="quote-card">
            <h2 class="section-title"><span class="material-symbols-rounded">currency_exchange</span>{{ 'agent.s3' | t }}</h2>
            <label class="q-label" for="ag-amount">{{ 'agent.amountToSend' | t }} ({{ quote().originCurrency }})</label>
            <div class="amount-input">
              <input
                id="ag-amount"
                name="amount"
                type="number"
                min="0"
                step="1"
                [ngModel]="amount()"
                (ngModelChange)="amount.set(num($event))"
                autocomplete="off"
              />
              <span class="cur-chip">{{ quote().originCurrency }}</span>
            </div>
            <div class="q-rows">
              <div class="q-row"><span>{{ 'agent.rateApplied' | t }}</span><strong>{{ fmt.rateLabel(quote().rate, quote().originCurrency, quote().destCurrency) }}</strong></div>
              <div class="q-row"><span>{{ 'agent.fee' | t }}</span><strong>{{ quote().fee === 0 ? ('transfer.promoFree' | t) : fmt.money(quote().fee, quote().originCurrency, true) }}</strong></div>
              <div class="q-row total"><span>{{ 'agent.totalCharge' | t }}</span><strong>{{ fmt.money(quote().totalToPay, quote().originCurrency, true) }}</strong></div>
            </div>
            <div class="dest-box">
              <span class="dest-label">{{ 'agent.amountToReceive' | t }}</span>
              <div class="dest-row">
                <strong>{{ destNumber() }}</strong>
                <div class="dest-cur">
                  <span class="dest-symbol">{{ destSymbol() }}</span>
                  <span class="dest-code">{{ quote().destCurrency }}</span>
                </div>
              </div>
            </div>
          </section>

          <button type="button" class="btn btn-yellow btn-lg btn-block emit-btn" (click)="submit()">
            <span class="material-symbols-rounded">verified</span>
            {{ 'agent.emitBtn' | t }}
          </button>
          <button type="button" class="btn btn-soft btn-block" (click)="resetForm()">{{ 'common.cancel' | t }}</button>
        </aside>
      </div>
    </div>

    @if (success(); as tx) {
      <div class="modal-backdrop" style="z-index: 1100">
        <div class="modal-panel wide success-panel" role="dialog" aria-modal="true">
          <div class="success-head">
            <span class="success-icon material-symbols-rounded">check_circle</span>
            <div>
              <span class="eyebrow">{{ 'agent.successEyebrow' | t }}</span>
              <h2 class="title-xl">{{ 'agent.successTitle' | t }}</h2>
            </div>
          </div>
          <div class="mtcn-box">
            <span class="eyebrow">{{ 'transfer.mtcnLabel' | t }}</span>
            <strong>{{ fmt.formatMtcn(tx.mtcn) }}</strong>
            <button type="button" class="btn btn-soft btn-sm" (click)="copyMtcn(tx.mtcn)">
              <span class="material-symbols-rounded icon-sm">content_copy</span>{{ 'agent.copyMtcn' | t }}
            </button>
          </div>
          <div class="success-grid">
            <div><span class="eyebrow">{{ 'agent.senderName' | t }}</span><strong>{{ tx.senderName }}</strong></div>
            <div><span class="eyebrow">{{ 'agent.beneficiaryName' | t }}</span><strong>{{ tx.beneficiaryName }}</strong></div>
            <div><span class="eyebrow">{{ 'agent.amountToSend' | t }}</span><strong>{{ fmt.money(tx.amountOrigin, tx.senderCurrency, true) }}</strong></div>
            <div><span class="eyebrow">{{ 'agent.amountToReceive' | t }}</span><strong>{{ fmt.money(tx.amountDest, tx.beneficiaryCurrency, true) }}</strong></div>
            <div><span class="eyebrow">{{ 'agent.totalCharge' | t }}</span><strong>{{ fmt.money(tx.totalPaid, tx.senderCurrency, true) }}</strong></div>
            <div><span class="eyebrow">{{ 'cashier.colStatus' | t }}</span><strong>{{ statusLabel(tx) }}</strong></div>
          </div>
          @if (tx.status === 'EN_REVISION_CUMPLIMIENTO' || tx.status === 'EN_REVISION_KYC') {
            <p class="review-note small">
              <span class="material-symbols-rounded icon-sm">policy</span>{{ 'agent.successReview' | t }}
            </p>
          }
          <div class="row wrap" style="justify-content: flex-end; margin-top: 14px">
            <button type="button" class="btn btn-dark" (click)="printReceipt(tx)">
              <span class="material-symbols-rounded">print</span>{{ 'agent.printReceipt' | t }}
            </button>
            <button type="button" class="btn btn-yellow" (click)="closeSuccess()">
              <span class="material-symbols-rounded">add</span>{{ 'agent.newSend' | t }}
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
    .head-band {
      background: var(--wu-lavender);
      border-radius: 24px;
      padding: 20px 26px;
      margin-bottom: 18px;
    }
    .send-layout {
      display: grid;
      grid-template-columns: minmax(0, 1.3fr) minmax(0, 0.7fr);
      gap: 20px;
      align-items: start;
    }
    .form-col {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .form-card {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .section-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 1.08rem;
    }
    .section-title .material-symbols-rounded {
      font-size: 21px;
    }
    .form-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px 14px;
    }
    .form-grid .field:has(textarea),
    .span-2 {
      grid-column: 1 / -1;
    }
    .form-card:nth-child(1) .form-grid {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .form-card:nth-child(1) .form-grid .field:nth-child(2) {
      grid-column: span 2;
    }
    .form-card:nth-child(1) .field:nth-child(n + 3) {
      grid-column: span 1;
    }
    .muted-ic {
      color: var(--wu-muted-2);
    }
    .delivery-note {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .s4-head {
      align-items: center;
    }
    .pay-grid {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.05fr);
      gap: 12px;
      align-items: end;
    }
    .suffix {
      font-weight: 800;
      color: var(--wu-muted);
      font-size: 0.9rem;
    }
    .change-box {
      background: #fff7cf;
      border-radius: 16px;
      padding: 10px 16px;
      min-height: 76px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 2px;
    }
    .change-box.short {
      background: var(--wu-red-soft);
    }
    .change-box strong {
      font-size: 1.3rem;
      font-weight: 800;
      letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums;
    }
    .short-text {
      color: var(--wu-red);
      font-weight: 700;
    }
    .quote-col {
      display: flex;
      flex-direction: column;
      gap: 12px;
      position: sticky;
      top: 18px;
    }
    .quote-card {
      background: var(--wu-dark);
      color: #fff;
      border-radius: 28px;
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      box-shadow: 0 22px 44px rgba(20, 18, 32, 0.18);
    }
    .quote-card .section-title {
      font-size: 1.08rem;
    }
    .quote-card .section-title .material-symbols-rounded {
      color: var(--wu-yellow);
    }
    .q-label {
      font-size: 0.66rem;
      font-weight: 800;
      letter-spacing: 0.07em;
      text-transform: uppercase;
      color: #d5d4dd;
      margin-top: 4px;
    }
    .amount-input {
      display: flex;
      align-items: center;
      gap: 10px;
      background: #fff;
      color: var(--wu-ink);
      border-radius: 10px;
      padding: 8px 14px;
    }
    .amount-input input {
      flex: 1;
      min-width: 0;
      border: none;
      outline: none;
      background: transparent;
      font-size: clamp(1.7rem, 3vw, 2.2rem);
      font-weight: 800;
      letter-spacing: -0.02em;
      padding: 4px 0;
      font-variant-numeric: tabular-nums;
      color: var(--wu-ink);
    }
    .cur-chip {
      background: var(--wu-lavender);
      color: var(--wu-ink);
      border-radius: 999px;
      padding: 5px 12px;
      font-size: 0.72rem;
      font-weight: 800;
      flex-shrink: 0;
    }
    .q-rows {
      display: flex;
      flex-direction: column;
      gap: 6px;
      background: rgba(255, 255, 255, 0.07);
      border-radius: 12px;
      padding: 12px 14px;
    }
    .q-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      font-size: 0.8rem;
      color: #d5d4dd;
    }
    .q-row strong {
      color: #fff;
      text-align: right;
      font-size: 0.82rem;
    }
    .q-row.total {
      border-top: 1px solid rgba(255, 255, 255, 0.12);
      padding-top: 6px;
      margin-top: 2px;
    }
    .q-row.total strong {
      font-size: 0.95rem;
      font-weight: 800;
    }
    .dest-box {
      background: var(--wu-yellow);
      color: var(--wu-black);
      border-radius: 10px;
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .dest-label {
      font-size: 0.66rem;
      font-weight: 800;
      letter-spacing: 0.07em;
      text-transform: uppercase;
    }
    .dest-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .dest-row strong {
      font-size: clamp(1.7rem, 3.2vw, 2.25rem);
      font-weight: 800;
      letter-spacing: -0.03em;
      line-height: 1.1;
      font-variant-numeric: tabular-nums;
    }
    .dest-cur {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      line-height: 1.1;
      font-weight: 800;
    }
    .dest-symbol {
      font-size: 1.25rem;
    }
    .dest-code {
      font-size: 0.82rem;
      letter-spacing: 0.04em;
    }
    .emit-btn {
      margin-top: 4px;
      white-space: normal;
    }
    .success-panel {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .success-head {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .success-icon {
      font-size: 42px;
      color: var(--wu-green);
    }
    .mtcn-box {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      background: var(--wu-dark);
      color: #fff;
      border-radius: 18px;
      padding: 14px 18px;
    }
    .mtcn-box .eyebrow {
      color: #c9c8d2;
      width: 100%;
    }
    .mtcn-box strong {
      font-size: 1.7rem;
      font-weight: 800;
      letter-spacing: 0.06em;
      color: var(--wu-yellow);
      font-variant-numeric: tabular-nums;
      flex: 1;
      min-width: 200px;
    }
    .success-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    .success-grid > div {
      background: var(--wu-lavender);
      border-radius: 14px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 2px;
      word-break: break-word;
    }
    .success-grid strong {
      font-size: 0.86rem;
    }
    .review-note {
      display: flex;
      align-items: flex-start;
      gap: 6px;
      background: #fff5f4;
      color: #8f1d14;
      border-radius: 12px;
      padding: 10px 12px;
    }
    @media (max-width: 1000px) {
      .send-layout {
        grid-template-columns: 1fr;
      }
      .quote-col {
        position: static;
        order: -1;
      }
    }
    @media (max-width: 720px) {
      .form-grid,
      .form-card:nth-child(1) .form-grid {
        grid-template-columns: 1fr;
      }
      .form-card:nth-child(1) .form-grid .field:nth-child(2) {
        grid-column: auto;
      }
      .pay-grid {
        grid-template-columns: 1fr;
      }
      .success-grid {
        grid-template-columns: 1fr;
      }
      .head-band {
        padding: 16px 18px;
      }
    }
  `,
})
export class AgentSendPage {
  private readonly auth = inject(AuthService);
  private readonly transfer = inject(TransferService);
  private readonly fx = inject(FxService);
  private readonly pdf = inject(PdfService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  readonly fmt = inject(FormatService);

  readonly countries = COUNTRIES;
  readonly user = this.auth.currentUser;
  readonly submitted = signal(false);
  readonly success = signal<Transaction | null>(null);

  readonly senderDocument = signal('');
  readonly senderName = signal('');
  readonly senderPhone = signal('');
  readonly senderCountry = signal('US');
  readonly senderKycLevel = signal<0 | 1 | 2>(1);
  readonly destCountry = signal('ES');
  readonly beneficiaryCity = signal('');
  readonly beneficiaryName = signal('');
  readonly amount = signal(450);
  readonly cashReceived = signal(500);
  readonly cardAmount = signal(0);

  readonly quote = computed(() =>
    this.fx.quote({
      originCountry: this.senderCountry(),
      destCountry: this.destCountry(),
      amount: this.amount(),
      deliveryMethod: 'cash',
      channel: 'agent',
    }),
  );

  readonly originSymbol = computed(() => currencyByCode(this.quote().originCurrency).symbol);
  readonly destSymbol = computed(() => currencyByCode(this.quote().destCurrency).symbol);

  readonly destNumber = computed(() => {
    const q = this.quote();
    return this.fmt.number(q.amountDest, currencyByCode(q.destCurrency).decimals);
  });

  readonly paymentSufficient = computed(() => this.cashReceived() + this.cardAmount() + 0.001 >= this.quote().totalToPay);
  readonly shortBy = computed(() => Math.max(0, roundTo(this.quote().totalToPay - this.cashReceived() - this.cardAmount(), 2)));
  readonly change = computed(() => (this.paymentSufficient() ? roundTo(this.cashReceived() + this.cardAmount() - this.quote().totalToPay, 2) : 0));

  readonly checks = computed(() => ({
    senderDocument: this.senderDocument().trim().length >= 4,
    senderName: this.senderName().trim().length >= 3,
    beneficiaryName: this.beneficiaryName().trim().length >= 3,
    city: this.beneficiaryCity().trim().length >= 2,
  }));

  readonly formValid = computed(() => {
    const c = this.checks();
    return c.senderDocument && c.senderName && c.beneficiaryName && c.city && this.amount() > 0 && this.paymentSufficient();
  });

  private tr(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t(key, params);
  }

  num(value: unknown): number {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }

  setKyc(value: unknown): void {
    const n = Number(value);
    this.senderKycLevel.set(n === 0 ? 0 : n === 2 ? 2 : 1);
  }

  submit(): void {
    this.submitted.set(true);
    const agent = this.user();
    if (!agent) return;
    if (!this.formValid()) {
      this.toast.error(this.tr(this.paymentSufficient() ? 'validation.fixFields' : 'agent.errPayment'));
      return;
    }
    const res = this.transfer.createAgentTransfer(
      {
        senderName: this.senderName(),
        senderDocument: this.senderDocument(),
        senderPhone: this.senderPhone(),
        senderCountry: this.senderCountry(),
        senderKycLevel: this.senderKycLevel(),
        beneficiaryName: this.beneficiaryName(),
        destCountry: this.destCountry(),
        beneficiaryCity: this.beneficiaryCity(),
        amount: this.amount(),
        deliveryMethod: 'cash',
        cashReceived: this.cashReceived(),
        cardAmount: this.cardAmount(),
        agentId: agent.id,
      },
      agent,
    );
    if (!res.ok) {
      const key =
        res.error === 'insufficient_payment'
          ? 'agent.errPayment'
          : res.error === 'invalid_data'
            ? 'agent.errorInvalid'
            : 'transfer.errorGeneric';
      this.toast.error(this.tr(key));
      return;
    }
    this.success.set(res.data);
    this.toast.success(this.tr('agent.successToast', { mtcn: this.fmt.formatMtcn(res.data.mtcn) }));
  }

  resetForm(): void {
    this.senderDocument.set('');
    this.senderName.set('');
    this.senderPhone.set('');
    this.senderCountry.set('US');
    this.senderKycLevel.set(1);
    this.destCountry.set('ES');
    this.beneficiaryCity.set('');
    this.beneficiaryName.set('');
    this.amount.set(450);
    this.cashReceived.set(500);
    this.cardAmount.set(0);
    this.submitted.set(false);
  }

  closeSuccess(): void {
    this.success.set(null);
    this.resetForm();
  }

  statusLabel(tx: Transaction): string {
    return this.i18n.t(`status.${tx.status}`);
  }

  async copyMtcn(mtcn: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(mtcn);
      this.toast.success(this.tr('agent.mtcnCopied'));
    } catch {
      this.toast.info(this.fmt.formatMtcn(mtcn));
    }
  }

  async printReceipt(tx: Transaction): Promise<void> {
    await this.pdf.downloadReceipt(tx);
  }
}
