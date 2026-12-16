import { Injectable, computed, inject, signal } from '@angular/core';
import { User as SupabaseUser } from '@supabase/supabase-js';
import { DatabaseService } from './database.service';
import { SupabaseService } from './supabase.service';
import {
  KycDocs,
  Language,
  RegisterPayload,
  Role,
  SavedPaymentMethod,
  User,
} from '../models';
import { countryByCode } from '../currency';

const SESSION_KEY = 'wu_digital_session';

export interface AuthResult {
  ok: boolean;
  error?:
    | 'invalid'
    | 'not_found'
    | 'duplicate_email'
    | 'inactive'
    | 'mfa_required'
    | 'email_not_confirmed'
    | 'invalid_email'
    | 'weak_password'
    | 'rate_limit'
    | 'remote_error';
  message?: string;
  user?: User;
  /** true cuando Supabase creó la cuenta y envió correo de confirmación (sin sesión todavía). */
  emailConfirmationSent?: boolean;
  supabaseUserId?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly db = inject(DatabaseService);
  private readonly supa = inject(SupabaseService);

  readonly users = computed(() => this.db.db().users);
  private readonly sessionUserId = signal<string | null>(this.readSession());
  readonly currentUser = computed<User | null>(() => {
    const id = this.sessionUserId();
    if (!id) return null;
    return this.users().find((u) => u.id === id) ?? null;
  });
  readonly isLoggedIn = computed(() => this.currentUser() !== null);

  readonly mfaChallenge = signal<{ userId: string; code: string; email: string } | null>(null);
  readonly pendingRegistration = signal<{
    payload: RegisterPayload;
    otp: string;
  } | null>(null);

  private readSession(): string | null {
    try {
      return localStorage.getItem(SESSION_KEY);
    } catch {
      return null;
    }
  }

  private writeSession(id: string | null): void {
    this.sessionUserId.set(id);
    try {
      if (id) localStorage.setItem(SESSION_KEY, id);
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      /* noop */
    }
  }

  private code6(): string {
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  private ipFor(user: User): string {
    if (user.role === 'agent') return '10.20.4.18';
    if (user.role === 'compliance') return '10.20.2.9';
    return '88.24.110.36';
  }

  private auditFor(user: User, action: string, detail: string): void {
    this.db.appendAudit(action, `Usuario ${user.id}`, detail, {
      id: user.id,
      name: user.name,
      ip: this.ipFor(user),
    });
  }

  private issueMfa(user: User): AuthResult {
    const code = this.code6();
    this.mfaChallenge.set({ userId: user.id, code, email: user.email });
    return { ok: true, error: 'mfa_required', user };
  }

  private buildUserFromSupabase(supi: SupabaseUser, password: string, fallback?: RegisterPayload): User {
    const meta = (supi.user_metadata ?? {}) as Record<string, unknown>;
    const metaCountry = typeof meta['country_code'] === 'string' ? meta['country_code'] : '';
    const country = countryByCode(fallback?.countryCode || metaCountry || 'ES');
    const lang: Language =
      fallback?.language ?? (meta['preferred_language'] === 'en' ? 'en' : 'es');
    const metaName = typeof meta['name'] === 'string' ? meta['name'] : '';
    const metaPhone = typeof meta['phone'] === 'string' ? meta['phone'] : '';
    const email = (supi.email ?? fallback?.email ?? '').trim().toLowerCase();
    return {
      id: `u-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
      role: 'client',
      name: fallback?.name.trim() || metaName || email.split('@')[0] || 'Cliente',
      email,
      phone: fallback?.phone.trim() || metaPhone,
      password,
      kycStatus: 'no_iniciado',
      kycLevel: 0,
      riskLevel: 'bajo',
      countryCode: country.code,
      address: '',
      mfaEnabled: true,
      notificationsEnabled: true,
      preferredCurrency: country.currency,
      preferredLanguage: lang,
      paymentMethods: [],
      supabaseId: supi.id,
      authProvider: 'supabase',
      emailConfirmed: !!supi.email_confirmed_at,
      createdAt: supi.created_at ?? new Date().toISOString(),
    };
  }

  /**
   * Paso 1 del login: valida credenciales y emite desafío MFA (RF-04).
   * Los usuarios locales (semilla o ya sincronizados) se validan en el espejo local;
   * si la cuenta no existe en este dispositivo, se autentica contra Supabase Auth.
   */
  async login(email: string, password: string): Promise<AuthResult> {
    const normalized = (email ?? '').trim().toLowerCase();
    const local = this.users().find((u) => u.email.toLowerCase() === normalized);
    if (local) {
      if (local.password !== password) return { ok: false, error: 'invalid' };
      return this.issueMfa(local);
    }
    if (!this.supa.configured) return { ok: false, error: 'invalid' };

    try {
      const { data, error } = await this.supa.client.auth.signInWithPassword({
        email: normalized,
        password,
      });
      if (error || !data.user) {
        const code = (error as { code?: string } | null)?.code ?? '';
        const msg = error?.message ?? '';
        if (code === 'email_not_confirmed' || /email not confirmed/i.test(msg)) {
          return { ok: false, error: 'email_not_confirmed' };
        }
        if (code === 'invalid_credentials' || /invalid login credentials/i.test(msg)) {
          return { ok: false, error: 'invalid' };
        }
        return { ok: false, error: 'remote_error', message: msg };
      }
      const mirrored = this.buildUserFromSupabase(data.user, password);
      mirrored.emailConfirmed = !!data.user.email_confirmed_at || !!data.session;
      this.db.update((d) => d.users.push(mirrored));
      return this.issueMfa(mirrored);
    } catch (e) {
      return { ok: false, error: 'remote_error', message: e instanceof Error ? e.message : 'network' };
    }
  }

  confirmMfa(code: string): AuthResult {
    const challenge = this.mfaChallenge();
    if (!challenge) return { ok: false, error: 'invalid' };
    if ((code ?? '').trim() !== challenge.code) return { ok: false, error: 'invalid' };
    const user = this.users().find((u) => u.id === challenge.userId);
    if (!user) return { ok: false, error: 'not_found' };
    this.writeSession(user.id);
    this.mfaChallenge.set(null);
    this.auditFor(user, 'LOGIN', 'Inicio de sesión verificado con MFA desde dispositivo nuevo.');
    return { ok: true, user };
  }

  resendMfa(): string | null {
    const challenge = this.mfaChallenge();
    if (!challenge) return null;
    const code = this.code6();
    this.mfaChallenge.set({ ...challenge, code });
    return code;
  }

  cancelMfa(): void {
    this.mfaChallenge.set(null);
  }

  /** Paso 1 del registro: valida duplicados y emite OTP. */
  startRegistration(payload: RegisterPayload): { ok: boolean; otp?: string; error?: 'duplicate_email' } {
    const normalized = payload.email.trim().toLowerCase();
    if (this.users().some((u) => u.email.toLowerCase() === normalized)) {
      return { ok: false, error: 'duplicate_email' };
    }
    const otp = this.code6();
    this.pendingRegistration.set({ payload: { ...payload, email: normalized }, otp });
    return { ok: true, otp };
  }

  regenerateOtp(): string | null {
    const pending = this.pendingRegistration();
    if (!pending) return null;
    const otp = this.code6();
    this.pendingRegistration.set({ ...pending, otp });
    return otp;
  }

  /**
   * Paso 2 del registro: valida el OTP local y crea la cuenta en Supabase Auth
   * (`auth.signUp`). Después refleja el usuario en la base local para operar la app.
   */
  async confirmRegistrationOtp(code: string): Promise<AuthResult> {
    const pending = this.pendingRegistration();
    if (!pending) return { ok: false, error: 'invalid' };
    if ((code ?? '').trim() !== pending.otp) return { ok: false, error: 'invalid' };
    const p = pending.payload;
    const normalized = p.email.trim().toLowerCase();
    if (this.users().some((u) => u.email.toLowerCase() === normalized)) {
      return { ok: false, error: 'duplicate_email' };
    }
    if (!this.supa.configured) return { ok: false, error: 'remote_error', message: 'supabase_not_configured' };

    let supabaseUser: SupabaseUser | null = null;
    let hasSession = false;
    try {
      const { data, error } = await this.supa.client.auth.signUp({
        email: normalized,
        password: p.password,
        options: {
          data: {
            name: p.name.trim(),
            phone: p.phone.trim(),
            country_code: p.countryCode,
            preferred_language: p.language,
            role: 'client',
            app: 'wu-digital',
          },
        },
      });
      if (error) {
        if (
          error.code === 'user_already_exists' ||
          error.code === 'email_exists' ||
          error.status === 422 ||
          /already (registered|exists)/i.test(error.message)
        ) {
          return { ok: false, error: 'duplicate_email' };
        }
        if (error.code === 'email_address_invalid' || /email address .* is invalid/i.test(error.message)) {
          return { ok: false, error: 'invalid_email' };
        }
        if (error.code === 'weak_password') {
          return { ok: false, error: 'weak_password' };
        }
        if (error.code === 'over_email_send_rate_limit' || error.status === 429) {
          return { ok: false, error: 'rate_limit' };
        }
        return { ok: false, error: 'remote_error', message: error.message };
      }
      if (!data.user) return { ok: false, error: 'remote_error', message: 'empty_user' };
      // Con confirmación de correo activa, Supabase ofusca correos ya existentes con identities vacías.
      if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        return { ok: false, error: 'duplicate_email' };
      }
      supabaseUser = data.user;
      hasSession = !!data.session;
    } catch (e) {
      return { ok: false, error: 'remote_error', message: e instanceof Error ? e.message : 'network' };
    }

    const newUser = this.buildUserFromSupabase(supabaseUser, p.password, p);
    newUser.emailConfirmed = hasSession || !!supabaseUser.email_confirmed_at;
    this.db.update((d) => d.users.push(newUser));
    this.writeSession(newUser.id);
    this.pendingRegistration.set(null);
    this.db.appendAudit(
      'USER_REGISTERED',
      `Usuario ${newUser.id}`,
      `Registro completado con verificación OTP y MFA. Cuenta Supabase Auth: ${supabaseUser.id}.`,
      { id: newUser.id, name: newUser.name, ip: '88.24.110.36' },
    );
    this.db.appendNotification(
      newUser.id,
      'notif.welcome.title',
      'notif.welcome.body',
      undefined,
      '/app/perfil',
    );
    return {
      ok: true,
      user: newUser,
      emailConfirmationSent: !newUser.emailConfirmed,
      supabaseUserId: supabaseUser.id,
    };
  }

  logout(): void {
    const user = this.currentUser();
    if (user) {
      this.auditFor(user, 'LOGOUT', 'Cierre de sesión.');
    }
    this.writeSession(null);
    this.mfaChallenge.set(null);
    void this.supa.client.auth.signOut().catch(() => {
      /* sesión local de demo sin sesión remota */
    });
  }

  updateUser(patch: Partial<User>): void {
    const current = this.currentUser();
    if (!current) return;
    this.db.update((d) => {
      const idx = d.users.findIndex((u) => u.id === current.id);
      if (idx >= 0) d.users[idx] = { ...d.users[idx], ...patch, id: current.id };
    });
  }

  /** Actualiza datos de perfil del usuario autenticado y deja rastro en auditoría. */
  updateProfile(
    patch: Partial<Pick<User, 'name' | 'phone' | 'address' | 'city' | 'countryCode' | 'avatar'>>,
    detail: string,
  ): void {
    const current = this.currentUser();
    if (!current) return;
    this.updateUser(patch);
    this.auditFor(current, 'PROFILE_UPDATED', detail);
  }

  submitKyc(docType: string, docNumber: string, docs: KycDocs): { ok: boolean } {
    const current = this.currentUser();
    if (!current) return { ok: false };
    const nextLevel = (current.kycLevel >= 2 ? 2 : 1) as 1 | 2;
    this.updateUser({
      documentType: docType,
      documentNumber: docNumber,
      kycDocs: docs,
      kycStatus: 'aprobado',
      kycLevel: nextLevel,
      riskLevel: 'bajo',
      kycSubmittedAt: new Date().toISOString(),
      biometricRenewedAt: new Date().toISOString(),
    });
    this.auditFor(current, 'KYC_APPROVED', `Verificación KYC simulada aprobada (Nivel ${nextLevel}).`);
    this.db.appendNotification(
      current.id,
      'notif.kycApproved.title',
      'notif.kycApproved.body',
      { level: nextLevel },
      '/app/perfil',
    );
    return { ok: true };
  }

  addPaymentMethod(method: Omit<SavedPaymentMethod, 'id'>): void {
    const current = this.currentUser();
    if (!current) return;
    const list = [...(current.paymentMethods ?? [])];
    if (method.primary) list.forEach((m) => (m.primary = false));
    list.push({ ...method, id: `pm-${Date.now().toString(36)}` });
    this.updateUser({ paymentMethods: list });
    this.auditFor(current, 'PAYMENT_METHOD_TOKENIZED', `Método ${method.brand} •••• ${method.last4} tokenizado.`);
  }

  updatePreferences(prefs: {
    mfaEnabled?: boolean;
    notificationsEnabled?: boolean;
    preferredCurrency?: string;
    preferredLanguage?: Language;
  }): void {
    this.updateUser(prefs);
    const current = this.currentUser();
    if (current) {
      this.auditFor(current, 'PREFERENCES_UPDATED', 'Preferencias de seguridad/notificaciones actualizadas.');
    }
  }

  homeForRole(role: Role): string {
    if (role === 'agent') return '/cajero';
    if (role === 'compliance') return '/cumplimiento';
    return '/app/inicio';
  }

  resetDemo(): void {
    this.writeSession(null);
    this.mfaChallenge.set(null);
    this.pendingRegistration.set(null);
    void this.supa.client.auth.signOut().catch(() => {
      /* noop */
    });
    this.db.resetDemo();
  }
}
