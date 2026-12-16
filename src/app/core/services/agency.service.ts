import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { Agency } from '../models';

export interface AgencyFilters {
  query: string;
  openNow: boolean;
  cashAvailable: boolean;
  service: 'all' | 'cash_send' | 'cash_pickup' | 'bank_deposit' | 'wallet';
  country: string;
}

@Injectable({ providedIn: 'root' })
export class AgencyService {
  private readonly destroyRef = inject(DestroyRef);
  readonly now = signal(new Date());

  constructor() {
    const t = setInterval(() => this.now.set(new Date()), 60000);
    this.destroyRef.onDestroy(() => clearInterval(t));
  }

  private toMinutes(hhmm: string): number {
    const [h, m] = hhmm.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  }

  isOpen(agency: Agency, now: Date = this.now()): boolean {
    const day = now.getDay();
    const range =
      day === 0 ? agency.schedule.sun : day === 6 ? agency.schedule.sat : agency.schedule.monFri;
    if (!range) return false;
    const mins = now.getHours() * 60 + now.getMinutes();
    return mins >= this.toMinutes(range[0]) && mins < this.toMinutes(range[1]);
  }

  mainHours(agency: Agency): string {
    return `${agency.schedule.monFri[0]} - ${agency.schedule.monFri[1]}`;
  }

  distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLng / 2) *
        Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  filter(
    agencies: Agency[],
    filters: AgencyFilters,
    center: { lat: number; lng: number } | null,
  ): Agency[] {
    const q = filters.query.trim().toLowerCase();
    const list = agencies.filter((a) => {
      if (filters.country !== 'all' && a.countryCode !== filters.country) return false;
      if (filters.openNow && !this.isOpen(a)) return false;
      if (filters.cashAvailable && !a.cashAvailable) return false;
      if (filters.service !== 'all' && !a.services.includes(filters.service)) return false;
      if (q) {
        const hay = `${a.name} ${a.address} ${a.city} ${a.postalCode} ${a.countryCode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (center) {
      list.sort(
        (a, b) =>
          this.distanceKm(center.lat, center.lng, a.lat, a.lng) -
          this.distanceKm(center.lat, center.lng, b.lat, b.lng),
      );
    }
    return list;
  }
}
