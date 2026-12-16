import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { Quote, QuoteRequest, RATE_LOCK_MINUTES, RateLock } from '../models';
import { countryByCode, crossRate, currencyByCode, convert, roundTo } from '../currency';

const LOCK_KEY = 'wu_digital_rate_lock';

@Injectable({ providedIn: 'root' })
export class FxService {
  private readonly destroyRef = inject(DestroyRef);

  readonly lock = signal<RateLock | null>(this.restoreLock());
  readonly now = signal<number>(Date.now());
  readonly ratesUpdatedAt = signal<number>(Date.now());

  readonly remainingMs = computed(() => {
    const l = this.lock();
    if (!l) return 0;
    return Math.max(0, l.expiresAt - this.now());
  });

  readonly remainingLabel = computed(() => {
    const total = Math.ceil(this.remainingMs() / 1000);
    const mm = String(Math.floor(total / 60)).padStart(2, '0');
    const ss = String(total % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  });

  readonly lockActive = computed(() => {
    const l = this.lock();
    return !!l && l.expiresAt > this.now();
  });

  readonly lockExpired = computed(() => {
    const l = this.lock();
    return !!l && l.expiresAt <= this.now();
  });

  constructor() {
    const tick = setInterval(() => this.now.set(Date.now()), 1000);
    const fxTick = setInterval(() => this.ratesUpdatedAt.set(Date.now()), 60000);
    this.destroyRef.onDestroy(() => {
      clearInterval(tick);
      clearInterval(fxTick);
    });
  }

  private restoreLock(): RateLock | null {
    try {
      const raw = localStorage.getItem(LOCK_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as RateLock;
      if (parsed && parsed.expiresAt > Date.now()) return parsed;
      localStorage.removeItem(LOCK_KEY);
    } catch {
      /* noop */
    }
    return null;
  }

  private persistLock(lock: RateLock | null): void {
    try {
      if (lock) localStorage.setItem(LOCK_KEY, JSON.stringify(lock));
      else localStorage.removeItem(LOCK_KEY);
    } catch {
      /* noop */
    }
  }

  quote(req: QuoteRequest, lockedRate?: number | null): Quote {
    const origin = countryByCode(req.originCountry);
    const dest = countryByCode(req.destCountry);
    const originInfo = currencyByCode(origin.currency);
    const destInfo = currencyByCode(dest.currency);
    const marketRate = crossRate(origin.currency, dest.currency);
    const rate = lockedRate && lockedRate > 0 ? lockedRate : marketRate;

    const feeUsd = req.channel === 'agent' || req.promo ? 0 : this.feeUsdFor(req.deliveryMethod);
    const fee = roundTo(convert(feeUsd, 'USD', origin.currency), 2);

    const raw = Number.isFinite(req.amount) && req.amount > 0 ? req.amount : 0;
    let amountOrigin: number;
    let amountDest: number;
    if (req.reverse) {
      amountDest = roundTo(raw, destInfo.decimals);
      amountOrigin = roundTo(raw / rate, originInfo.decimals);
    } else {
      amountOrigin = raw;
      amountDest = roundTo(raw * rate, destInfo.decimals);
    }

    return {
      originCountry: origin.code,
      destCountry: dest.code,
      originCurrency: origin.currency,
      destCurrency: dest.currency,
      amountOrigin,
      fee,
      rate,
      amountDest,
      totalToPay: roundTo(amountOrigin + fee, 2),
      deliveryMethod: req.deliveryMethod,
      reverse: req.reverse,
    };
  }

  private feeUsdFor(method: QuoteRequest['deliveryMethod']): number {
    return method === 'cash' ? 3 : 0;
  }

  createLock(req: QuoteRequest): RateLock {
    const origin = countryByCode(req.originCountry);
    const dest = countryByCode(req.destCountry);
    const now = Date.now();
    const lock: RateLock = {
      id: `rl-${now.toString(36)}`,
      originCountry: origin.code,
      destCountry: dest.code,
      deliveryMethod: req.deliveryMethod,
      rate: crossRate(origin.currency, dest.currency),
      createdAt: now,
      expiresAt: now + RATE_LOCK_MINUTES * 60 * 1000,
    };
    this.lock.set(lock);
    this.persistLock(lock);
    return lock;
  }

  clearLock(): void {
    this.lock.set(null);
    this.persistLock(null);
  }

  refreshRates(): void {
    this.ratesUpdatedAt.set(Date.now());
  }
}
