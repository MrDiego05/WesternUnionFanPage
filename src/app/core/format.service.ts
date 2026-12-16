import { Injectable, inject } from '@angular/core';
import { I18nService } from './i18n/i18n.service';
import { currencyByCode, countryName, currencyName, rateDecimals } from './currency';

@Injectable({ providedIn: 'root' })
export class FormatService {
  private readonly i18n = inject(I18nService);

  locale(): string {
    return this.i18n.locale();
  }

  private nf(decimals: number, minDecimals = decimals): Intl.NumberFormat {
    return new Intl.NumberFormat(this.locale(), {
      minimumFractionDigits: minDecimals,
      maximumFractionDigits: decimals,
    });
  }

  number(value: number, decimals = 2): string {
    return this.nf(decimals).format(value);
  }

  money(value: number, currency: string, withCode = false): string {
    const info = currencyByCode(currency);
    const formatted = this.nf(info.decimals).format(value);
    const sign = value < 0 ? '-' : '';
    const abs = sign ? formatted.replace('-', '') : formatted;
    return `${sign}${info.symbol}${abs}${withCode ? ' ' + currency : ''}`;
  }

  moneySigned(value: number, currency: string, withCode = true): string {
    const s = this.money(value, currency, withCode);
    return value > 0 ? `+${s}` : s;
  }

  rate(rate: number): string {
    const decimals = rateDecimals(rate);
    return this.nf(decimals, Math.min(decimals, 2)).format(rate);
  }

  rateLabel(rate: number, fromCurrency: string, toCurrency: string): string {
    return `1 ${fromCurrency} = ${this.rate(rate)} ${toCurrency}`;
  }

  date(iso: string | Date, style: 'short' | 'long' | 'dayMonth' = 'short'): string {
    const d = typeof iso === 'string' ? new Date(iso) : iso;
    if (Number.isNaN(d.getTime())) return '—';
    const opts: Intl.DateTimeFormatOptions =
      style === 'long'
        ? { day: 'numeric', month: 'long', year: 'numeric' }
        : style === 'dayMonth'
          ? { day: '2-digit', month: 'short' }
          : { day: '2-digit', month: 'short', year: 'numeric' };
    return new Intl.DateTimeFormat(this.locale(), opts).format(d);
  }

  time(iso: string | Date | number): string {
    const d = typeof iso === 'string' || typeof iso === 'number' ? new Date(iso) : iso;
    if (Number.isNaN(d.getTime())) return '—';
    return new Intl.DateTimeFormat(this.locale(), {
      hour: '2-digit',
      minute: '2-digit',
      hour12: this.i18n.lang() === 'en',
    }).format(d);
  }

  dateTime(iso: string | Date): string {
    return `${this.date(iso)} · ${this.time(iso)}`;
  }

  utcDateTime(iso: string | Date): string {
    const d = typeof iso === 'string' ? new Date(iso) : iso;
    if (Number.isNaN(d.getTime())) return '—';
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} UTC`;
  }

  country(code: string): string {
    return countryName(code, this.i18n.lang());
  }

  currency(code: string): string {
    return currencyName(code, this.i18n.lang());
  }

  maskName(name: string): string {
    const clean = (name ?? '').trim();
    if (!clean) return '—';
    return clean
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => `${part.charAt(0).toUpperCase()}***`)
      .join(' ');
  }

  initials(name: string): string {
    return (name ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('');
  }

  formatMtcn(mtcn: string): string {
    const digits = (mtcn ?? '').replace(/\D/g, '');
    if (digits.length === 10) return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
    return mtcn;
  }

  formatMtcnHyphen(mtcn: string): string {
    const digits = (mtcn ?? '').replace(/\D/g, '');
    if (digits.length === 10) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
    return mtcn;
  }
}
