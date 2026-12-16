import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslatePipe } from '../../core/i18n/t.pipe';
import { I18nService } from '../../core/i18n/i18n.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { FormatService } from '../../core/format.service';
import { CURRENCIES, COUNTRIES } from '../../core/currency';
import { SavedPaymentMethod } from '../../core/models';
import { KycForm } from '../../shared/kyc-form';

type MethodTab = 'card' | 'bank';

@Component({
  selector: 'app-profile-page',
  imports: [FormsModule, TranslatePipe, KycForm],
  template: `
    <div class="page profile-page">
      <div class="page-head">
        <div>
          <span class="eyebrow">{{ 'profile.eyebrow' | t }}</span>
          <h1 class="page-title">{{ 'profile.title' | t }}</h1>
        </div>
        <span class="badge badge-green"><span class="dot"></span>{{ 'profile.active' | t }}</span>
      </div>

      @if (user(); as u) {
        <section class="hero-card">
          <div class="hero-left">
            <div class="avatar-wrap">
              @if (u.avatar) {
                <img [src]="u.avatar" [alt]="u.name" />
              } @else {
                <span class="avatar-fallback">{{ fmt.initials(u.name) }}</span>
              }
              <button type="button" class="avatar-edit" (click)="photoInput.click()" [attr.aria-label]="'profile.changePhoto' | t">
                <span class="material-symbols-rounded icon-sm">photo_camera</span>
              </button>
              <input #photoInput class="sr-only" type="file" accept="image/*" (change)="onPhoto($event)" />
            </div>
            <div class="hero-info">
              <h2>{{ u.name }}</h2>
              <div class="row wrap hero-chips">
                <span class="badge" [class]="'badge ' + (u.kycStatus === 'aprobado' ? 'badge-yellow' : 'badge-red')">
                  <span class="material-symbols-rounded" style="font-size: 14px">{{ u.kycStatus === 'aprobado' ? 'verified' : 'gpp_maybe' }}</span>
                  {{ 'profile.kycLevel' | t: { level: u.kycLevel } }}
                </span>
                @if (u.kycStatus !== 'aprobado' || u.kycLevel < 2) {
                  <button type="button" class="btn-link" (click)="kycOpen.set(true)">{{ 'profile.completeKyc' | t }}</button>
                }
              </div>
              <div class="hero-contacts">
                <span><span class="material-symbols-rounded icon-sm">mail</span>{{ u.email }}</span>
                <span><span class="material-symbols-rounded icon-sm">call</span>{{ u.phone }}</span>
              </div>
            </div>
          </div>
          <button type="button" class="qr-card" (click)="qrOpen.set(true)">
            <span class="material-symbols-rounded">qr_code_2</span>
            <span>{{ 'profile.qrTitle' | t }}</span>
          </button>
        </section>

        <div class="grid-2 profile-grid">
          <section class="card">
            <div class="card-head">
              <h2 class="section-title"><span class="head-icon material-symbols-rounded">badge</span>{{ 'profile.personalTitle' | t }}</h2>
              <button type="button" class="btn-link" (click)="openEdit()">
                <span class="material-symbols-rounded icon-sm">edit</span>{{ 'profile.edit' | t }}
              </button>
            </div>
            <div class="info-list">
              <div class="info-row">
                <div>
                  <span class="eyebrow">{{ 'profile.idDoc' | t }}</span>
                  <strong>{{ u.documentType ?? '—' }} {{ u.documentNumber ?? '' }}</strong>
                </div>
                <span class="info-ic ok material-symbols-rounded">check_circle</span>
              </div>
              <div class="info-row">
                <div>
                  <span class="eyebrow">{{ 'profile.nationality' | t }}</span>
                  <strong>{{ u.nationality ?? '—' }}</strong>
                </div>
                <span class="info-ic material-symbols-rounded">public</span>
              </div>
              <div class="info-row">
                <div>
                  <span class="eyebrow">{{ 'profile.address' | t }}</span>
                  <strong>{{ u.address || '—' }}</strong>
                </div>
                <span class="info-ic material-symbols-rounded">location_on</span>
              </div>
            </div>
            <div class="card-foot">
              <span class="small muted">{{ 'profile.bioRenewed' | t }}</span>
              <strong class="small">{{ u.biometricRenewedAt ? fmt.date(u.biometricRenewedAt, 'dayMonth') : '—' }}</strong>
            </div>
          </section>

          <section class="card">
            <div class="card-head">
              <h2 class="section-title"><span class="head-icon material-symbols-rounded">credit_card</span>{{ 'profile.paymentTitle' | t }}</h2>
              <button type="button" class="btn btn-yellow btn-sm" (click)="openAddMethod()">+ {{ 'profile.add' | t }}</button>
            </div>
            <div class="pm-list">
              @for (pm of u.paymentMethods ?? []; track pm.id) {
                <button
                  type="button"
                  class="pm-row"
                  (click)="makePrimary(pm)"
                  [attr.aria-label]="'profile.setPrimary' | t: { label: pm.label }"
                >
                  <span class="pm-brand" [class.bank]="pm.type === 'bank'">{{ pm.type === 'bank' ? 'bank' : pm.brand }}</span>
                  <span class="pm-info">
                    <strong>{{ pm.label }}</strong>
                    <span class="small muted">
                      {{ (pm.expiry ? 'profile.expires' : 'profile.bankAccount') | t: { expiry: pm.expiry ?? '' } }}@if (pm.primary) { · {{ 'profile.primary' | t }} }
                    </span>
                  </span>
                  <span class="info-ic material-symbols-rounded" [class.ok]="pm.primary">{{ pm.primary ? 'check_circle' : 'chevron_right' }}</span>
                </button>
              } @empty {
                <p class="small muted">{{ 'profile.noMethods' | t }}</p>
              }
            </div>
            <div class="card-foot">
              <span class="small muted inline-ic"><span class="material-symbols-rounded icon-sm">lock</span>{{ 'profile.encrypted' | t }}</span>
              <strong class="small">{{ 'profile.linked' | t: { count: (u.paymentMethods ?? []).length } }}</strong>
            </div>
          </section>
        </div>

        <section class="card prefs-card">
          <div class="card-head">
            <h2 class="section-title"><span class="head-icon material-symbols-rounded">tune</span>{{ 'profile.prefsTitle' | t }}</h2>
          </div>
          <div class="prefs-grid">
            <div class="pref-tile">
              <span class="pref-icon yellow material-symbols-rounded">shield</span>
              <div class="grow">
                <strong>{{ 'profile.twoFa' | t }}</strong>
                <span class="small muted">{{ 'profile.twoFaText' | t }}</span>
              </div>
              <button
                type="button"
                role="switch"
                class="switch"
                [class.on]="u.mfaEnabled"
                [attr.aria-checked]="u.mfaEnabled"
                [attr.aria-label]="'profile.twoFa' | t"
                (click)="togglePref('mfaEnabled')"
              >
                <span></span>
              </button>
            </div>
            <div class="pref-tile">
              <span class="pref-icon material-symbols-rounded">notifications</span>
              <div class="grow">
                <strong>{{ 'profile.notifications' | t }}</strong>
                <span class="small muted">{{ 'profile.notificationsText' | t }}</span>
              </div>
              <button
                type="button"
                role="switch"
                class="switch dark"
                [class.on]="u.notificationsEnabled"
                [attr.aria-checked]="u.notificationsEnabled"
                [attr.aria-label]="'profile.notifications' | t"
                (click)="togglePref('notificationsEnabled')"
              >
                <span></span>
              </button>
            </div>
            <button type="button" class="pref-tile pref-btn" (click)="toggleLanguage()">
              <span class="pref-icon material-symbols-rounded">translate</span>
              <div class="grow">
                <strong>{{ 'profile.language' | t }}</strong>
                <span class="small muted">{{ (i18n.lang() === 'es' ? 'profile.spanish' : 'profile.english') | t }}</span>
              </div>
              <span class="btn-link inline-ic">{{ 'profile.change' | t }}<span class="material-symbols-rounded icon-sm">chevron_right</span></span>
            </button>
            <button type="button" class="pref-tile pref-btn" (click)="currencyOpen.set(true)">
              <span class="pref-icon material-symbols-rounded">currency_exchange</span>
              <div class="grow">
                <strong>{{ 'profile.currency' | t }}</strong>
                <span class="small muted">{{ u.preferredCurrency }} · {{ fmt.currency(u.preferredCurrency) }}</span>
              </div>
              <span class="btn-link inline-ic">{{ 'profile.change' | t }}<span class="material-symbols-rounded icon-sm">chevron_right</span></span>
            </button>
          </div>
        </section>

        <div class="profile-actions">
          <button type="button" class="btn btn-logout" (click)="askLogout.set(true)">
            <span class="material-symbols-rounded">logout</span>{{ 'profile.logout' | t }}
          </button>
          <p class="small muted">{{ 'profile.version' | t }}</p>
          <button type="button" class="btn-link small" (click)="askReset.set(true)">{{ 'profile.resetDemo' | t }}</button>
        </div>
      }
    </div>

    @if (qrOpen()) {
      @if (user(); as u) {
        <div class="modal-backdrop" (click)="qrOpen.set(false)">
          <div class="modal-panel qr-modal" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
            <div class="row-between">
              <h2 class="title-xl">{{ 'profile.qrTitle' | t }}</h2>
              <button type="button" class="icon-btn" (click)="qrOpen.set(false)" [attr.aria-label]="'common.close' | t">
                <span class="material-symbols-rounded">close</span>
              </button>
            </div>
            <div class="qr-box" aria-hidden="true">
              <svg viewBox="0 0 21 21" shape-rendering="crispEdges">
                <rect width="21" height="21" fill="#fff" />
                @for (c of qrCells(); track c.x + '-' + c.y) {
                  <rect [attr.x]="c.x" [attr.y]="c.y" width="1" height="1" fill="#111" />
                }
              </svg>
            </div>
            <strong class="qr-name">{{ u.name }}</strong>
            <span class="small muted">MTCN / ID: WU-{{ u.id.toUpperCase() }}</span>
            <p class="small muted qr-note">{{ 'profile.qrNote' | t }}</p>
            <button type="button" class="btn btn-dark btn-block" (click)="qrOpen.set(false)">{{ 'common.close' | t }}</button>
          </div>
        </div>
      }
    }

    @if (kycOpen()) {
      <div class="modal-backdrop" (click)="kycOpen.set(false)">
        <div class="modal-panel wide" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="row-between" style="margin-bottom: 8px">
            <div>
              <span class="eyebrow">{{ 'kyc.eyebrow' | t }}</span>
              <h2 class="title-xl">{{ 'profile.kycModalTitle' | t }}</h2>
            </div>
            <button type="button" class="icon-btn" (click)="kycOpen.set(false)" [attr.aria-label]="'common.close' | t">
              <span class="material-symbols-rounded">close</span>
            </button>
          </div>
          <p class="small muted" style="margin-bottom: 14px">{{ 'profile.kycModalText' | t }}</p>
          <app-kyc-form (done)="kycOpen.set(false)" />
        </div>
      </div>
    }

    @if (editOpen()) {
      <div class="modal-backdrop" (click)="editOpen.set(false)">
        <div class="modal-panel" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="row-between" style="margin-bottom: 12px">
            <h2 class="title-xl">{{ 'profile.editTitle' | t }}</h2>
            <button type="button" class="icon-btn" (click)="editOpen.set(false)" [attr.aria-label]="'common.close' | t">
              <span class="material-symbols-rounded">close</span>
            </button>
          </div>
          <form class="stack" (ngSubmit)="saveEdit()" novalidate>
            <div class="field">
              <label class="field-label" for="pf-name">{{ 'profile.form.name' | t }}</label>
              <div class="input-wrap"><input id="pf-name" name="name" [(ngModel)]="editModel.name" autocomplete="name" /></div>
            </div>
            <div class="grid-2">
              <div class="field">
                <label class="field-label" for="pf-phone">{{ 'profile.form.phone' | t }}</label>
                <div class="input-wrap"><input id="pf-phone" name="phone" [(ngModel)]="editModel.phone" autocomplete="tel" /></div>
              </div>
              <div class="field">
                <label class="field-label" for="pf-city">{{ 'profile.form.city' | t }}</label>
                <div class="input-wrap"><input id="pf-city" name="city" [(ngModel)]="editModel.city" autocomplete="address-level2" /></div>
              </div>
            </div>
            <div class="field">
              <label class="field-label" for="pf-address">{{ 'profile.form.address' | t }}</label>
              <div class="input-wrap"><input id="pf-address" name="address" [(ngModel)]="editModel.address" autocomplete="street-address" /></div>
            </div>
            <div class="field">
              <label class="field-label" for="pf-country">{{ 'profile.form.country' | t }}</label>
              <div class="input-wrap">
                <select id="pf-country" name="country" [(ngModel)]="editModel.countryCode">
                  @for (c of countries; track c.code) {
                    <option [value]="c.code">{{ fmt.country(c.code) }} ({{ c.currency }})</option>
                  }
                </select>
              </div>
            </div>
            <div class="row wrap" style="justify-content: flex-end; margin-top: 6px">
              <button type="button" class="btn btn-soft" (click)="editOpen.set(false)">{{ 'common.cancel' | t }}</button>
              <button type="submit" class="btn btn-yellow">{{ 'common.save' | t }}</button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (methodOpen()) {
      <div class="modal-backdrop" (click)="methodOpen.set(false)">
        <div class="modal-panel" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="row-between" style="margin-bottom: 12px">
            <h2 class="title-xl">{{ 'profile.methodTitle' | t }}</h2>
            <button type="button" class="icon-btn" (click)="methodOpen.set(false)" [attr.aria-label]="'common.close' | t">
              <span class="material-symbols-rounded">close</span>
            </button>
          </div>
          <div class="tabs" role="tablist">
            <button type="button" role="tab" [attr.aria-selected]="methodTab() === 'card'" [class.active]="methodTab() === 'card'" (click)="methodTab.set('card')">
              <span class="material-symbols-rounded icon-sm">credit_card</span>{{ 'profile.methodCard' | t }}
            </button>
            <button type="button" role="tab" [attr.aria-selected]="methodTab() === 'bank'" [class.active]="methodTab() === 'bank'" (click)="methodTab.set('bank')">
              <span class="material-symbols-rounded icon-sm">account_balance</span>{{ 'profile.methodBank' | t }}
            </button>
          </div>
          <form class="stack" style="margin-top: 14px" (ngSubmit)="saveMethod()" novalidate>
            @if (methodTab() === 'card') {
              <div class="field">
                <label class="field-label" for="pm-holder">{{ 'profile.form.holder' | t }}</label>
                <div class="input-wrap"><input id="pm-holder" name="holder" [(ngModel)]="cardModel.holder" autocomplete="cc-name" /></div>
              </div>
              <div class="field">
                <label class="field-label" for="pm-pan">{{ 'profile.form.pan' | t }}</label>
                <div class="input-wrap">
                  <input
                    id="pm-pan"
                    name="pan"
                    [(ngModel)]="cardModel.pan"
                    inputmode="numeric"
                    maxlength="19"
                    autocomplete="cc-number"
                    [placeholder]="'profile.form.panPlaceholder' | t"
                  />
                  <span class="material-symbols-rounded icon-sm muted-ic">lock</span>
                </div>
              </div>
              <div class="grid-2">
                <div class="field">
                  <label class="field-label" for="pm-exp">{{ 'profile.form.expiry' | t }}</label>
                  <div class="input-wrap"><input id="pm-exp" name="expiry" [(ngModel)]="cardModel.expiry" maxlength="5" placeholder="MM/YY" autocomplete="cc-exp" /></div>
                </div>
                <div class="field">
                  <label class="field-label" for="pm-cvv">{{ 'profile.form.cvv' | t }}</label>
                  <div class="input-wrap"><input id="pm-cvv" name="cvv" type="password" [(ngModel)]="cardModel.cvv" inputmode="numeric" maxlength="4" autocomplete="cc-csc" /></div>
                </div>
              </div>
              <p class="pci-note small"><span class="material-symbols-rounded icon-sm">verified_user</span>{{ 'profile.form.pciNote' | t }}</p>
            } @else {
              <div class="field">
                <label class="field-label" for="pm-bank">{{ 'profile.form.bank' | t }}</label>
                <div class="input-wrap">
                  <select id="pm-bank" name="bank" [(ngModel)]="bankModel.bank">
                    @for (b of banks; track b) {
                      <option [value]="b">{{ b }}</option>
                    }
                  </select>
                </div>
              </div>
              <div class="field">
                <label class="field-label" for="pm-account">{{ 'profile.form.account' | t }}</label>
                <div class="input-wrap">
                  <input id="pm-account" name="account" [(ngModel)]="bankModel.account" inputmode="numeric" maxlength="24" [placeholder]="'profile.form.accountPlaceholder' | t" />
                  <span class="material-symbols-rounded icon-sm muted-ic">lock</span>
                </div>
              </div>
              <p class="pci-note small"><span class="material-symbols-rounded icon-sm">verified_user</span>{{ 'profile.form.bankNote' | t }}</p>
            }
            <label class="check-row">
              <input type="checkbox" name="primary" [(ngModel)]="methodPrimary" />
              <span class="small">{{ 'profile.form.primaryCheck' | t }}</span>
            </label>
            @if (methodError()) {
              <p class="field-error" role="alert">{{ methodError() }}</p>
            }
            <div class="row wrap" style="justify-content: flex-end">
              <button type="button" class="btn btn-soft" (click)="methodOpen.set(false)">{{ 'common.cancel' | t }}</button>
              <button type="submit" class="btn btn-yellow">{{ 'profile.form.saveMethod' | t }}</button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (currencyOpen()) {
      <div class="modal-backdrop" (click)="currencyOpen.set(false)">
        <div class="modal-panel" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <div class="row-between" style="margin-bottom: 12px">
            <h2 class="title-xl">{{ 'profile.currencyTitle' | t }}</h2>
            <button type="button" class="icon-btn" (click)="currencyOpen.set(false)" [attr.aria-label]="'common.close' | t">
              <span class="material-symbols-rounded">close</span>
            </button>
          </div>
          <p class="small muted" style="margin-bottom: 12px">{{ 'profile.currencyText' | t }}</p>
          <div class="currency-grid">
            @for (c of currencies; track c.code) {
              <button
                type="button"
                class="currency-option"
                [class.active]="user()?.preferredCurrency === c.code"
                (click)="setCurrency(c.code)"
              >
                <strong>{{ c.code }}</strong>
                <span class="small muted">{{ fmt.currency(c.code) }}</span>
              </button>
            }
          </div>
        </div>
      </div>
    }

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
      background: #12b76a;
      display: inline-block;
    }
    .hero-card {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 18px;
      flex-wrap: wrap;
      background:
        radial-gradient(circle at 88% 20%, rgba(255, 216, 0, 0.35), transparent 42%),
        #fff;
      border-radius: var(--wu-radius-xl);
      padding: 26px 30px;
      box-shadow: var(--wu-shadow);
      margin-bottom: 20px;
    }
    .hero-left {
      display: flex;
      align-items: center;
      gap: 22px;
      min-width: 0;
      flex-wrap: wrap;
    }
    .avatar-wrap {
      position: relative;
      width: 108px;
      height: 108px;
      flex-shrink: 0;
    }
    .avatar-wrap img,
    .avatar-fallback {
      width: 108px;
      height: 108px;
      border-radius: 50%;
      object-fit: cover;
      display: flex;
      align-items: center;
      justify-content: center;
      background: var(--wu-lavender-2);
      font-size: 2rem;
      font-weight: 800;
    }
    .avatar-edit {
      position: absolute;
      right: 0;
      bottom: 2px;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 3px solid #fff;
      background: var(--wu-yellow);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: #111;
    }
    .hero-info {
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 0;
    }
    .hero-info h2 {
      font-size: clamp(1.35rem, 2.4vw, 1.8rem);
      font-weight: 800;
      letter-spacing: -0.03em;
    }
    .hero-chips {
      gap: 10px;
    }
    .hero-contacts {
      display: flex;
      gap: 18px;
      flex-wrap: wrap;
      font-size: 0.86rem;
      color: var(--wu-muted);
      font-weight: 600;
    }
    .hero-contacts span {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      word-break: break-word;
    }
    .qr-card {
      display: flex;
      align-items: center;
      gap: 12px;
      background: var(--wu-lavender);
      border: none;
      border-radius: 22px;
      padding: 12px 20px;
      font-weight: 800;
      font-size: 0.84rem;
      color: var(--wu-ink);
      text-align: left;
      line-height: 1.2;
    }
    .qr-card:hover {
      background: var(--wu-lavender-2);
    }
    .qr-card .material-symbols-rounded {
      font-size: 30px;
    }
    .profile-grid {
      align-items: stretch;
      margin-bottom: 20px;
    }
    .profile-grid .card {
      display: flex;
      flex-direction: column;
    }
    .card-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 16px;
    }
    .card-head .section-title {
      display: inline-flex;
      align-items: center;
      gap: 10px;
    }
    .head-icon {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--wu-lavender);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 19px;
    }
    .info-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
      flex: 1;
    }
    .info-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      background: var(--wu-lavender);
      border-radius: 16px;
      padding: 12px 16px;
    }
    .info-row > div {
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
    }
    .info-row strong {
      font-size: 0.92rem;
      font-weight: 700;
      word-break: break-word;
    }
    .info-ic {
      color: var(--wu-muted-2);
    }
    .info-ic.ok {
      color: var(--wu-green);
    }
    .card-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-top: 16px;
      padding-top: 14px;
      border-top: 1px solid var(--wu-border);
    }
    .inline-ic {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .pm-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
      flex: 1;
    }
    .pm-row {
      display: flex;
      align-items: center;
      gap: 12px;
      width: 100%;
      border: none;
      text-align: left;
      background: var(--wu-lavender);
      border-radius: 16px;
      padding: 10px 14px;
    }
    .pm-row:hover {
      background: var(--wu-lavender-2);
    }
    .pm-brand {
      width: 46px;
      height: 40px;
      border-radius: 12px;
      background: #1c1c21;
      color: #fff;
      font-size: 0.66rem;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      letter-spacing: 0.02em;
    }
    .pm-brand.bank {
      background: var(--wu-lavender-3);
      color: var(--wu-ink);
    }
    .pm-info {
      display: flex;
      flex-direction: column;
      gap: 1px;
      flex: 1;
      min-width: 0;
    }
    .pm-info strong {
      font-size: 0.9rem;
    }
    .prefs-card {
      margin-bottom: 22px;
    }
    .prefs-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }
    .pref-tile {
      display: flex;
      align-items: center;
      gap: 12px;
      background: var(--wu-lavender);
      border-radius: 18px;
      padding: 14px 16px;
      border: none;
      text-align: left;
      min-height: 70px;
    }
    .pref-btn:hover {
      background: var(--wu-lavender-2);
    }
    .pref-tile > div {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }
    .pref-tile strong {
      font-size: 0.9rem;
    }
    .pref-icon {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: #fff;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      font-size: 21px;
    }
    .pref-icon.yellow {
      background: var(--wu-yellow);
    }
    .switch {
      position: relative;
      width: 46px;
      height: 26px;
      border-radius: 999px;
      border: none;
      background: #d7d2e4;
      flex-shrink: 0;
      transition: background-color 0.16s ease;
      padding: 0;
    }
    .switch span {
      position: absolute;
      top: 3px;
      left: 3px;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: #fff;
      box-shadow: 0 2px 5px rgba(0, 0, 0, 0.2);
      transition: transform 0.16s ease;
    }
    .switch.on {
      background: var(--wu-green);
    }
    .switch.on.dark {
      background: #1c1c21;
    }
    .switch.on span {
      transform: translateX(20px);
    }
    .profile-actions {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
    }
    .btn-logout {
      background: #e7e4ee;
      color: var(--wu-ink);
      padding-left: 30px;
      padding-right: 30px;
    }
    .btn-logout:hover {
      background: #dcd8e6;
    }
    .qr-modal {
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
    }
    .qr-modal .row-between {
      width: 100%;
    }
    .qr-box {
      width: 210px;
      height: 210px;
      border-radius: 22px;
      border: 1px solid var(--wu-border);
      padding: 14px;
      background: #fff;
      box-shadow: var(--wu-shadow-soft);
      margin: 8px 0 4px;
    }
    .qr-box svg {
      width: 100%;
      height: 100%;
      display: block;
    }
    .qr-name {
      font-size: 1.05rem;
      font-weight: 800;
    }
    .qr-note {
      margin: 4px 0 12px;
    }
    .tabs {
      display: inline-flex;
      background: var(--wu-lavender);
      border-radius: 999px;
      padding: 4px;
      gap: 2px;
    }
    .tabs button {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      border: none;
      background: transparent;
      border-radius: 999px;
      padding: 8px 16px;
      font-weight: 700;
      font-size: 0.82rem;
      color: var(--wu-muted);
    }
    .tabs button.active {
      background: #fff;
      color: var(--wu-ink);
      box-shadow: 0 3px 8px rgba(20, 18, 32, 0.08);
    }
    .pci-note {
      display: flex;
      gap: 8px;
      align-items: flex-start;
      background: var(--wu-green-soft);
      color: #067647;
      padding: 10px 12px;
      border-radius: 12px;
      line-height: 1.4;
    }
    .check-row {
      display: flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
    }
    .check-row input {
      width: 18px;
      height: 18px;
      accent-color: #111;
    }
    .currency-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
      gap: 8px;
      max-height: 52vh;
      overflow-y: auto;
    }
    .currency-option {
      display: flex;
      flex-direction: column;
      gap: 2px;
      align-items: flex-start;
      border: 1.5px solid var(--wu-border);
      background: #fff;
      border-radius: 14px;
      padding: 10px 12px;
      text-align: left;
    }
    .currency-option:hover {
      background: var(--wu-lavender);
    }
    .currency-option.active {
      border-color: #111;
      background: var(--wu-yellow);
    }
    @media (max-width: 760px) {
      .prefs-grid {
        grid-template-columns: 1fr;
      }
      .hero-card {
        padding: 20px;
      }
    }
    @media (max-width: 480px) {
      .hero-left {
        flex-direction: column;
        align-items: flex-start;
        gap: 14px;
      }
      .avatar-wrap,
      .avatar-wrap img,
      .avatar-fallback {
        width: 84px;
        height: 84px;
      }
      .qr-card {
        width: 100%;
        justify-content: center;
      }
    }
  `,
})
export class ProfilePage {
  readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  readonly i18n = inject(I18nService);
  readonly fmt = inject(FormatService);

  readonly user = this.auth.currentUser;
  readonly countries = COUNTRIES;
  readonly currencies = Object.values(CURRENCIES);
  readonly banks = ['Santander', 'BBVA', 'CaixaBank', 'Bancolombia', 'BBVA México', 'Bank of America'];

  readonly qrOpen = signal(false);
  readonly kycOpen = signal(false);
  readonly editOpen = signal(false);
  readonly methodOpen = signal(false);
  readonly currencyOpen = signal(false);
  readonly askLogout = signal(false);
  readonly askReset = signal(false);
  readonly methodTab = signal<MethodTab>('card');
  readonly methodError = signal('');

  editModel = { name: '', phone: '', city: '', address: '', countryCode: 'ES' };
  cardModel = { holder: '', pan: '', expiry: '', cvv: '' };
  bankModel = { bank: 'Santander', account: '' };
  methodPrimary = false;

  readonly qrCells = computed(() => {
    const u = this.user();
    const seed = `${u?.id ?? 'wu'}|${u?.email ?? 'demo'}`;
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const rand = (): number => {
      h ^= h << 13;
      h ^= h >>> 17;
      h ^= h << 5;
      return ((h >>> 0) % 1000) / 1000;
    };
    const inFinder = (x: number, y: number): boolean =>
      (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
    const cells: Array<{ x: number; y: number }> = [];
    for (let y = 0; y < 21; y++) {
      for (let x = 0; x < 21; x++) {
        if (inFinder(x, y)) {
          const fx = x > 13 ? 14 : 0;
          const fy = y > 13 ? 14 : 0;
          const lx = x - fx;
          const ly = y - fy;
          const border = lx === 0 || lx === 6 || ly === 0 || ly === 6;
          const inner = lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4;
          if (border || inner) cells.push({ x, y });
        } else if (rand() > 0.52) {
          cells.push({ x, y });
        }
      }
    }
    return cells;
  });

  private tr(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t(key, params);
  }

  onPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.toast.error(this.tr('profile.errorImage'));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      this.toast.error(this.tr('profile.errorImageSize'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      this.auth.updateProfile({ avatar: String(reader.result) }, 'Fotografía de perfil actualizada.');
      this.toast.success(this.tr('profile.photoUpdated'));
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  togglePref(key: 'mfaEnabled' | 'notificationsEnabled'): void {
    const u = this.user();
    if (!u) return;
    const value = !u[key];
    this.auth.updatePreferences({ [key]: value });
    this.toast.success(this.tr(value ? 'profile.prefEnabled' : 'profile.prefDisabled', { name: this.tr(key === 'mfaEnabled' ? 'profile.twoFa' : 'profile.notifications') }));
  }

  toggleLanguage(): void {
    const next = this.i18n.lang() === 'es' ? 'en' : 'es';
    this.i18n.setLang(next);
    this.auth.updatePreferences({ preferredLanguage: next });
    this.toast.success(this.i18n.t('profile.langChanged'));
  }

  openEdit(): void {
    const u = this.user();
    if (!u) return;
    this.editModel = {
      name: u.name,
      phone: u.phone,
      city: u.city ?? '',
      address: u.address,
      countryCode: u.countryCode,
    };
    this.editOpen.set(true);
  }

  saveEdit(): void {
    const m = this.editModel;
    if (!m.name.trim() || !m.phone.trim() || !m.address.trim()) {
      this.toast.error(this.tr('validation.fixFields'));
      return;
    }
    this.auth.updateProfile(
      {
        name: m.name.trim(),
        phone: m.phone.trim(),
        city: m.city.trim(),
        address: m.address.trim(),
        countryCode: m.countryCode,
      },
      'Datos personales actualizados por el titular.',
    );
    this.editOpen.set(false);
    this.toast.success(this.tr('profile.saved'));
  }

  openAddMethod(): void {
    this.cardModel = { holder: '', pan: '', expiry: '', cvv: '' };
    this.bankModel = { bank: 'Santander', account: '' };
    this.methodPrimary = false;
    this.methodError.set('');
    this.methodTab.set('card');
    this.methodOpen.set(true);
  }

  saveMethod(): void {
    this.methodError.set('');
    if (this.methodTab() === 'card') {
      const holder = this.cardModel.holder.trim();
      const digits = this.cardModel.pan.replace(/\D/g, '');
      const expiry = this.cardModel.expiry.trim();
      const cvv = this.cardModel.cvv.trim();
      if (holder.length < 3) {
        this.methodError.set(this.tr('profile.form.errorHolder'));
        return;
      }
      if (digits.length < 15 || digits.length > 16) {
        this.methodError.set(this.tr('profile.form.errorPan'));
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(expiry)) {
        this.methodError.set(this.tr('profile.form.errorExpiry'));
        return;
      }
      const [mm, yy] = expiry.split('/').map(Number);
      const expDate = new Date(2000 + yy, mm, 0, 23, 59, 59);
      if (mm < 1 || mm > 12 || expDate.getTime() < Date.now()) {
        this.methodError.set(this.tr('profile.form.errorExpiry'));
        return;
      }
      if (!/^\d{3,4}$/.test(cvv)) {
        this.methodError.set(this.tr('profile.form.errorCvv'));
        return;
      }
      const brand = digits.startsWith('4') ? 'VISA' : digits.startsWith('5') ? 'MC' : digits.startsWith('3') ? 'AMEX' : 'CARD';
      const last4 = digits.slice(-4);
      // PCI-DSS: el PAN y el CVV nunca se persisten; solo se guarda la referencia tokenizada (marca + últimos 4).
      this.auth.addPaymentMethod({
        type: 'card',
        brand,
        last4,
        label: `${brand} •••• ${last4}`,
        expiry,
        primary: this.methodPrimary,
      });
    } else {
      const bank = this.bankModel.bank;
      const digits = this.bankModel.account.replace(/\D/g, '');
      if (digits.length < 4) {
        this.methodError.set(this.tr('profile.form.errorAccount'));
        return;
      }
      const last4 = digits.slice(-4);
      this.auth.addPaymentMethod({
        type: 'bank',
        brand: bank,
        last4,
        label: `${bank} •••• ${last4}`,
        primary: this.methodPrimary,
      });
    }
    this.methodOpen.set(false);
    this.toast.success(this.tr('profile.methodAdded'));
  }

  makePrimary(pm: SavedPaymentMethod): void {
    const u = this.user();
    if (!u || pm.primary) return;
    const list = (u.paymentMethods ?? []).map((m) => ({ ...m, primary: m.id === pm.id }));
    this.auth.updateUser({ paymentMethods: list });
    this.toast.success(this.tr('profile.primaryChanged', { label: pm.label }));
  }

  setCurrency(code: string): void {
    this.auth.updatePreferences({ preferredCurrency: code });
    this.currencyOpen.set(false);
    this.toast.success(this.tr('profile.currencyChanged', { currency: code }));
  }

  logout(): void {
    this.auth.logout();
    this.askLogout.set(false);
    this.router.navigateByUrl('/login');
  }

  resetDemo(): void {
    this.auth.resetDemo();
    this.askReset.set(false);
    this.toast.info(this.tr('profile.demoReset'));
    this.router.navigateByUrl('/login');
  }
}
