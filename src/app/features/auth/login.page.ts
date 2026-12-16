import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '../../core/i18n/t.pipe';
import { I18nService } from '../../core/i18n/i18n.service';
import { WuLogo } from '../../shared/wu-logo';
import { LanguageSwitch } from '../../shared/language-switch';
import { AuthService } from '../../core/services/auth.service';
import { Role } from '../../core/models';

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, WuLogo, LanguageSwitch],
  template: `
    <div class="login-page">
      <div class="photo-panel" aria-hidden="true">
        <img src="images/login-photo.jpg" alt="" />
      </div>

      <div class="form-panel">
        <header class="login-top">
          <a routerLink="/" aria-label="Western Union"><wu-logo size="sm" /></a>
          <app-language-switch />
        </header>

        <div class="form-box">
          @if (step() === 'credentials') {
            <h1>{{ 'login.title' | t }}</h1>
            <p class="sub">{{ 'login.subtitle' | t }}</p>

            <form [formGroup]="form" (ngSubmit)="submitCredentials()" novalidate>
              <div class="field" [class.invalid]="form.controls.email.touched && form.controls.email.invalid">
                <label class="sr-only" for="login-email">{{ 'login.email' | t }}</label>
                <div class="input-wrap">
                  <input
                    id="login-email"
                    type="email"
                    formControlName="email"
                    [placeholder]="'login.emailPlaceholder' | t"
                    autocomplete="username"
                  />
                </div>
              </div>
              <div class="field" [class.invalid]="form.controls.password.touched && form.controls.password.invalid">
                <label class="sr-only" for="login-password">{{ 'login.password' | t }}</label>
                <div class="input-wrap">
                  <input
                    id="login-password"
                    type="password"
                    formControlName="password"
                    [placeholder]="'login.passwordPlaceholder' | t"
                    autocomplete="current-password"
                  />
                </div>
              </div>

              @if (error()) {
                <p class="error-box" role="alert">
                  <span class="material-symbols-rounded icon-sm">error</span>
                  {{ error() }}
                </p>
              }

              <button type="submit" class="btn btn-dark btn-block submit-btn" [disabled]="loading()">
                <span class="material-symbols-rounded">{{ loading() ? 'hourglass_top' : 'login' }}</span>
                {{ (loading() ? 'login.verifying' : 'login.submit') | t }}
              </button>
            </form>

            <p class="register-line">
              {{ 'login.noAccount' | t }}
              <a routerLink="/registro" class="link">{{ 'login.createAccount' | t }}</a>
            </p>

            <div class="demo-box">
              <p class="eyebrow">{{ 'login.demoTitle' | t }}</p>
              <p class="demo-hint">{{ 'login.demoHint' | t }}</p>
              <div class="demo-grid">
                @for (d of demoAccounts; track d.role) {
                  <button type="button" class="demo-card" (click)="quickFill(d.role, d.email)">
                    <span class="material-symbols-rounded">{{ d.icon }}</span>
                    <span class="demo-role">{{ d.labelKey | t }}</span>
                    <span class="demo-email">{{ d.email }}</span>
                  </button>
                }
              </div>
            </div>
          } @else {
            <h1>{{ 'login.mfaTitle' | t }}</h1>
            <p class="sub">{{ 'login.mfaSubtitle' | t }}</p>

            <div class="mfa-email">
              <span class="material-symbols-rounded">alternate_email</span>
              <span>{{ challengeEmail() }}</span>
            </div>

            <form [formGroup]="mfaForm" (ngSubmit)="submitMfa()" novalidate>
              <div class="field">
                <label class="field-label" for="mfa-code">{{ 'login.mfaCode' | t }}</label>
                <div class="input-wrap mfa-input">
                  <input
                    id="mfa-code"
                    type="text"
                    inputmode="numeric"
                    maxlength="6"
                    formControlName="code"
                    placeholder="000000"
                    autocomplete="one-time-code"
                  />
                </div>
                <p class="small muted">{{ 'login.mfaDeviceNote' | t }}</p>
              </div>

              <div class="demo-code" role="note">
                <div>
                  <span class="eyebrow">{{ 'login.demoCodeLabel' | t }}</span>
                  <strong>{{ demoCode() }}</strong>
                </div>
                <button type="button" class="btn btn-soft btn-sm" (click)="useDemoCode()">
                  {{ 'login.useCode' | t }}
                </button>
              </div>

              @if (error()) {
                <p class="error-box" role="alert">
                  <span class="material-symbols-rounded icon-sm">error</span>
                  {{ error() }}
                </p>
              }

              <button type="submit" class="btn btn-dark btn-block submit-btn">
                <span class="material-symbols-rounded">verified_user</span>
                {{ 'login.verify' | t }}
              </button>
              <div class="mfa-actions">
                <button type="button" class="btn-link" (click)="resend()">{{ 'login.resendCode' | t }}</button>
                <button type="button" class="btn-link" (click)="backToCredentials()">{{ 'login.back' | t }}</button>
              </div>
            </form>
          }
        </div>

        <footer class="copy">Western Union © 2026</footer>
      </div>
    </div>
  `,
  styles: `
    .login-page {
      min-height: 100vh;
      background: var(--wu-bg);
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      gap: 0;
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
      background: linear-gradient(180deg, rgba(255, 216, 0, 0) 55%, rgba(255, 216, 0, 0.88) 100%);
      pointer-events: none;
    }
    .form-panel {
      display: flex;
      flex-direction: column;
      padding: 10px 18px 6px clamp(20px, 5vw, 80px);
      min-height: calc(100vh - 36px);
    }
    .login-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .form-box {
      width: min(100%, 460px);
      margin: auto;
      padding: 26px 0;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    h1 {
      text-align: center;
      font-size: clamp(1.7rem, 2.6vw, 2.15rem);
      font-weight: 800;
      letter-spacing: -0.03em;
    }
    .sub {
      text-align: center;
      color: var(--wu-muted);
      font-size: 0.9rem;
      margin-top: -8px;
    }
    form {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin-top: 6px;
    }
    .input-wrap {
      border-radius: 18px;
      min-height: 58px;
      padding: 0 22px;
    }
    .input-wrap input {
      font-weight: 500;
      font-size: 1rem;
    }
    .submit-btn {
      margin-top: 8px;
      border-radius: 18px;
      min-height: 56px;
      font-size: 1rem;
      letter-spacing: 0.01em;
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
    .register-line {
      text-align: center;
      font-size: 0.85rem;
      color: var(--wu-muted);
    }
    .demo-box {
      margin-top: 10px;
      background: #fff;
      border: 1px solid var(--wu-border);
      border-radius: 22px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .demo-hint {
      font-size: 0.76rem;
      color: var(--wu-muted);
      line-height: 1.4;
    }
    .demo-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      margin-top: 4px;
    }
    .demo-card {
      border: 1px solid var(--wu-border);
      background: var(--wu-lavender);
      border-radius: 14px;
      padding: 10px 8px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 3px;
      text-align: center;
      transition: background-color 0.15s ease;
    }
    .demo-card:hover {
      background: var(--wu-yellow);
    }
    .demo-card .material-symbols-rounded {
      font-size: 20px;
    }
    .demo-role {
      font-size: 0.78rem;
      font-weight: 800;
    }
    .demo-email {
      font-size: 0.6rem;
      color: var(--wu-muted);
      word-break: break-all;
      line-height: 1.25;
    }
    .mfa-email {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      background: var(--wu-lavender);
      border-radius: 999px;
      padding: 10px 16px;
      font-weight: 700;
      font-size: 0.86rem;
    }
    .mfa-input input {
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
    .mfa-actions {
      display: flex;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .mfa-actions .btn-link {
      font-size: 0.82rem;
    }
    .copy {
      text-align: center;
      font-size: 0.78rem;
      color: var(--wu-muted);
      margin-top: auto;
      padding-top: 12px;
    }
    @media (max-width: 900px) {
      .login-page {
        grid-template-columns: 1fr;
      }
      .photo-panel {
        display: none;
      }
      .form-panel {
        padding: 12px 8px 10px;
        min-height: calc(100vh - 36px);
      }
    }
    @media (max-width: 420px) {
      .demo-grid {
        grid-template-columns: 1fr;
      }
      .demo-card {
        flex-direction: row;
        justify-content: flex-start;
        text-align: left;
        gap: 8px;
      }
    }
  `,
})
export class LoginPage {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly i18n = inject(I18nService);

  readonly step = signal<'credentials' | 'mfa'>('credentials');
  readonly error = signal('');
  readonly demoCode = signal('');
  readonly challengeEmail = signal('');
  readonly loading = signal(false);

  readonly demoAccounts: Array<{ role: Role; email: string; labelKey: string; icon: string }> = [
    { role: 'client', email: 'carlos.mendoza@email.com', labelKey: 'roles.client', icon: 'person' },
    { role: 'agent', email: 'carlos.r@westernunion.com', labelKey: 'roles.agent', icon: 'storefront' },
    { role: 'compliance', email: 'oficial.aml@westernunion.com', labelKey: 'roles.compliance', icon: 'policy' },
  ];

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(4)]],
  });

  readonly mfaForm = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
  });

  quickFill(role: Role, email: string): void {
    this.form.setValue({ email, password: 'demo1234' });
    this.error.set('');
    void this.submitCredentials();
  }

  async submitCredentials(): Promise<void> {
    this.error.set('');
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.error.set(this.i18n.t('login.errorInvalid'));
      return;
    }
    if (this.loading()) return;
    const { email, password } = this.form.getRawValue();
    this.loading.set(true);
    const res = await this.auth.login(email, password);
    this.loading.set(false);
    if (!res.ok) {
      if (res.error === 'email_not_confirmed') {
        this.error.set(this.i18n.t('login.errorEmailNotConfirmed'));
      } else if (res.error === 'remote_error') {
        this.error.set(this.i18n.t('login.errorRemote'));
      } else {
        this.error.set(this.i18n.t('login.errorInvalid'));
      }
      return;
    }
    const challenge = this.auth.mfaChallenge();
    this.demoCode.set(challenge?.code ?? '');
    this.challengeEmail.set(challenge?.email ?? email);
    this.mfaForm.reset({ code: '' });
    this.step.set('mfa');
  }

  submitMfa(): void {
    this.error.set('');
    if (this.mfaForm.invalid) {
      this.error.set(this.i18n.t('login.errorCode'));
      return;
    }
    const res = this.auth.confirmMfa(this.mfaForm.controls.code.value);
    if (!res.ok || !res.user) {
      this.error.set(this.i18n.t('login.errorCode'));
      return;
    }
    const user = res.user;
    const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
    const base = user.role === 'agent' ? '/cajero' : user.role === 'compliance' ? '/cumplimiento' : '/app';
    if (returnUrl && returnUrl.startsWith(base)) {
      this.router.navigateByUrl(returnUrl);
    } else {
      this.router.navigateByUrl(this.auth.homeForRole(user.role));
    }
  }

  useDemoCode(): void {
    this.mfaForm.setValue({ code: this.demoCode() });
  }

  resend(): void {
    const code = this.auth.resendMfa();
    if (code) {
      this.demoCode.set(code);
      this.mfaForm.reset({ code: '' });
    }
  }

  backToCredentials(): void {
    this.auth.cancelMfa();
    this.step.set('credentials');
    this.error.set('');
    this.mfaForm.reset({ code: '' });
  }
}
