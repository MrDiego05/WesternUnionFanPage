import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '../../core/i18n/t.pipe';
import { I18nService } from '../../core/i18n/i18n.service';
import { WuLogo } from '../../shared/wu-logo';
import { LanguageSwitch } from '../../shared/language-switch';
import { KycForm } from '../../shared/kyc-form';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { COUNTRIES } from '../../core/currency';

@Component({
  selector: 'app-register-page',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, WuLogo, LanguageSwitch, KycForm],
  template: `
    <div class="register-page">
      <div class="photo-panel" aria-hidden="true">
        <img src="images/login-photo.jpg" alt="" />
        <div class="photo-caption">
          <span class="eyebrow" style="color: #111">{{ 'register.photoEyebrow' | t }}</span>
          <strong>{{ 'register.photoTitle' | t }}</strong>
        </div>
      </div>

      <div class="form-panel">
        <header class="top">
          <a routerLink="/" aria-label="Western Union"><wu-logo size="sm" /></a>
          <app-language-switch />
        </header>

        <div class="form-box">
          <div class="steps" aria-label="Progreso de registro">
            @for (s of steps; track s.n; let i = $index) {
              <div class="step" [class.active]="stepIndex() === i" [class.done]="stepIndex() > i">
                <span class="step-dot">{{ stepIndex() > i ? '✓' : s.n }}</span>
                <span class="step-label">{{ s.labelKey | t }}</span>
              </div>
              @if (!$last) {
                <span class="step-line"></span>
              }
            }
          </div>

          @if (step() === 'data') {
            <h1>{{ 'register.title' | t }}</h1>
            <p class="sub">{{ 'register.subtitle' | t }}</p>

            <form [formGroup]="form" (ngSubmit)="submitData()" novalidate>
              <div class="field">
                <label class="field-label" for="reg-name">{{ 'register.name' | t }}</label>
                <div class="input-wrap">
                  <input id="reg-name" formControlName="name" autocomplete="name" [placeholder]="'register.namePlaceholder' | t" />
                </div>
                @if (form.controls.name.touched && form.controls.name.invalid) {
                  <span class="field-error">{{ 'validation.required' | t }}</span>
                }
              </div>
              <div class="grid-2">
                <div class="field">
                  <label class="field-label" for="reg-email">{{ 'register.email' | t }}</label>
                  <div class="input-wrap">
                    <input
                      id="reg-email"
                      type="email"
                      formControlName="email"
                      name="email"
                      inputmode="email"
                      autocomplete="off"
                      autocapitalize="none"
                      autocorrect="off"
                      spellcheck="false"
                      placeholder="nombre@correo.com"
                    />
                  </div>
                  @if (form.controls.email.touched && form.controls.email.invalid) {
                    <span class="field-error">{{ 'validation.email' | t }}</span>
                  }
                </div>
                <div class="field">
                  <label class="field-label" for="reg-phone">{{ 'register.phone' | t }}</label>
                  <div class="input-wrap">
                    <input id="reg-phone" type="tel" formControlName="phone" autocomplete="tel" placeholder="+34 600 000 000" />
                  </div>
                  @if (form.controls.phone.touched && form.controls.phone.invalid) {
                    <span class="field-error">{{ 'validation.required' | t }}</span>
                  }
                </div>
              </div>
              <div class="field">
                <label class="field-label" for="reg-country">{{ 'register.country' | t }}</label>
                <div class="input-wrap">
                  <select id="reg-country" formControlName="countryCode">
                    @for (c of countries; track c.code) {
                      <option [value]="c.code">{{ c.flag }} {{ i18n.lang() === 'es' ? c.nameEs : c.nameEn }} ({{ c.currency }})</option>
                    }
                  </select>
                </div>
              </div>
              <div class="grid-2">
                <div class="field">
                  <label class="field-label" for="reg-password">{{ 'register.password' | t }}</label>
                  <div class="input-wrap">
                    <input id="reg-password" type="password" formControlName="password" autocomplete="new-password" [placeholder]="'register.passwordPlaceholder' | t" />
                  </div>
                  @if (form.controls.password.touched && form.controls.password.invalid) {
                    <span class="field-error">{{ 'validation.password' | t }}</span>
                  }
                </div>
                <div class="field">
                  <label class="field-label" for="reg-confirm">{{ 'register.confirm' | t }}</label>
                  <div class="input-wrap">
                    <input id="reg-confirm" type="password" formControlName="confirm" autocomplete="new-password" [placeholder]="'register.confirmPlaceholder' | t" />
                  </div>
                  @if (form.controls.confirm.touched && form.controls.confirm.invalid) {
                    <span class="field-error">{{ 'validation.passwordMatch' | t }}</span>
                  }
                </div>
              </div>

              @if (error()) {
                <p class="error-box" role="alert">
                  <span class="material-symbols-rounded icon-sm">error</span>
                  {{ error() }}
                </p>
              }

              <button type="submit" class="btn btn-dark btn-block btn-lg">
                <span class="material-symbols-rounded">arrow_forward</span>
                {{ 'register.continue' | t }}
              </button>
            </form>

            <p class="login-line">
              {{ 'register.haveAccount' | t }}
              <a routerLink="/login" class="link">{{ 'register.login' | t }}</a>
            </p>
          }

          @if (step() === 'otp') {
            <h1>{{ 'register.otpTitle' | t }}</h1>
            <p class="sub">{{ 'register.otpSubtitle' | t: { email: emailValue() } }}</p>
            <p class="sub">{{ 'register.otpPhone' | t: { phone: phoneValue() } }}</p>

            <form [formGroup]="otpForm" (ngSubmit)="submitOtp()" novalidate>
              <div class="field">
                <label class="field-label" for="reg-otp">{{ 'register.otpCode' | t }}</label>
                <div class="input-wrap otp-input">
                  <input id="reg-otp" inputmode="numeric" maxlength="6" formControlName="code" placeholder="000000" autocomplete="one-time-code" />
                </div>
              </div>
              <div class="demo-code" role="note">
                <div>
                  <span class="eyebrow">{{ 'login.demoCodeLabel' | t }}</span>
                  <strong>{{ demoSmsCode() }}</strong>
                </div>
                <button type="button" class="btn btn-soft btn-sm" (click)="useOtp()">{{ 'login.useCode' | t }}</button>
              </div>
              @if (error()) {
                <p class="error-box" role="alert">
                  <span class="material-symbols-rounded icon-sm">error</span>
                  {{ error() }}
                </p>
              }
              <button type="submit" class="btn btn-dark btn-block btn-lg" [disabled]="loading()">
                <span class="material-symbols-rounded">{{ loading() ? 'hourglass_top' : 'verified' }}</span>
                {{ (loading() ? 'register.creatingAccount' : 'register.verifyOtp') | t }}
              </button>
              <div class="row-between">
                <button type="button" class="btn-link" (click)="resendOtp()">{{ 'login.resendCode' | t }}</button>
                <button type="button" class="btn-link" (click)="backToData()">{{ 'login.back' | t }}</button>
              </div>
            </form>
          }

          @if (step() === 'kyc') {
            <h1>{{ 'register.kycTitle' | t }}</h1>
            <p class="sub">{{ 'register.kycSubtitle' | t }}</p>
            @if (confirmNotice()) {
              <p class="notice-box" role="status">
                <span class="material-symbols-rounded icon-sm">mark_email_read</span>
                {{ confirmNotice() }}
              </p>
            }
            <div class="kyc-card">
              <app-kyc-form (done)="finishKyc()" />
            </div>
            <button type="button" class="btn btn-ghost btn-block" (click)="skipKyc()">
              {{ 'register.skipKyc' | t }}
            </button>
          }
        </div>

        <footer class="copy">Western Union © 2026</footer>
      </div>
    </div>
  `,
  styles: `
    .register-page {
      min-height: 100vh;
      background: var(--wu-bg);
      display: grid;
      grid-template-columns: minmax(0, 0.85fr) minmax(0, 1.15fr);
      padding: 18px;
    }
    .photo-panel {
      position: relative;
      border-radius: 26px;
      overflow: hidden;
      background: #d8d5cf;
      min-height: 420px;
    }
    .photo-panel img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .photo-panel::after {
      content: '';
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, rgba(255, 216, 0, 0) 50%, rgba(255, 216, 0, 0.92) 100%);
    }
    .photo-caption {
      position: absolute;
      left: 26px;
      right: 26px;
      bottom: 26px;
      z-index: 2;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .photo-caption strong {
      font-size: clamp(1.3rem, 2.4vw, 1.9rem);
      line-height: 1.15;
      letter-spacing: -0.03em;
      font-weight: 800;
      color: #111;
    }
    .form-panel {
      display: flex;
      flex-direction: column;
      padding: 10px 18px 6px clamp(20px, 4vw, 64px);
      min-height: calc(100vh - 36px);
    }
    .top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .form-box {
      width: min(100%, 600px);
      margin: auto;
      padding: 22px 0;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    h1 {
      font-size: clamp(1.6rem, 2.5vw, 2.05rem);
      font-weight: 800;
      letter-spacing: -0.03em;
      text-align: center;
    }
    .sub {
      text-align: center;
      color: var(--wu-muted);
      font-size: 0.88rem;
      margin-top: -6px;
    }
    .steps {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      margin-bottom: 4px;
      flex-wrap: wrap;
    }
    .step {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--wu-muted-2);
      font-size: 0.74rem;
      font-weight: 700;
    }
    .step-dot {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: var(--wu-lavender);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 0.7rem;
      font-weight: 800;
    }
    .step.active {
      color: var(--wu-ink);
    }
    .step.active .step-dot {
      background: var(--wu-yellow);
      color: #111;
    }
    .step.done .step-dot {
      background: #1c1c21;
      color: #fff;
    }
    .step-line {
      width: 26px;
      height: 2px;
      background: var(--wu-lavender-3);
      border-radius: 2px;
    }
    form {
      display: flex;
      flex-direction: column;
      gap: 13px;
      margin-top: 4px;
    }
    .otp-input input {
      text-align: center;
      font-size: 1.7rem;
      letter-spacing: 0.45em;
      font-weight: 800;
      padding-left: 0.45em;
    }
    .demo-code {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      background: #fffbe0;
      border: 1px dashed #d8b800;
      border-radius: 16px;
      padding: 12px 14px;
    }
    .demo-code strong {
      font-size: 1.35rem;
      letter-spacing: 0.25em;
      display: block;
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
    }
    .notice-box {
      display: flex;
      align-items: center;
      gap: 8px;
      background: var(--wu-green-soft);
      color: #087443;
      padding: 11px 14px;
      border-radius: 12px;
      font-size: 0.84rem;
      font-weight: 600;
      text-align: left;
    }
    .login-line {
      text-align: center;
      font-size: 0.85rem;
      color: var(--wu-muted);
    }
    .copy {
      text-align: center;
      font-size: 0.78rem;
      color: var(--wu-muted);
      margin-top: auto;
      padding-top: 12px;
    }
    .kyc-card {
      background: #fff;
      border-radius: 24px;
      padding: 20px;
      box-shadow: var(--wu-shadow-soft);
    }
    .btn-ghost {
      background: transparent;
      color: var(--wu-muted);
    }
    @media (max-width: 960px) {
      .register-page {
        grid-template-columns: 1fr;
      }
      .photo-panel {
        display: none;
      }
      .form-panel {
        padding: 12px 6px 10px;
        min-height: calc(100vh - 36px);
      }
    }
  `,
})
export class RegisterPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly i18n = inject(I18nService);
  private readonly toast = inject(ToastService);

  readonly countries = COUNTRIES;
  readonly steps = [
    { n: 1, labelKey: 'register.stepData' },
    { n: 2, labelKey: 'register.stepOtp' },
    { n: 3, labelKey: 'register.stepKyc' },
  ];

  readonly step = signal<'data' | 'otp' | 'kyc'>('data');
  readonly stepIndex = computed(() => (this.step() === 'data' ? 0 : this.step() === 'otp' ? 1 : 2));
  readonly error = signal('');
  readonly loading = signal(false);
  readonly confirmNotice = signal('');
  readonly demoSmsCode = signal('');
  readonly emailValue = signal('');
  readonly phoneValue = signal('');

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
    phone: ['', [Validators.required, Validators.minLength(6)]],
    countryCode: ['ES', [Validators.required]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirm: ['', [Validators.required]],
  });

  readonly otpForm = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
  });

  submitData(): void {
    this.error.set('');
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      if (this.form.controls.confirm.value !== this.form.controls.password.value) {
        this.error.set(this.i18n.t('validation.passwordMatch'));
      } else {
        this.error.set(this.i18n.t('validation.fixFields'));
      }
      return;
    }
    const v = this.form.getRawValue();
    if (v.password !== v.confirm) {
      this.error.set(this.i18n.t('validation.passwordMatch'));
      return;
    }
    const res = this.auth.startRegistration({
      name: v.name,
      email: v.email,
      phone: v.phone,
      countryCode: v.countryCode,
      password: v.password,
      language: this.i18n.lang(),
    });
    if (!res.ok) {
      this.error.set(this.i18n.t('register.errorDuplicate'));
      return;
    }
    this.emailValue.set(v.email);
    this.phoneValue.set(v.phone);
    this.demoSmsCode.set(res.otp ?? '');
    this.otpForm.reset({ code: '' });
    this.step.set('otp');
  }

  useOtp(): void {
    this.otpForm.setValue({ code: this.demoSmsCode() });
  }

  resendOtp(): void {
    const code = this.auth.regenerateOtp();
    if (code) {
      this.demoSmsCode.set(code);
      this.otpForm.reset({ code: '' });
      this.toast.info(this.i18n.t('register.otpResent'));
    }
  }

  async submitOtp(): Promise<void> {
    this.error.set('');
    if (this.otpForm.invalid) {
      this.error.set(this.i18n.t('login.errorCode'));
      return;
    }
    if (this.loading()) return;
    this.loading.set(true);
    const res = await this.auth.confirmRegistrationOtp(this.otpForm.controls.code.value);
    this.loading.set(false);
    if (!res.ok) {
      if (res.error === 'duplicate_email') {
        this.error.set(this.i18n.t('register.errorDuplicate'));
      } else if (res.error === 'invalid_email') {
        this.error.set(this.i18n.t('register.errorInvalidEmail'));
      } else if (res.error === 'weak_password') {
        this.error.set(this.i18n.t('register.errorWeakPassword'));
      } else if (res.error === 'rate_limit') {
        this.error.set(this.i18n.t('register.errorRateLimit'));
      } else if (res.error === 'remote_error') {
        this.error.set(this.i18n.t('register.errorRemote'));
      } else {
        this.error.set(this.i18n.t('login.errorCode'));
      }
      return;
    }
    this.error.set('');
    this.confirmNotice.set(
      res.emailConfirmationSent
        ? this.i18n.t('register.emailConfirmSent', { email: this.emailValue() })
        : '',
    );
    this.step.set('kyc');
  }

  backToData(): void {
    this.step.set('data');
    this.error.set('');
  }

  finishKyc(): void {
    this.router.navigateByUrl('/app/inicio');
  }

  skipKyc(): void {
    this.toast.info(this.i18n.t('register.kycLater'));
    this.router.navigateByUrl('/app/inicio');
  }
}
