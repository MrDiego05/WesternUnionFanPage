import { Language } from './models';

export interface CurrencyInfo {
  code: string;
  symbol: string;
  decimals: number;
  ratePerUsd: number;
  nameEs: string;
  nameEn: string;
}

export interface CountryInfo {
  code: string;
  nameEs: string;
  nameEn: string;
  currency: string;
  flag: string;
}

export const CURRENCIES: Record<string, CurrencyInfo> = {
  USD: { code: 'USD', symbol: '$', decimals: 2, ratePerUsd: 1, nameEs: 'Dólar estadounidense', nameEn: 'US Dollar' },
  EUR: { code: 'EUR', symbol: '€', decimals: 2, ratePerUsd: 0.92, nameEs: 'Euro', nameEn: 'Euro' },
  MXN: { code: 'MXN', symbol: '$', decimals: 2, ratePerUsd: 17.15, nameEs: 'Peso mexicano', nameEn: 'Mexican Peso' },
  COP: { code: 'COP', symbol: '$', decimals: 0, ratePerUsd: 4285, nameEs: 'Peso colombiano', nameEn: 'Colombian Peso' },
  PEN: { code: 'PEN', symbol: 'S/', decimals: 2, ratePerUsd: 3.72, nameEs: 'Sol peruano', nameEn: 'Peruvian Sol' },
  DOP: { code: 'DOP', symbol: 'RD$', decimals: 2, ratePerUsd: 59.5, nameEs: 'Peso dominicano', nameEn: 'Dominican Peso' },
  GTQ: { code: 'GTQ', symbol: 'Q', decimals: 2, ratePerUsd: 7.75, nameEs: 'Quetzal guatemalteco', nameEn: 'Guatemalan Quetzal' },
  HNL: { code: 'HNL', symbol: 'L', decimals: 2, ratePerUsd: 24.8, nameEs: 'Lempira hondureño', nameEn: 'Honduran Lempira' },
  NIO: { code: 'NIO', symbol: 'C$', decimals: 2, ratePerUsd: 36.7, nameEs: 'Córdoba nicaragüense', nameEn: 'Nicaraguan Córdoba' },
  BOB: { code: 'BOB', symbol: 'Bs', decimals: 2, ratePerUsd: 6.9, nameEs: 'Boliviano', nameEn: 'Bolivian Boliviano' },
  CLP: { code: 'CLP', symbol: '$', decimals: 0, ratePerUsd: 940, nameEs: 'Peso chileno', nameEn: 'Chilean Peso' },
  ARS: { code: 'ARS', symbol: '$', decimals: 0, ratePerUsd: 1010, nameEs: 'Peso argentino', nameEn: 'Argentine Peso' },
  BRL: { code: 'BRL', symbol: 'R$', decimals: 2, ratePerUsd: 5.45, nameEs: 'Real brasileño', nameEn: 'Brazilian Real' },
  GBP: { code: 'GBP', symbol: '£', decimals: 2, ratePerUsd: 0.79, nameEs: 'Libra esterlina', nameEn: 'British Pound' },
  CAD: { code: 'CAD', symbol: 'C$', decimals: 2, ratePerUsd: 1.38, nameEs: 'Dólar canadiense', nameEn: 'Canadian Dollar' },
  CRC: { code: 'CRC', symbol: '₡', decimals: 2, ratePerUsd: 515, nameEs: 'Colón costarricense', nameEn: 'Costa Rican Colón' },
};

export const COUNTRIES: CountryInfo[] = [
  { code: 'US', nameEs: 'Estados Unidos', nameEn: 'United States', currency: 'USD', flag: '🇺🇸' },
  { code: 'ES', nameEs: 'España', nameEn: 'Spain', currency: 'EUR', flag: '🇪🇸' },
  { code: 'MX', nameEs: 'México', nameEn: 'Mexico', currency: 'MXN', flag: '🇲🇽' },
  { code: 'CO', nameEs: 'Colombia', nameEn: 'Colombia', currency: 'COP', flag: '🇨🇴' },
  { code: 'PE', nameEs: 'Perú', nameEn: 'Peru', currency: 'PEN', flag: '🇵🇪' },
  { code: 'DO', nameEs: 'República Dominicana', nameEn: 'Dominican Republic', currency: 'DOP', flag: '🇩🇴' },
  { code: 'GT', nameEs: 'Guatemala', nameEn: 'Guatemala', currency: 'GTQ', flag: '🇬🇹' },
  { code: 'HN', nameEs: 'Honduras', nameEn: 'Honduras', currency: 'HNL', flag: '🇭🇳' },
  { code: 'SV', nameEs: 'El Salvador', nameEn: 'El Salvador', currency: 'USD', flag: '🇸🇻' },
  { code: 'NI', nameEs: 'Nicaragua', nameEn: 'Nicaragua', currency: 'NIO', flag: '🇳🇮' },
  { code: 'BO', nameEs: 'Bolivia', nameEn: 'Bolivia', currency: 'BOB', flag: '🇧🇴' },
  { code: 'CL', nameEs: 'Chile', nameEn: 'Chile', currency: 'CLP', flag: '🇨🇱' },
  { code: 'AR', nameEs: 'Argentina', nameEn: 'Argentina', currency: 'ARS', flag: '🇦🇷' },
  { code: 'BR', nameEs: 'Brasil', nameEn: 'Brazil', currency: 'BRL', flag: '🇧🇷' },
  { code: 'GB', nameEs: 'Reino Unido', nameEn: 'United Kingdom', currency: 'GBP', flag: '🇬🇧' },
  { code: 'CA', nameEs: 'Canadá', nameEn: 'Canada', currency: 'CAD', flag: '🇨🇦' },
  { code: 'CR', nameEs: 'Costa Rica', nameEn: 'Costa Rica', currency: 'CRC', flag: '🇨🇷' },
];

export const countryByCode = (code: string): CountryInfo =>
  COUNTRIES.find((c) => c.code === code) ?? COUNTRIES[0];

export const currencyByCode = (code: string): CurrencyInfo =>
  CURRENCIES[code] ?? CURRENCIES['USD'];

export const countryName = (code: string, lang: Language): string => {
  const c = countryByCode(code);
  return lang === 'es' ? c.nameEs : c.nameEn;
};

export const currencyName = (code: string, lang: Language): string => {
  const c = currencyByCode(code);
  return lang === 'es' ? c.nameEs : c.nameEn;
};

export const roundTo = (value: number, decimals: number): number => {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
};

export const crossRate = (fromCurrency: string, toCurrency: string): number => {
  const from = currencyByCode(fromCurrency).ratePerUsd;
  const to = currencyByCode(toCurrency).ratePerUsd;
  return to / from;
};

export const convert = (amount: number, fromCurrency: string, toCurrency: string): number => {
  if (fromCurrency === toCurrency) return amount;
  return amount * crossRate(fromCurrency, toCurrency);
};

export const convertToUsd = (amount: number, currency: string): number => {
  return amount / currencyByCode(currency).ratePerUsd;
};

export const rateDecimals = (rate: number): number => (Math.abs(rate) < 5 ? 4 : 2);
