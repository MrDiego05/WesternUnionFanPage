import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '../../core/i18n/t.pipe';
import { I18nService } from '../../core/i18n/i18n.service';
import { AuthService } from '../../core/services/auth.service';
import { TransferService } from '../../core/services/transfer.service';
import { FxService } from '../../core/services/fx.service';
import { FormatService } from '../../core/format.service';
import { ToastService } from '../../core/services/toast.service';
import { PdfService } from '../../core/services/pdf.service';
import { StatusBadge } from '../../shared/status-badge';
import { COUNTRIES, countryByCode, currencyByCode } from '../../core/currency';
import { Beneficiary, DeliveryMethod, Transaction } from '../../core/models';

@Component({
  selector: 'app-transfer-page',
  imports: [ReactiveFormsModule, FormsModule, RouterLink, TranslatePipe, StatusBadge],
  template: `
    @if (successTx(); as tx) {
      <div class="page page-narrow">
        <div class="success-card card">
          <div class="success-icon">
            <span class="material-symbols-rounded">check</span>
          </div>
          <h1 class="page-title succ-title">
            @if (isHeld(tx)) {
              {{ 'transfer.successReview' | t }}
            } @else if (tx.status === 'COBRADO') {
              {{ 'transfer.successCredited' | t }}
            } @else {
              {{ 'transfer.successTitle' | t }}
            }
          </h1>
          <p class="page-subtitle succ-sub">
            @if (isHeld(tx)) {
              {{ 'transfer.successReviewText' | t }}
            } @else {
              {{ 'transfer.successText' | t: { name: tx.beneficiaryName } }}
            }
          </p>

          <div class="mtcn-box">
            <span class="eyebrow">{{ 'transfer.mtcnLabel' | t }}</span>
            <strong>{{ fmt.formatMtcn(tx.mtcn) }}</strong>
            <app-status-badge [status]="tx.status" />
          </div>

          <div class="success-grid">
            <div class="panel-lavender">
              <span class="eyebrow">{{ 'transfer.summary.amountSent' | t }}</span>
              <strong>{{ fmt.money(tx.amountOrigin, tx.senderCurrency, true) }}</strong>
              <span class="small muted">{{ 'transfer.summary.fee' | t }}: {{ tx.fee === 0 ? ('transfer.promoFree' | t) : fmt.money(tx.fee, tx.senderCurrency, true) }}</span>
            </div>
            <div class="panel-lavender highlight">
              <span class="eyebrow">{{ 'transfer.summary.amountReceive' | t }}</span>
              <strong>{{ fmt.money(tx.amountDest, tx.beneficiaryCurrency, true) }}</strong>
              <span class="small muted">{{ fmt.country(tx.beneficiaryCountry) }} · {{ 'delivery.' + tx.deliveryMethod | t }}</span>
            </div>
          </div>

          <div class="success-actions">
            <button type="button" class="btn btn-dark" (click)="downloadPdf(tx)">
              <span class="material-symbols-rounded">picture_as_pdf</span>
              {{ 'transfer.downloadPdf' | t }}
            </button>
            <a routerLink="/app/movimientos" class="btn btn-soft">{{ 'transfer.viewMovements' | t }}</a>
            <button type="button" class="btn btn-yellow" (click)="resetTransfer()">
              {{ 'transfer.newTransfer' | t }}
            </button>
          </div>
          <p class="small muted center">
            {{ 'transfer.receiptSent' | t }}
          </p>
        </div>
      </div>
    } @else {
      <div class="page">
        <div class="page-head">
          <h1 class="page-title">{{ 'transfer.title' | t }}</h1>
        </div>

        @if (user() && user()!.kycStatus !== 'aprobado') {
          <div class="kyc-alert" role="alert">
            <span class="material-symbols-rounded">verified_user</span>
            <div class="grow">
              <strong>{{ 'transfer.kycPendingTitle' | t }}</strong>
              <p class="small">{{ 'transfer.kycPendingText' | t }}</p>
            </div>
            <a routerLink="/app/perfil" class="btn btn-dark btn-sm">{{ 'transfer.completeKyc' | t }}</a>
          </div>
        }

        <div class="transfer-layout">
          <div class="col-main">
            <section class="card calc-card">
              <h2 class="section-title">{{ 'transfer.calculator' | t }}</h2>

              <div class="amount-panel">
                <div class="row-between">
                  <label class="eyebrow" for="send-amount">{{ 'transfer.youSend' | t }}</label>
                  <div class="country-select">
                    <select
                      aria-label="País de origen"
                      [ngModel]="originCountry()"
                      (ngModelChange)="changeOrigin($event)"
                      name="originCountry"
                    >
                      @for (c of countries; track c.code) {
                        <option [value]="c.code">{{ c.flag }} {{ fmt.country(c.code) }} · {{ c.currency }}</option>
                      }
                    </select>
                  </div>
                </div>
                <div class="amount-line">
                  <span class="cur-symbol">{{ originInfo().currency === 'EUR' ? '€' : originInfo().currency === 'GBP' ? '£' : '$' }}</span>
                  @if (!reverse()) {
                    <input
                      id="send-amount"
                      class="amount-input"
                      type="number"
                      min="1"
                      step="1"
                      inputmode="decimal"
                      [ngModel]="amount()"
                      (ngModelChange)="setAmount($event)"
                      name="amount"
                    />
                  } @else {
                    <span class="amount-readonly">{{ fmt.number(quote().amountOrigin, originCurrencyDecimals()) }}</span>
                  }
                  <span class="cur-code">{{ originInfo().currency }}</span>
                </div>
              </div>

              <div class="rate-row">
                <span class="rate-line"></span>
                <div class="rate-pill">
                  <span class="material-symbols-rounded icon-sm">trending_up</span>
                  <span>{{ fmt.rateLabel(quote().rate, quote().originCurrency, quote().destCurrency) }}</span>
                  @if (lockActive()) {
                    <span class="lock-chip">
                      <span class="material-symbols-rounded" style="font-size: 14px">lock_clock</span>
                      {{ fx.remainingLabel() }}
                    </span>
                  } @else {
                    <button type="button" class="refresh-btn" (click)="refreshRates()" [attr.aria-label]="'transfer.refreshRate' | t">
                      <span class="material-symbols-rounded" style="font-size: 15px">refresh</span>
                    </button>
                  }
                </div>
                <span class="rate-line"></span>
              </div>

              <div class="amount-panel dest">
                <div class="row-between">
                  <span class="eyebrow">{{ 'transfer.recipientGets' | t }}</span>
                  <div class="country-select">
                    <select
                      aria-label="País de destino"
                      [ngModel]="destCountry()"
                      (ngModelChange)="changeDest($event)"
                      name="destCountry"
                    >
                      @for (c of countries; track c.code) {
                        <option [value]="c.code">{{ c.flag }} {{ fmt.country(c.code) }} · {{ c.currency }}</option>
                      }
                    </select>
                  </div>
                </div>
                <div class="amount-line">
                  <span class="cur-symbol">{{ destInfo().currency === 'EUR' ? '€' : destInfo().currency === 'GBP' ? '£' : '$' }}</span>
                  @if (!reverse()) {
                    <span class="amount-readonly">{{ fmt.number(quote().amountDest, destCurrencyDecimals()) }}</span>
                  } @else {
                    <input
                      class="amount-input"
                      type="number"
                      min="1"
                      step="1"
                      inputmode="decimal"
                      [ngModel]="amount()"
                      (ngModelChange)="setAmount($event)"
                      name="amountReverse"
                    />
                  }
                  <span class="cur-code">{{ destInfo().currency }}</span>
                </div>
              </div>

              <div class="reverse-row">
                <span class="small muted">
                  {{ 'transfer.fxUpdated' | t: { time: fmt.time(fx.ratesUpdatedAt()) } }}
                </span>
                <button type="button" class="btn-link reverse-btn" (click)="toggleReverse()">
                  <span class="material-symbols-rounded icon-sm">swap_horiz</span>
                  {{ (reverse() ? 'transfer.fixSendAmount' : 'transfer.fixReceiveAmount') | t }}
                </button>
              </div>
            </section>

            <section class="card">
              <div class="row-between" style="margin-bottom: 14px">
                <h2 class="section-title">{{ 'transfer.delivery.title' | t }}</h2>
                <span class="eyebrow">{{ 'transfer.delivery.pickOne' | t }}</span>
              </div>
              <div class="delivery-grid" role="radiogroup" [attr.aria-label]="'transfer.delivery.title' | t">
                @for (m of deliveryOptions; track m.value) {
                  <button
                    type="button"
                    class="delivery-card"
                    role="radio"
                    [attr.aria-checked]="deliveryMethod() === m.value"
                    [class.selected]="deliveryMethod() === m.value"
                    (click)="setDelivery(m.value)"
                  >
                    <span class="delivery-icon material-symbols-rounded">{{ m.icon }}</span>
                    <span class="delivery-copy">
                      <strong>{{ m.labelKey | t }}</strong>
                      <span class="small muted">{{ m.hintKey | t }}</span>
                    </span>
                    <span class="radio-mark" aria-hidden="true"></span>
                  </button>
                }
              </div>
            </section>
          </div>

          <aside class="col-side">
            <section class="card ben-card">
              <div class="row-between" style="margin-bottom: 12px">
                <h2 class="section-title">{{ 'ben.title' | t }}</h2>
                <button type="button" class="btn-link" (click)="openNewBeneficiary()">+ {{ 'ben.new' | t }}</button>
              </div>
              <div class="ben-list">
                @for (b of beneficiaries(); track b.id) {
                  <button
                    type="button"
                    class="ben-item"
                    [class.selected]="selectedBeneficiaryId() === b.id"
                    (click)="selectBeneficiary(b)"
                    [attr.aria-pressed]="selectedBeneficiaryId() === b.id"
                  >
                    <span class="ben-avatar">
                      @if (b.avatar) {
                        <img [src]="b.avatar" [alt]="b.name" />
                      } @else {
                        <span class="avatar-fallback">{{ fmt.initials(b.name) }}</span>
                      }
                    </span>
                    <span class="ben-name">{{ b.name }}</span>
                    <span class="ben-country">{{ fmt.country(b.countryCode) }}</span>
                  </button>
                }
                <button type="button" class="ben-item add" (click)="openNewBeneficiary()">
                  <span class="ben-avatar add-avatar">
                    <span class="material-symbols-rounded">person_add</span>
                  </span>
                  <span class="ben-name">{{ 'ben.other' | t }}</span>
                  <span class="ben-country">{{ 'ben.add' | t }}</span>
                </button>
              </div>
              @if (beneficiaries().length > 0) {
                <button type="button" class="btn-link small manage-link" (click)="openManage()">
                  {{ 'ben.manage' | t }}
                </button>
              } @else {
                <p class="small muted">{{ 'ben.empty' | t }}</p>
              }
            </section>

            <section class="card summary-card">
              <div class="row-between" style="margin-bottom: 10px">
                <h2 class="section-title">{{ 'transfer.summary.title' | t }}</h2>
                <span class="material-symbols-rounded muted">receipt_long</span>
              </div>
              @if (isFirstTransfer()) {
                <span class="badge badge-yellow" style="margin-bottom: 8px">{{ 'transfer.firstPromo' | t }}</span>
              }
              <div class="sum-row">
                <span>{{ 'transfer.summary.sendAmount' | t }}</span>
                <strong>{{ fmt.money(quote().amountOrigin, quote().originCurrency, true) }}</strong>
              </div>
              <div class="sum-row">
                <span>{{ 'transfer.summary.fee' | t }}</span>
                <strong>
                  @if (quote().fee === 0) {
                    {{ 'transfer.promoFree' | t }}
                  } @else {
                    {{ fmt.money(quote().fee, quote().originCurrency, true) }}
                  }
                </strong>
              </div>
              <div class="sum-row">
                <span>{{ 'transfer.summary.rate' | t }}</span>
                <strong class="rate-text">{{ fmt.rateLabel(quote().rate, quote().originCurrency, quote().destCurrency) }}</strong>
              </div>
              <div class="sum-row">
                <span>{{ 'transfer.summary.eta' | t }}</span>
                <strong>{{ deliveryEtaKey() | t }}</strong>
              </div>
              <hr class="divider" />
              <div class="total-row">
                <span>{{ 'transfer.summary.total' | t }}</span>
                <strong>{{ fmt.money(quote().totalToPay, quote().originCurrency) }} {{ quote().originCurrency }}</strong>
              </div>
              <button
                type="button"
                class="btn btn-yellow btn-block btn-lg continue-btn"
                [disabled]="!canContinue()"
                (click)="openPayment()"
              >
                {{ 'transfer.continuePayment' | t }}
                <span class="material-symbols-rounded">arrow_forward</span>
              </button>
              @if (!selectedBeneficiary()) {
                <p class="small hint-warn">{{ 'transfer.pickBeneficiary' | t }}</p>
              }
              <p class="small muted limit-note">
                <span class="material-symbols-rounded icon-sm">info</span>
                {{ 'transfer.limitNote' | t }}
              </p>
            </section>
          </aside>
        </div>
      </div>
    }

    <!-- Modal: pago -->
    @if (paymentOpen()) {
      <div class="modal-backdrop" (click)="cancelPayment()">
        <div class="modal-panel wide" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="row-between" style="margin-bottom: 10px">
            <h2 class="title-xl">{{ 'payment.title' | t }}</h2>
            <button type="button" class="icon-btn" (click)="cancelPayment()" [attr.aria-label]="'common.close' | t">
              <span class="material-symbols-rounded">close</span>
            </button>
          </div>

          <div class="lock-banner" [class.expired]="lockExpired()">
            <span class="material-symbols-rounded">{{ lockExpired() ? 'timer_off' : 'lock_clock' }}</span>
            @if (lockExpired()) {
              <div class="grow">
                <strong>{{ 'transfer.lockExpiredTitle' | t }}</strong>
                <div class="small">{{ 'transfer.lockExpiredText' | t }}</div>
              </div>
              <button type="button" class="btn btn-soft btn-sm" (click)="refreshLock()">{{ 'transfer.refreshQuote' | t }}</button>
            } @else {
              <div class="grow">
                <strong>{{ 'transfer.lockActiveTitle' | t }}</strong>
                <div class="small">
                  {{ 'transfer.lockActiveText' | t: { rate: fmt.rateLabel(quote().rate, quote().originCurrency, quote().destCurrency), time: fx.remainingLabel() } }}
                </div>
              </div>
              <span class="timer">{{ fx.remainingLabel() }}</span>
            }
          </div>

          <div class="pay-summary">
            <div>
              <span class="eyebrow">{{ 'transfer.payTo' | t }}</span>
              <strong>{{ selectedBeneficiary()?.name }}</strong>
              <span class="small muted">{{ fmt.country(destCountry()) }} · {{ 'delivery.' + deliveryMethod() | t }}</span>
            </div>
            <div class="text-right">
              <span class="eyebrow">{{ 'transfer.summary.total' | t }}</span>
              <strong class="pay-total">{{ fmt.money(quote().totalToPay, quote().originCurrency, true) }}</strong>
              <span class="small muted">{{ 'transfer.summary.amountReceive' | t }}: {{ fmt.money(quote().amountDest, quote().destCurrency, true) }}</span>
            </div>
          </div>

          <h3 class="section-title" style="font-size: 1rem; margin: 4px 0 10px">{{ 'payment.chooseMethod' | t }}</h3>
          <div class="pay-options" role="radiogroup" [attr.aria-label]="'payment.chooseMethod' | t">
            @for (pm of savedMethods(); track pm.id) {
              <button
                type="button"
                class="pay-option"
                role="radio"
                [attr.aria-checked]="paymentChoice() === pm.id"
                [class.selected]="paymentChoice() === pm.id"
                (click)="paymentChoice.set(pm.id)"
              >
                <span class="pm-brand" [class.bank]="pm.type === 'bank'">{{ pm.brand }}</span>
                <span class="grow">
                  <strong>{{ pm.label }}</strong>
                  <span class="small muted">
                    {{ pm.type === 'card' ? (('payment.expires' | t) + ' ' + pm.expiry) : ('payment.sepaAccount' | t) }}
                    @if (pm.primary) {
                      · {{ 'payment.primary' | t }}
                    }
                  </span>
                </span>
                <span class="radio-mark" aria-hidden="true"></span>
              </button>
            }
            <button
              type="button"
              class="pay-option"
              role="radio"
              [attr.aria-checked]="paymentChoice() === 'new_card'"
              [class.selected]="paymentChoice() === 'new_card'"
              (click)="paymentChoice.set('new_card')"
            >
              <span class="pm-brand new"><span class="material-symbols-rounded icon-sm">add_card</span></span>
              <span class="grow">
                <strong>{{ 'payment.newCard' | t }}</strong>
                <span class="small muted">{{ 'payment.newCardHint' | t }}</span>
              </span>
              <span class="radio-mark" aria-hidden="true"></span>
            </button>
            <button
              type="button"
              class="pay-option"
              role="radio"
              [attr.aria-checked]="paymentChoice() === 'bank_transfer'"
              [class.selected]="paymentChoice() === 'bank_transfer'"
              (click)="paymentChoice.set('bank_transfer')"
            >
              <span class="pm-brand bank"><span class="material-symbols-rounded icon-sm">account_balance</span></span>
              <span class="grow">
                <strong>{{ 'payment.bankTransfer' | t }}</strong>
                <span class="small muted">{{ 'payment.bankTransferHint' | t }}</span>
              </span>
              <span class="radio-mark" aria-hidden="true"></span>
            </button>
          </div>

          @if (paymentChoice() === 'new_card') {
            <div class="new-card-form">
              <div class="field">
                <label class="field-label" for="card-number">{{ 'payment.cardNumber' | t }}</label>
                <div class="input-wrap">
                  <input id="card-number" [(ngModel)]="newCard.number" name="cardNumber" inputmode="numeric" maxlength="19" placeholder="4242 4242 4242 4242" autocomplete="off" />
                </div>
              </div>
              <div class="field">
                <label class="field-label" for="card-holder">{{ 'payment.cardHolder' | t }}</label>
                <div class="input-wrap">
                  <input id="card-holder" [(ngModel)]="newCard.holder" name="cardHolder" placeholder="CARLOS ALBERTO MENDOZA" autocomplete="off" />
                </div>
              </div>
              <div class="grid-2">
                <div class="field">
                  <label class="field-label" for="card-expiry">{{ 'payment.expiry' | t }}</label>
                  <div class="input-wrap">
                    <input id="card-expiry" [(ngModel)]="newCard.expiry" name="cardExpiry" placeholder="MM/YY" maxlength="5" autocomplete="off" />
                  </div>
                </div>
                <div class="field">
                  <label class="field-label" for="card-cvv">{{ 'payment.cvv' | t }}</label>
                  <div class="input-wrap">
                    <input id="card-cvv" [(ngModel)]="newCard.cvv" name="cardCvv" type="password" inputmode="numeric" maxlength="4" placeholder="•••" autocomplete="off" />
                  </div>
                </div>
              </div>
              <button type="button" class="btn-link small" (click)="fillTestCard()">{{ 'payment.useTestCard' | t }}</button>
            </div>
          }

          @if (paymentChoice() === 'bank_transfer') {
            <div class="bank-note">
              <span class="material-symbols-rounded">account_balance</span>
              <p class="small">{{ 'payment.bankTransferInfo' | t }}</p>
            </div>
          }

          <div class="secure-note">
            <span class="material-symbols-rounded icon-sm">lock</span>
            <span class="small muted">{{ 'payment.pciNote' | t }}</span>
          </div>

          @if (paymentError()) {
            <p class="error-box" role="alert">
              <span class="material-symbols-rounded icon-sm">error</span>
              {{ paymentError() }}
            </p>
          }

          <div class="pay-actions">
            <button type="button" class="btn btn-soft" (click)="cancelPayment()">{{ 'common.cancel' | t }}</button>
            <button type="button" class="btn btn-yellow btn-lg grow" [disabled]="lockExpired() || processing()" (click)="confirmPayment()">
              <span class="material-symbols-rounded">{{ processing() ? 'hourglass_top' : 'lock' }}</span>
              {{ processing() ? ('payment.processing' | t) : ('payment.confirm' | t) }}
            </button>
          </div>
        </div>
      </div>
    }

    <!-- Modal: beneficiarios (lista / formulario) -->
    @if (benModal() === 'list') {
      <div class="modal-backdrop" (click)="benModal.set(null)">
        <div class="modal-panel" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="row-between" style="margin-bottom: 14px">
            <h2 class="title-xl">{{ 'ben.manageTitle' | t }}</h2>
            <button type="button" class="icon-btn" (click)="benModal.set(null)" [attr.aria-label]="'common.close' | t">
              <span class="material-symbols-rounded">close</span>
            </button>
          </div>
          <div class="manage-list">
            @for (b of beneficiaries(); track b.id) {
              <div class="manage-row">
                <span class="ben-avatar small-avatar">
                  @if (b.avatar) {
                    <img [src]="b.avatar" [alt]="b.name" />
                  } @else {
                    <span class="avatar-fallback">{{ fmt.initials(b.name) }}</span>
                  }
                </span>
                <div class="grow">
                  <strong>{{ b.name }}</strong>
                  <div class="small muted">{{ fmt.country(b.countryCode) }} · {{ b.city }} · {{ 'delivery.' + b.deliveryMethod | t }}</div>
                </div>
                <button type="button" class="icon-btn soft" (click)="openEditBeneficiary(b)" [attr.aria-label]="'common.edit' | t">
                  <span class="material-symbols-rounded icon-sm">edit</span>
                </button>
                <button type="button" class="icon-btn soft" (click)="deleteBeneficiary(b)" [attr.aria-label]="'common.delete' | t">
                  <span class="material-symbols-rounded icon-sm">delete</span>
                </button>
              </div>
            } @empty {
              <p class="muted small">{{ 'ben.empty' | t }}</p>
            }
          </div>
          <button type="button" class="btn btn-yellow btn-block" (click)="openNewBeneficiary()">
            + {{ 'ben.new' | t }}
          </button>
        </div>
      </div>
    }

    @if (benModal() === 'form') {
      <div class="modal-backdrop" (click)="benModal.set(null)">
        <div class="modal-panel" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="row-between" style="margin-bottom: 14px">
            <h2 class="title-xl">{{ (editingBeneficiaryId() ? 'ben.editTitle' : 'ben.newTitle') | t }}</h2>
            <button type="button" class="icon-btn" (click)="benModal.set(null)" [attr.aria-label]="'common.close' | t">
              <span class="material-symbols-rounded">close</span>
            </button>
          </div>
          <form [formGroup]="benForm" (ngSubmit)="saveBeneficiary()" novalidate class="stack">
            <div class="field">
              <label class="field-label" for="ben-name">{{ 'ben.name' | t }}</label>
              <div class="input-wrap">
                <input id="ben-name" formControlName="name" [placeholder]="'ben.namePlaceholder' | t" />
              </div>
              @if (benForm.controls.name.touched && benForm.controls.name.invalid) {
                <span class="field-error">{{ 'validation.required' | t }}</span>
              }
            </div>
            <div class="grid-2">
              <div class="field">
                <label class="field-label" for="ben-country">{{ 'ben.country' | t }}</label>
                <div class="input-wrap">
                  <select id="ben-country" formControlName="countryCode">
                    @for (c of countries; track c.code) {
                      <option [value]="c.code">{{ c.flag }} {{ fmt.country(c.code) }} ({{ c.currency }})</option>
                    }
                  </select>
                </div>
              </div>
              <div class="field">
                <label class="field-label" for="ben-city">{{ 'ben.city' | t }}</label>
                <div class="input-wrap">
                  <input id="ben-city" formControlName="city" [placeholder]="'ben.cityPlaceholder' | t" />
                </div>
                @if (benForm.controls.city.touched && benForm.controls.city.invalid) {
                  <span class="field-error">{{ 'validation.required' | t }}</span>
                }
              </div>
            </div>
            <div class="field">
              <label class="field-label" for="ben-delivery">{{ 'ben.delivery' | t }}</label>
              <div class="input-wrap">
                <select id="ben-delivery" formControlName="deliveryMethod">
                  <option value="cash">{{ 'delivery.cash' | t }}</option>
                  <option value="bank">{{ 'delivery.bank' | t }}</option>
                  <option value="wallet">{{ 'delivery.wallet' | t }}</option>
                </select>
              </div>
            </div>
            <div class="grid-2">
              <div class="field">
                <label class="field-label" for="ben-phone">{{ 'ben.phone' | t }}</label>
                <div class="input-wrap">
                  <input id="ben-phone" formControlName="phone" placeholder="+52 55 0000 0000" />
                </div>
              </div>
              <div class="field">
                <label class="field-label" for="ben-bank">{{ 'ben.bank' | t }}</label>
                <div class="input-wrap">
                  <input id="ben-bank" formControlName="bank" [placeholder]="'ben.bankPlaceholder' | t" />
                </div>
              </div>
            </div>
            <div class="field">
              <label class="field-label" for="ben-account">{{ 'ben.account' | t }}</label>
              <div class="input-wrap">
                <input id="ben-account" formControlName="accountNumber" [placeholder]="'ben.accountPlaceholder' | t" />
              </div>
            </div>
            <div class="row wrap" style="justify-content: flex-end">
              @if (benModal() === 'form') {
                <button type="button" class="btn btn-soft" (click)="benModal.set(null)">{{ 'common.cancel' | t }}</button>
              }
              <button type="submit" class="btn btn-yellow">{{ 'common.save' | t }}</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: `
    .transfer-layout {
      display: grid;
      grid-template-columns: minmax(0, 1.3fr) minmax(0, 0.9fr);
      gap: 20px;
      align-items: start;
    }
    .col-main,
    .col-side {
      display: flex;
      flex-direction: column;
      gap: 18px;
      min-width: 0;
    }
    .calc-card {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .amount-panel {
      background: var(--wu-lavender);
      border-radius: 20px;
      padding: 14px 18px 12px;
    }
    .country-select select {
      border: none;
      background: #fff;
      border-radius: 999px;
      padding: 7px 28px 7px 12px;
      font-weight: 800;
      font-size: 0.8rem;
      max-width: 190px;
      border: 1px solid rgba(0, 0, 0, 0.04);
    }
    .amount-line {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-top: 2px;
    }
    .amount-line .cur-symbol {
      font-size: clamp(1.6rem, 3vw, 2.3rem);
      font-weight: 700;
      color: var(--wu-muted);
      line-height: 1;
    }
    .amount-input {
      border: none;
      background: transparent;
      outline: none;
      font-size: clamp(1.8rem, 3.4vw, 2.35rem);
      font-weight: 800;
      letter-spacing: -0.03em;
      width: 100%;
      min-width: 0;
      padding: 0 4px;
      line-height: 1.15;
      -moz-appearance: textfield;
    }
    .amount-input::-webkit-outer-spin-button,
    .amount-input::-webkit-inner-spin-button {
      -webkit-appearance: none;
      margin: 0;
    }
    .amount-readonly {
      flex: 1;
      font-size: clamp(1.8rem, 3.4vw, 2.35rem);
      font-weight: 800;
      letter-spacing: -0.03em;
      line-height: 1.15;
      padding: 0 4px;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cur-code {
      font-weight: 800;
      font-size: 0.82rem;
      background: #fff;
      padding: 6px 10px;
      border-radius: 999px;
      color: var(--wu-muted);
      margin-left: auto;
    }
    .rate-row {
      display: flex;
      align-items: center;
      gap: 10px;
      margin: -4px 0;
    }
    .rate-line {
      flex: 1;
      height: 1px;
      background: var(--wu-border);
    }
    .rate-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: var(--wu-lavender);
      border-radius: 999px;
      padding: 6px 12px;
      font-size: 0.75rem;
      font-weight: 800;
      white-space: nowrap;
    }
    .lock-chip {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      background: var(--wu-yellow);
      color: #111;
      border-radius: 999px;
      padding: 2px 7px;
      font-size: 0.68rem;
      margin-left: 2px;
    }
    .refresh-btn {
      border: none;
      background: #fff;
      border-radius: 50%;
      width: 24px;
      height: 24px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0;
    }
    .reverse-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .reverse-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 0.78rem;
    }
    .delivery-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
    }
    .delivery-card {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
      text-align: left;
      background: var(--wu-lavender);
      border: 2px solid transparent;
      border-radius: 20px;
      padding: 16px 14px;
      min-height: 118px;
      transition: all 0.16s ease;
    }
    .delivery-card:hover {
      background: var(--wu-lavender-2);
    }
    .delivery-card.selected {
      border-color: var(--wu-black);
      background: #fff;
      box-shadow: 0 10px 24px rgba(20, 18, 32, 0.1);
    }
    .delivery-icon {
      font-size: 24px;
    }
    .delivery-copy {
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    .delivery-copy strong {
      font-size: 0.86rem;
      line-height: 1.2;
    }
    .radio-mark {
      position: absolute;
      top: 14px;
      right: 14px;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      border: 1.5px solid var(--wu-lavender-3);
      background: #fff;
      flex-shrink: 0;
    }
    .selected .radio-mark,
    .delivery-card.selected .radio-mark {
      border-color: var(--wu-black);
      background: radial-gradient(circle, #111 0 45%, #fff 50%);
    }
    .ben-list {
      display: flex;
      gap: 10px;
      overflow-x: auto;
      padding-bottom: 4px;
    }
    .ben-item {
      border: 2px solid transparent;
      background: transparent;
      border-radius: 18px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      width: 86px;
      flex-shrink: 0;
      padding: 8px 4px;
      text-align: center;
    }
    .ben-item:hover {
      background: var(--wu-lavender);
    }
    .ben-item.selected {
      background: var(--wu-lavender);
      border-color: var(--wu-black);
    }
    .ben-avatar {
      width: 54px;
      height: 54px;
      border-radius: 50%;
      overflow: hidden;
      background: var(--wu-lavender-2);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border: 2px solid #fff;
      box-shadow: 0 4px 10px rgba(20, 18, 32, 0.08);
    }
    .ben-avatar img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .avatar-fallback {
      font-weight: 800;
      font-size: 0.9rem;
      color: var(--wu-ink);
    }
    .add-avatar {
      background: transparent;
      border: 1.5px dashed var(--wu-lavender-3);
      box-shadow: none;
    }
    .ben-name {
      font-size: 0.74rem;
      font-weight: 800;
      line-height: 1.15;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .ben-country {
      font-size: 0.68rem;
      color: var(--wu-muted);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
    }
    .manage-link {
      margin-top: 6px;
      display: inline-block;
    }
    .summary-card {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .sum-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      font-size: 0.86rem;
      color: var(--wu-muted);
    }
    .sum-row strong {
      color: var(--wu-ink);
      font-weight: 700;
      text-align: right;
    }
    .sum-row .rate-text {
      font-size: 0.8rem;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 10px;
      flex-wrap: wrap;
    }
    .total-row span {
      font-weight: 700;
      font-size: 0.95rem;
    }
    .total-row strong {
      font-size: clamp(1.3rem, 2.4vw, 1.65rem);
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    .continue-btn {
      margin-top: 8px;
    }
    .hint-warn {
      color: var(--wu-amber);
      font-weight: 600;
      text-align: center;
    }
    .limit-note {
      display: flex;
      gap: 6px;
      align-items: flex-start;
      line-height: 1.4;
      margin-top: 2px;
    }
    .kyc-alert {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      background: var(--wu-amber-soft);
      color: #7a3b00;
      border-radius: 20px;
      padding: 14px 18px;
      margin-bottom: 18px;
    }
    .kyc-alert p {
      margin-top: 2px;
    }
    /* Pago */
    .lock-banner {
      display: flex;
      align-items: center;
      gap: 12px;
      background: #111;
      color: #fff;
      border-radius: 18px;
      padding: 13px 16px;
      margin-bottom: 14px;
    }
    .lock-banner .material-symbols-rounded {
      color: var(--wu-yellow);
    }
    .lock-banner.expired {
      background: var(--wu-red-soft);
      color: var(--wu-red);
    }
    .lock-banner.expired .material-symbols-rounded {
      color: var(--wu-red);
    }
    .timer {
      background: var(--wu-yellow);
      color: #111;
      font-weight: 800;
      border-radius: 999px;
      padding: 6px 12px;
      font-variant-numeric: tabular-nums;
      font-size: 0.9rem;
    }
    .pay-summary {
      display: flex;
      justify-content: space-between;
      gap: 14px;
      flex-wrap: wrap;
      background: var(--wu-lavender);
      border-radius: 18px;
      padding: 14px 16px;
      margin-bottom: 16px;
    }
    .pay-summary > div {
      display: flex;
      flex-direction: column;
      gap: 1px;
      min-width: 140px;
    }
    .pay-total {
      font-size: 1.15rem;
    }
    .pay-options {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .pay-option {
      position: relative;
      display: flex;
      align-items: center;
      gap: 12px;
      text-align: left;
      background: var(--wu-lavender);
      border: 2px solid transparent;
      border-radius: 16px;
      padding: 11px 16px 11px 12px;
    }
    .pay-option.selected {
      background: #fff;
      border-color: var(--wu-black);
    }
    .pay-option > span.grow {
      display: flex;
      flex-direction: column;
      gap: 1px;
    }
    .pm-brand {
      min-width: 54px;
      height: 34px;
      border-radius: 12px;
      background: #1c1c21;
      color: #fff;
      font-weight: 800;
      font-size: 0.68rem;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 0 8px;
      flex-shrink: 0;
    }
    .pm-brand.bank {
      background: var(--wu-lavender-2);
      color: var(--wu-ink);
    }
    .pm-brand.new {
      background: var(--wu-yellow);
      color: #111;
    }
    .new-card-form {
      margin-top: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      background: var(--wu-lavender);
      padding: 14px;
      border-radius: 18px;
    }
    .bank-note {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      background: var(--wu-lavender);
      border-radius: 16px;
      padding: 12px 14px;
      margin-top: 12px;
      color: var(--wu-muted);
    }
    .secure-note {
      display: flex;
      gap: 8px;
      align-items: center;
      margin: 12px 0 4px;
    }
    .error-box {
      display: flex;
      align-items: center;
      gap: 8px;
      background: var(--wu-red-soft);
      color: var(--wu-red);
      padding: 11px 14px;
      border-radius: 12px;
      font-size: 0.84rem;
      font-weight: 600;
      margin-top: 8px;
    }
    .pay-actions {
      display: flex;
      gap: 10px;
      margin-top: 12px;
    }
    /* Éxito */
    .success-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 12px;
      padding: clamp(26px, 5vw, 46px);
    }
    .success-icon {
      width: 84px;
      height: 84px;
      border-radius: 50%;
      background: var(--wu-yellow);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 14px 34px rgba(255, 216, 0, 0.45);
    }
    .success-icon .material-symbols-rounded {
      font-size: 48px;
      color: #111;
    }
    .succ-title {
      margin-top: 6px;
    }
    .succ-sub {
      max-width: 56ch;
    }
    .mtcn-box {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 5px;
      background: #1c1c21;
      color: #fff;
      border-radius: 22px;
      padding: 18px 36px;
      margin: 8px 0;
    }
    .mtcn-box .eyebrow {
      color: #b9b7c2;
    }
    .mtcn-box strong {
      font-size: clamp(1.7rem, 4vw, 2.3rem);
      letter-spacing: 0.1em;
      font-weight: 800;
    }
    .success-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      width: 100%;
      text-align: left;
    }
    .success-grid .panel-lavender {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .success-grid .highlight {
      background: var(--wu-yellow-soft);
    }
    .success-grid strong {
      font-size: 1.1rem;
    }
    .success-actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      justify-content: center;
      margin-top: 6px;
    }
    .center {
      text-align: center;
    }
    .manage-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: 14px;
    }
    .manage-row {
      display: flex;
      align-items: center;
      gap: 10px;
      background: var(--wu-lavender);
      border-radius: 16px;
      padding: 10px 12px;
    }
    .small-avatar {
      width: 44px;
      height: 44px;
      flex-shrink: 0;
    }
    @media (max-width: 1040px) {
      .transfer-layout {
        grid-template-columns: 1fr;
      }
      .col-side {
        order: -1;
      }
    }
    @media (max-width: 620px) {
      .delivery-grid {
        grid-template-columns: 1fr;
      }
      .delivery-card {
        flex-direction: row;
        align-items: center;
        min-height: 0;
        padding-right: 40px;
      }
      .success-grid {
        grid-template-columns: 1fr;
      }
      .pay-actions {
        flex-direction: column-reverse;
      }
      .rate-pill {
        font-size: 0.68rem;
        padding: 5px 9px;
      }
    }
  `,
})
export class TransferPage {
  readonly auth = inject(AuthService);
  private readonly transfer = inject(TransferService);
  readonly fx = inject(FxService);
  readonly fmt = inject(FormatService);
  private readonly toast = inject(ToastService);
  private readonly pdf = inject(PdfService);
  private readonly i18n = inject(I18nService);
  private readonly fb = inject(FormBuilder);

  readonly countries = COUNTRIES;
  readonly user = this.auth.currentUser;

  readonly originCountry = signal('US');
  readonly destCountry = signal('MX');
  readonly amount = signal(300);
  readonly reverse = signal(false);
  readonly deliveryMethod = signal<DeliveryMethod>('cash');
  readonly selectedBeneficiaryId = signal<string | null>(null);

  readonly deliveryOptions: Array<{ value: DeliveryMethod; icon: string; labelKey: string; hintKey: string }> = [
    { value: 'cash', icon: 'storefront', labelKey: 'delivery.cash', hintKey: 'delivery.cashHint' },
    { value: 'bank', icon: 'account_balance', labelKey: 'delivery.bank', hintKey: 'delivery.bankHint' },
    { value: 'wallet', icon: 'account_balance_wallet', labelKey: 'delivery.wallet', hintKey: 'delivery.walletHint' },
  ];

  readonly beneficiaries = computed(() => {
    const u = this.user();
    return u ? this.transfer.beneficiariesFor(u.id) : [];
  });

  readonly selectedBeneficiary = computed(
    () => this.beneficiaries().find((b) => b.id === this.selectedBeneficiaryId()) ?? null,
  );

  readonly isFirstTransfer = computed(() => {
    const u = this.user();
    if (!u) return false;
    return !this.transfer.transactions().some((t) => t.senderId === u.id && t.direction === 'out');
  });

  readonly originInfo = computed(() => countryByCode(this.originCountry()));
  readonly destInfo = computed(() => countryByCode(this.destCountry()));

  readonly activeLock = computed(() => {
    const l = this.fx.lock();
    return l && l.expiresAt > this.fx.now() ? l : null;
  });

  readonly lockActive = computed(() => !!this.activeLock());
  readonly lockExpired = computed(() => this.fx.lockExpired());

  readonly quote = computed(() =>
    this.fx.quote(
      {
        originCountry: this.originCountry(),
        destCountry: this.destCountry(),
        amount: this.amount(),
        deliveryMethod: this.deliveryMethod(),
        reverse: this.reverse(),
        promo: this.isFirstTransfer(),
        channel: 'web',
      },
      this.activeLock()?.rate ?? null,
    ),
  );

  readonly deliveryEtaKey = computed(() => {
    const m = this.deliveryMethod();
    return m === 'cash' ? 'delivery.etaCash' : m === 'bank' ? 'delivery.etaBank' : 'delivery.etaWallet';
  });

  readonly canContinue = computed(
    () =>
      !!this.user() &&
      this.user()!.kycStatus === 'aprobado' &&
      !!this.selectedBeneficiary() &&
      this.quote().amountOrigin > 0 &&
      !this.paymentOpen(),
  );

  // Pago
  readonly paymentOpen = signal(false);
  readonly paymentChoice = signal('');
  readonly paymentError = signal('');
  readonly processing = signal(false);
  readonly savedMethods = computed(() => this.user()?.paymentMethods ?? []);
  newCard = { number: '', holder: '', expiry: '', cvv: '' };

  readonly successTx = signal<Transaction | null>(null);

  // Beneficiarios
  readonly benModal = signal<'list' | 'form' | null>(null);
  readonly editingBeneficiaryId = signal<string | null>(null);
  readonly benForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    countryCode: ['MX', [Validators.required]],
    city: ['', [Validators.required]],
    deliveryMethod: ['cash' as DeliveryMethod, [Validators.required]],
    phone: [''],
    bank: [''],
    accountNumber: [''],
  });

  constructor() {
    const list = this.beneficiaries();
    if (list.length) {
      const first = list[0];
      this.selectedBeneficiaryId.set(first.id);
      this.destCountry.set(first.countryCode);
      this.deliveryMethod.set(first.deliveryMethod);
    }
  }

  originCurrencyDecimals(): number {
    return currencyByCode(this.quote().originCurrency).decimals;
  }

  destCurrencyDecimals(): number {
    return currencyByCode(this.quote().destCurrency).decimals;
  }

  setAmount(value: number | string): void {
    const n = Number(value);
    this.amount.set(Number.isFinite(n) && n >= 0 ? n : 0);
  }

  toggleReverse(): void {
    const q = this.quote();
    if (this.reverse()) {
      this.reverse.set(false);
      this.amount.set(q.amountOrigin || 0);
    } else {
      this.reverse.set(true);
      this.amount.set(q.amountDest || 0);
    }
  }

  changeOrigin(code: string): void {
    this.originCountry.set(code);
    this.fx.clearLock();
  }

  changeDest(code: string): void {
    this.destCountry.set(code);
    this.selectedBeneficiaryId.set(null);
    this.fx.clearLock();
  }

  setDelivery(method: DeliveryMethod): void {
    this.deliveryMethod.set(method);
    this.fx.clearLock();
  }

  selectBeneficiary(b: Beneficiary): void {
    this.selectedBeneficiaryId.set(b.id);
    this.destCountry.set(b.countryCode);
    this.deliveryMethod.set(b.deliveryMethod);
    this.fx.clearLock();
  }

  refreshRates(): void {
    this.fx.refreshRates();
    this.toast.info(this.i18n.t('transfer.ratesRefreshed'));
  }

  // ---- Pago ----
  openPayment(): void {
    if (!this.canContinue()) {
      if (this.user()?.kycStatus !== 'aprobado') this.toast.error(this.i18n.t('transfer.kycRequired'));
      else if (!this.selectedBeneficiary()) this.toast.error(this.i18n.t('transfer.pickBeneficiary'));
      return;
    }
    this.paymentError.set('');
    this.fx.createLock({
      originCountry: this.originCountry(),
      destCountry: this.destCountry(),
      amount: this.amount(),
      deliveryMethod: this.deliveryMethod(),
      reverse: this.reverse(),
      promo: this.isFirstTransfer(),
    });
    const methods = this.savedMethods();
    const primary = methods.find((m) => m.primary) ?? methods[0];
    this.paymentChoice.set(primary ? primary.id : 'new_card');
    this.newCard = { number: '', holder: '', expiry: '', cvv: '' };
    this.paymentOpen.set(true);
  }

  refreshLock(): void {
    this.fx.createLock({
      originCountry: this.originCountry(),
      destCountry: this.destCountry(),
      amount: this.amount(),
      deliveryMethod: this.deliveryMethod(),
      reverse: this.reverse(),
      promo: this.isFirstTransfer(),
    });
    this.paymentError.set('');
  }

  cancelPayment(): void {
    this.paymentOpen.set(false);
    this.paymentError.set('');
    this.fx.clearLock();
  }

  fillTestCard(): void {
    this.newCard = { number: '4242 4242 4242 4242', holder: 'CARLOS ALBERTO MENDOZA', expiry: '12/29', cvv: '123' };
  }

  private validateNewCard(): { ok: boolean; last4?: string; brand?: string; expiry?: string } {
    const digits = this.newCard.number.replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19) return { ok: false };
    if (!/^\d{2}\/\d{2}$/.test(this.newCard.expiry.trim())) return { ok: false };
    const [mm, yy] = this.newCard.expiry.split('/').map(Number);
    if (mm < 1 || mm > 12) return { ok: false };
    const exp = new Date(2000 + yy, mm, 0, 23, 59, 59);
    if (exp.getTime() < Date.now()) return { ok: false };
    if (!/^\d{3,4}$/.test(this.newCard.cvv.trim())) return { ok: false };
    if (this.newCard.holder.trim().length < 3) return { ok: false };
    const brand = digits.startsWith('4') ? 'VISA' : digits.startsWith('5') ? 'MC' : 'CARD';
    return { ok: true, last4: digits.slice(-4), brand, expiry: this.newCard.expiry.trim() };
  }

  confirmPayment(): void {
    this.paymentError.set('');
    const user = this.user();
    const beneficiary = this.selectedBeneficiary();
    const lock = this.activeLock();
    if (!user || !beneficiary) return;
    if (!lock) {
      this.paymentError.set(this.i18n.t('transfer.rateExpired'));
      return;
    }
    const choice = this.paymentChoice();
    let paymentMethod: 'card' | 'bank_transfer' = 'card';
    let newCardData: { last4: string; brand: string; expiry: string } | null = null;
    if (choice === 'new_card') {
      const v = this.validateNewCard();
      if (!v.ok) {
        this.paymentError.set(this.i18n.t('payment.invalidCard'));
        return;
      }
      newCardData = { last4: v.last4!, brand: v.brand!, expiry: v.expiry! };
      paymentMethod = 'card';
    } else if (choice === 'bank_transfer') {
      paymentMethod = 'bank_transfer';
    } else {
      const saved = this.savedMethods().find((m) => m.id === choice);
      if (!saved) {
        this.paymentError.set(this.i18n.t('payment.chooseRequired'));
        return;
      }
      paymentMethod = saved.type === 'bank' ? 'bank_transfer' : 'card';
    }

    this.processing.set(true);
    const res = this.transfer.createTransfer({
      senderId: user.id,
      beneficiary,
      originCountry: this.originCountry(),
      destCountry: this.destCountry(),
      amount: this.quote().amountOrigin,
      deliveryMethod: this.deliveryMethod(),
      paymentMethod,
      rateLock: lock,
    });
    this.processing.set(false);
    if (!res.ok) {
      if (res.error === 'rate_expired') this.paymentError.set(this.i18n.t('transfer.rateExpired'));
      else if (res.error === 'kyc_incomplete') this.paymentError.set(this.i18n.t('transfer.kycRequired'));
      else this.paymentError.set(this.i18n.t('transfer.errorGeneric'));
      return;
    }
    if (newCardData) {
      // Solo se persiste la referencia tokenizada (marca + últimos 4); nunca el PAN ni el CVV.
      this.auth.addPaymentMethod({
        type: 'card',
        brand: newCardData.brand,
        last4: newCardData.last4,
        label: `${newCardData.brand} •••• ${newCardData.last4}`,
        expiry: newCardData.expiry,
      });
    }
    this.fx.clearLock();
    this.paymentOpen.set(false);
    this.successTx.set(res.data);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  isHeld(tx: Transaction): boolean {
    return tx.status === 'EN_REVISION_KYC' || tx.status === 'EN_REVISION_CUMPLIMIENTO';
  }

  async downloadPdf(tx: Transaction): Promise<void> {
    await this.pdf.downloadReceipt(tx);
  }

  resetTransfer(): void {
    this.successTx.set(null);
    this.fx.clearLock();
    this.paymentError.set('');
    this.reverse.set(false);
    const list = this.beneficiaries();
    if (list.length) {
      const first = list[0];
      this.selectedBeneficiaryId.set(first.id);
      this.destCountry.set(first.countryCode);
      this.deliveryMethod.set(first.deliveryMethod);
    } else {
      this.selectedBeneficiaryId.set(null);
    }
  }

  // ---- Beneficiarios ----
  openNewBeneficiary(): void {
    this.editingBeneficiaryId.set(null);
    this.benForm.reset({
      name: '',
      countryCode: this.destCountry(),
      city: '',
      deliveryMethod: 'cash',
      phone: '',
      bank: '',
      accountNumber: '',
    });
    this.benModal.set('form');
  }

  openManage(): void {
    this.benModal.set('list');
  }

  openEditBeneficiary(b: Beneficiary): void {
    this.editingBeneficiaryId.set(b.id);
    this.benForm.reset({
      name: b.name,
      countryCode: b.countryCode,
      city: b.city,
      deliveryMethod: b.deliveryMethod,
      phone: b.phone ?? '',
      bank: b.bank ?? '',
      accountNumber: b.accountNumber ?? '',
    });
    this.benModal.set('form');
  }

  saveBeneficiary(): void {
    const user = this.user();
    if (!user) return;
    this.benForm.markAllAsTouched();
    if (this.benForm.invalid) return;
    const v = this.benForm.getRawValue();
    const payload = {
      name: v.name.trim(),
      countryCode: v.countryCode,
      city: v.city.trim(),
      deliveryMethod: v.deliveryMethod,
      phone: v.phone.trim() || undefined,
      bank: v.bank.trim() || undefined,
      accountNumber: v.accountNumber.trim() || undefined,
    };
    const editingId = this.editingBeneficiaryId();
    const saved = this.transfer.saveBeneficiary(user.id, payload, editingId ?? undefined);
    if (!editingId) {
      this.selectedBeneficiaryId.set(saved.id);
      this.destCountry.set(saved.countryCode);
      this.deliveryMethod.set(saved.deliveryMethod);
    } else if (this.selectedBeneficiaryId() === saved.id) {
      this.destCountry.set(saved.countryCode);
      this.deliveryMethod.set(saved.deliveryMethod);
    }
    this.benModal.set(null);
    this.editingBeneficiaryId.set(null);
    this.toast.success(this.i18n.t('ben.saved'));
  }

  deleteBeneficiary(b: Beneficiary): void {
    const user = this.user();
    if (!user) return;
    this.transfer.deleteBeneficiary(user.id, b.id);
    if (this.selectedBeneficiaryId() === b.id) {
      this.selectedBeneficiaryId.set(null);
    }
    this.toast.info(this.i18n.t('ben.deleted'));
  }
}
