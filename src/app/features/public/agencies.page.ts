import { Component, ElementRef, OnDestroy, ViewChild, afterNextRender, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import * as L from 'leaflet';
import { TranslatePipe } from '../../core/i18n/t.pipe';
import { I18nService } from '../../core/i18n/i18n.service';
import { AgencyService, AgencyFilters } from '../../core/services/agency.service';
import { TransferService } from '../../core/services/transfer.service';
import { ToastService } from '../../core/services/toast.service';
import { FormatService } from '../../core/format.service';
import { Agency } from '../../core/models';
import { WuLogo } from '../../shared/wu-logo';
import { LanguageSwitch } from '../../shared/language-switch';

type ServiceKey = 'cash_send' | 'cash_pickup' | 'bank_deposit' | 'wallet';

@Component({
  selector: 'app-agencies-page',
  imports: [FormsModule, RouterLink, TranslatePipe, WuLogo, LanguageSwitch],
  template: `
    <header class="pub-header">
      <a routerLink="/" aria-label="Western Union"><wu-logo /></a>
      <div class="row">
        <app-language-switch />
        <a routerLink="/login" class="btn btn-dark btn-sm">{{ 'landing.login' | t }}</a>
        <a routerLink="/registro" class="btn btn-yellow btn-sm hide-sm">{{ 'landing.footer.createAccount' | t }}</a>
      </div>
    </header>

    <main class="page">
      <div class="page-head locator-head">
        <div>
          <span class="eyebrow">{{ 'agencies.eyebrow' | t }}</span>
          <h1 class="page-title">{{ 'agencies.title' | t }}</h1>
          <p class="page-subtitle">{{ 'agencies.subtitle' | t }}</p>
        </div>
        <div class="geo-actions">
          @if (center()) {
            <button type="button" class="chip active" (click)="clearLocation()" [attr.aria-label]="'agencies.clearLocation' | t">
              <span class="material-symbols-rounded icon-sm">my_location</span>
              {{ 'agencies.sortedByDistance' | t }}
              <span class="material-symbols-rounded icon-sm">close</span>
            </button>
          } @else {
            <button type="button" class="btn btn-dark" (click)="locate()" [disabled]="locating()">
              <span class="material-symbols-rounded">{{ locating() ? 'hourglass_top' : 'my_location' }}</span>
              {{ (locating() ? 'agencies.locating' : 'agencies.useLocation') | t }}
            </button>
          }
        </div>
      </div>

      @if (geoError()) {
        <p class="geo-error" role="alert">
          <span class="material-symbols-rounded icon-sm">location_off</span>
          {{ geoError() }}
        </p>
      }

      <section class="filters card" [attr.aria-label]="'agencies.filtersLabel' | t">
        <div class="search-box">
          <span class="material-symbols-rounded">search</span>
          <label class="sr-only" for="ag-search">{{ 'agencies.searchPlaceholder' | t }}</label>
          <input
            id="ag-search"
            [ngModel]="query()"
            (ngModelChange)="query.set($event)"
            name="query"
            [placeholder]="'agencies.searchPlaceholder' | t"
            autocomplete="off"
          />
        </div>
        <div class="field">
          <label class="sr-only" for="ag-country">{{ 'agencies.countryLabel' | t }}</label>
          <div class="input-wrap">
            <select id="ag-country" [ngModel]="country()" (ngModelChange)="country.set($event)" name="country">
              <option value="all">{{ 'agencies.allCountries' | t }}</option>
              @for (c of countries; track c.code) {
                <option [value]="c.code">{{ fmt.country(c.code) }}</option>
              }
            </select>
          </div>
        </div>
        <div class="field">
          <label class="sr-only" for="ag-service">{{ 'agencies.serviceLabel' | t }}</label>
          <div class="input-wrap">
            <select id="ag-service" [ngModel]="service()" (ngModelChange)="service.set($event)" name="service">
              <option value="all">{{ 'agencies.allServices' | t }}</option>
              <option value="cash_send">{{ 'agencies.service.cash_send' | t }}</option>
              <option value="cash_pickup">{{ 'agencies.service.cash_pickup' | t }}</option>
              <option value="bank_deposit">{{ 'agencies.service.bank_deposit' | t }}</option>
              <option value="wallet">{{ 'agencies.service.wallet' | t }}</option>
            </select>
          </div>
        </div>
        <div class="filter-chips">
          <button type="button" class="chip" [class.active]="openNow()" [attr.aria-pressed]="openNow()" (click)="openNow.set(!openNow())">
            <span class="material-symbols-rounded icon-sm">schedule</span>{{ 'agencies.openNow' | t }}
          </button>
          <button type="button" class="chip" [class.active]="cashAvailable()" [attr.aria-pressed]="cashAvailable()" (click)="cashAvailable.set(!cashAvailable())">
            <span class="material-symbols-rounded icon-sm">payments</span>{{ 'agencies.withCash' | t }}
          </button>
        </div>
      </section>

      <div class="locator-layout">
        <section class="list-col" [attr.aria-label]="'agencies.resultsLabel' | t">
          <div class="row-between results-head">
            <strong>{{ 'agencies.results' | t: { count: filtered().length } }}</strong>
            @if (center()) {
              <span class="small muted inline-ic"><span class="material-symbols-rounded icon-sm">near_me</span>{{ 'agencies.nearestFirst' | t }}</span>
            }
          </div>

          @for (a of filtered(); track a.id) {
            <article class="agency-item" [class.selected]="selected()?.id === a.id">
              <button type="button" class="agency-main" (click)="focusAgency(a)" [attr.aria-pressed]="selected()?.id === a.id">
                <div class="row-between agency-top">
                  <strong>{{ a.name }}</strong>
                  <span class="badge" [class]="'badge ' + (agencySvc.isOpen(a) ? 'badge-green' : 'badge-gray')">
                    {{ (agencySvc.isOpen(a) ? 'agencies.open' : 'agencies.closed') | t }}
                  </span>
                </div>
                <span class="small muted addr"><span class="material-symbols-rounded icon-sm">location_on</span>{{ a.address }}</span>
                <div class="agency-meta small">
                  <span class="material-symbols-rounded icon-sm">schedule</span>{{ todayHours(a) }}
                  @if (distanceTo(a); as d) {
                    <span class="dot-sep">•</span>
                    <span class="material-symbols-rounded icon-sm">near_me</span>{{ fmt.number(d, 1) }} km
                  }
                </div>
                <div class="row wrap agency-tags">
                  @for (s of a.services; track s) {
                    <span class="badge badge-soft">{{ 'agencies.service.' + s | t }}</span>
                  }
                  @if (a.cashAvailable) {
                    <span class="badge badge-yellow">{{ 'agencies.cashAvailable' | t }}</span>
                  }
                </div>
              </button>
              <div class="agency-foot">
                <a class="btn btn-soft btn-sm" [href]="directionsUrl(a)" target="_blank" rel="noopener">
                  <span class="material-symbols-rounded icon-sm">directions</span>{{ 'agencies.directions' | t }}
                </a>
                <button type="button" class="btn btn-outline btn-sm" (click)="focusAgency(a)">
                  <span class="material-symbols-rounded icon-sm">map</span>{{ 'agencies.viewOnMap' | t }}
                </button>
              </div>
            </article>
          } @empty {
            <div class="empty card">
              <span class="material-symbols-rounded">storefront</span>
              <h2 class="title-xl">{{ 'agencies.emptyTitle' | t }}</h2>
              <p class="muted small">{{ 'agencies.emptyText' | t }}</p>
              <button type="button" class="btn btn-soft btn-sm" (click)="resetFilters()">{{ 'agencies.clearFilters' | t }}</button>
            </div>
          }
        </section>

        <aside class="map-col">
          <div class="map-card">
            <div #mapEl id="agency-map" class="map-canvas" role="application" [attr.aria-label]="'agencies.mapLabel' | t"></div>
            <div class="map-legend small">
              <span><i class="lg open"></i>{{ 'agencies.legendOpen' | t }}</span>
              <span><i class="lg"></i>{{ 'agencies.legendClosed' | t }}</span>
              <span><i class="lg me"></i>{{ 'agencies.legendYou' | t }}</span>
            </div>
          </div>

          @if (selected(); as a) {
            <section class="card detail-card">
              <div class="row-between">
                <span class="eyebrow">{{ 'agencies.selectedAgency' | t }}</span>
                <span class="badge" [class]="'badge ' + (agencySvc.isOpen(a) ? 'badge-green' : 'badge-gray')">
                  {{ (agencySvc.isOpen(a) ? 'agencies.open' : 'agencies.closed') | t }}
                </span>
              </div>
              <h2>{{ a.name }}</h2>
              <p class="small muted">{{ a.address }}</p>
              <div class="detail-grid">
                <div class="fact">
                  <span class="eyebrow">{{ 'agencies.todayHours' | t }}</span>
                  <strong class="small">{{ todayHours(a) }}</strong>
                </div>
                <div class="fact">
                  <span class="eyebrow">{{ 'agencies.phone' | t }}</span>
                  <a class="small link" [href]="'tel:' + a.phone">{{ a.phone }}</a>
                </div>
                <div class="fact">
                  <span class="eyebrow">{{ 'agencies.weekHours' | t }}</span>
                  <strong class="small">{{ agencySvc.mainHours(a) }}</strong>
                </div>
                <div class="fact">
                  <span class="eyebrow">{{ 'agencies.cashLabel' | t }}</span>
                  <strong class="small">{{ (a.cashAvailable ? 'agencies.cashAvailable' : 'agencies.noCash') | t }}</strong>
                </div>
              </div>
              <div class="row wrap detail-actions">
                <a class="btn btn-yellow" [href]="directionsUrl(a)" target="_blank" rel="noopener">
                  <span class="material-symbols-rounded">near_me</span>{{ 'agencies.howToGet' | t }}
                </a>
                <a class="btn btn-soft" [href]="'tel:' + a.phone">
                  <span class="material-symbols-rounded">call</span>{{ 'agencies.call' | t }}
                </a>
              </div>
            </section>
          }
        </aside>
      </div>

      <footer class="pub-footer">
        <span>Western Union © 2026 · WU-Digital Core</span>
        <span class="row" style="gap: 16px; flex-wrap: wrap">
          <a routerLink="/rastreo" class="link">{{ 'landing.track' | t }}</a>
          <a routerLink="/" class="link">{{ 'common.backHome' | t }}</a>
        </span>
      </footer>
    </main>
  `,
  styles: `
    :host {
      display: block;
      min-height: 100vh;
    }
    .pub-header {
      max-width: 1280px;
      margin: 0 auto;
      padding: 18px 24px 0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .locator-head {
      align-items: flex-end;
    }
    .geo-error {
      display: flex;
      align-items: center;
      gap: 8px;
      background: var(--wu-amber-soft);
      color: var(--wu-amber);
      border-radius: 14px;
      padding: 10px 14px;
      font-size: 0.84rem;
      font-weight: 600;
      margin-bottom: 14px;
    }
    .filters {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
      padding: 14px;
      border-radius: 22px;
      margin-bottom: 18px;
      box-shadow: var(--wu-shadow-soft);
    }
    .search-box {
      flex: 1;
      min-width: 220px;
      display: flex;
      align-items: center;
      gap: 8px;
      background: var(--wu-lavender);
      border-radius: 14px;
      padding: 0 14px;
      min-height: 52px;
      color: var(--wu-muted);
    }
    .search-box input {
      border: none;
      background: transparent;
      outline: none;
      width: 100%;
      padding: 12px 0;
      font-weight: 600;
      color: var(--wu-ink);
    }
    .filters .input-wrap {
      min-width: 170px;
    }
    .filter-chips {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .filter-chips .chip {
      padding: 10px 14px;
    }
    .locator-layout {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      gap: 20px;
      align-items: start;
    }
    .results-head {
      margin-bottom: 10px;
    }
    .inline-ic {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }
    .agency-item {
      background: #fff;
      border: 2px solid transparent;
      border-radius: 20px;
      padding: 14px 16px 12px;
      box-shadow: 0 4px 14px rgba(20, 18, 32, 0.04);
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-bottom: 12px;
    }
    .agency-item.selected {
      border-color: #111;
      box-shadow: 0 12px 28px rgba(20, 18, 32, 0.1);
    }
    .agency-main {
      display: flex;
      flex-direction: column;
      gap: 6px;
      border: none;
      background: transparent;
      padding: 0;
      text-align: left;
      width: 100%;
    }
    .agency-top strong {
      font-size: 0.98rem;
      font-weight: 800;
      letter-spacing: -0.01em;
    }
    .addr {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .agency-meta {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-wrap: wrap;
      color: var(--wu-ink);
      font-weight: 600;
    }
    .dot-sep {
      color: var(--wu-muted-2);
      margin: 0 4px;
    }
    .agency-tags .badge {
      font-size: 0.66rem;
      padding: 4px 9px;
    }
    .agency-foot {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      border-top: 1px solid var(--wu-border);
      padding-top: 10px;
    }
    .map-col {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .map-card {
      background: #fff;
      border-radius: var(--wu-radius-xl);
      padding: 10px;
      box-shadow: var(--wu-shadow);
    }
    .map-canvas {
      height: 420px;
      width: 100%;
      border-radius: 20px;
      overflow: hidden;
      position: relative;
      z-index: 0;
    }
    .map-legend {
      display: flex;
      gap: 14px;
      flex-wrap: wrap;
      padding: 10px 8px 4px;
      color: var(--wu-muted);
      font-weight: 600;
    }
    .map-legend span {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .lg {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background: var(--wu-muted-2);
      display: inline-block;
    }
    .lg.open {
      background: var(--wu-yellow);
      border: 1px solid #111;
    }
    .lg.me {
      background: #2f6fed;
    }
    .detail-card {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .detail-card h2 {
      font-size: 1.15rem;
      font-weight: 800;
      letter-spacing: -0.02em;
    }
    .detail-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
      margin: 6px 0;
    }
    .fact {
      background: var(--wu-lavender);
      border-radius: 14px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      word-break: break-word;
    }
    .detail-actions .btn {
      flex: 1;
      min-width: 150px;
    }
    .empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 8px;
      padding: 36px 20px;
      box-shadow: none;
      border: 1px solid var(--wu-border);
    }
    .empty > .material-symbols-rounded {
      font-size: 42px;
      color: var(--wu-muted-2);
    }
    .pub-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      margin-top: 30px;
      padding-top: 18px;
      border-top: 1px solid var(--wu-border);
      font-size: 0.8rem;
      color: var(--wu-muted);
    }
    @media (max-width: 900px) {
      .locator-layout {
        grid-template-columns: 1fr;
      }
      .map-col {
        order: -1;
      }
      .map-canvas {
        height: 320px;
      }
    }
    @media (max-width: 640px) {
      .pub-header {
        padding: 16px 16px 0;
      }
      .hide-sm {
        display: none;
      }
      .locator-head {
        align-items: flex-start;
      }
      .geo-actions {
        width: 100%;
      }
      .geo-actions .btn,
      .geo-actions .chip {
        width: 100%;
        justify-content: center;
      }
      .filters .field,
      .filters .input-wrap {
        width: 100%;
        min-width: 0;
      }
      .map-canvas {
        height: 280px;
      }
    }
  `,
})
export class AgenciesPage implements OnDestroy {
  private readonly agencySvc = inject(AgencyService);
  private readonly transfer = inject(TransferService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);
  readonly fmt = inject(FormatService);

  @ViewChild('mapEl') private mapEl?: ElementRef<HTMLDivElement>;

  readonly countries = Array.from(new Set(this.transfer.agencies().map((a) => a.countryCode))).map((code) => ({
    code,
  }));

  readonly query = signal('');
  readonly country = signal('all');
  readonly service = signal<'all' | ServiceKey>('all');
  readonly openNow = signal(false);
  readonly cashAvailable = signal(false);
  readonly center = signal<{ lat: number; lng: number } | null>(null);
  readonly locating = signal(false);
  readonly geoError = signal('');
  readonly selectedId = signal<string | null>(null);

  readonly filtered = computed<Agency[]>(() => {
    const filters: AgencyFilters = {
      query: this.query(),
      openNow: this.openNow(),
      cashAvailable: this.cashAvailable(),
      service: this.service(),
      country: this.country(),
    };
    return this.agencySvc.filter(this.transfer.agencies(), filters, this.center());
  });

  readonly selected = computed<Agency | null>(() => {
    const list = this.filtered();
    return list.find((a) => a.id === this.selectedId()) ?? list[0] ?? null;
  });

  private map: L.Map | null = null;
  private markersLayer: L.LayerGroup | null = null;
  private userMarker: L.CircleMarker | null = null;
  private lastListKey = '';
  private didInitialFit = false;

  constructor() {
    afterNextRender(() => this.initMap());

    effect(() => {
      // Dependencias: resultados, agencia seleccionada y estado de apertura.
      this.filtered();
      this.agencySvc.now();
      const id = this.selectedId();
      void id;
      if (this.map) this.syncMarkers();
    });

    effect(() => {
      const c = this.center();
      if (!this.map) return;
      this.syncUserMarker(c);
      if (c) {
        this.map.setView([c.lat, c.lng], 12);
        this.didInitialFit = true;
      }
    });
  }

  ngOnDestroy(): void {
    this.map?.remove();
    this.map = null;
  }

  private initMap(): void {
    const el = this.mapEl?.nativeElement;
    if (!el || this.map) return;
    this.map = L.map(el, { zoomControl: true, scrollWheelZoom: false, attributionControl: true }).setView(
      [40.4168, -3.7038],
      11,
    );
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    }).addTo(this.map);
    this.markersLayer = L.layerGroup().addTo(this.map);
    this.syncMarkers();
  }

  private syncMarkers(): void {
    if (!this.map || !this.markersLayer) return;
    this.markersLayer.clearLayers();
    const list = this.filtered();
    const activeId = this.selected()?.id;
    for (const a of list) {
      const open = this.agencySvc.isOpen(a);
      const selected = a.id === activeId;
      const icon = L.divIcon({
        className: 'wu-marker-wrap',
        html: `<div class="wu-marker ${open ? 'open' : ''} ${selected ? 'selected' : ''}"><span class="material-symbols-rounded">storefront</span></div>`,
        iconSize: [34, 34],
        iconAnchor: [9, 30],
        popupAnchor: [8, -28],
      });
      const marker = L.marker([a.lat, a.lng], { icon, title: a.name, alt: a.name });
      marker.on('click', () => this.selectedId.set(a.id));
      marker.addTo(this.markersLayer);
    }

    const key = list.map((a) => a.id).join(',');
    if (key !== this.lastListKey || (!this.didInitialFit && list.length > 0)) {
      this.lastListKey = key;
      if (list.length > 0 && !this.center()) {
        const bounds = L.latLngBounds(list.map((a) => [a.lat, a.lng] as [number, number]));
        if (bounds.isValid()) {
          this.map.fitBounds(bounds.pad(0.25), { maxZoom: 12, animate: false });
          this.didInitialFit = true;
        }
      }
    }
  }

  private syncUserMarker(c: { lat: number; lng: number } | null): void {
    if (!this.map) return;
    if (this.userMarker) {
      this.userMarker.remove();
      this.userMarker = null;
    }
    if (!c) return;
    this.userMarker = L.circleMarker([c.lat, c.lng], {
      radius: 8,
      color: '#ffffff',
      weight: 3,
      fillColor: '#2f6fed',
      fillOpacity: 1,
    })
      .bindTooltip(this.i18n.t('agencies.yourLocation'))
      .addTo(this.map);
  }

  locate(): void {
    this.geoError.set('');
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      this.geoError.set(this.i18n.t('agencies.geoUnsupported'));
      return;
    }
    this.locating.set(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.locating.set(false);
        this.center.set({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        this.selectedId.set(null);
        this.didInitialFit = true;
        this.toast.success(this.i18n.t('agencies.geoSuccess'));
      },
      () => {
        this.locating.set(false);
        this.geoError.set(this.i18n.t('agencies.geoDenied'));
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  }

  clearLocation(): void {
    this.center.set(null);
    this.selectedId.set(null);
    this.didInitialFit = false;
  }

  focusAgency(a: Agency): void {
    this.selectedId.set(a.id);
    if (this.map) {
      this.didInitialFit = true;
      this.map.setView([a.lat, a.lng], Math.max(this.map.getZoom(), 13), { animate: true });
    }
  }

  resetFilters(): void {
    this.query.set('');
    this.country.set('all');
    this.service.set('all');
    this.openNow.set(false);
    this.cashAvailable.set(false);
    this.geoError.set('');
  }

  distanceTo(a: Agency): number | null {
    const c = this.center();
    if (!c) return null;
    return this.agencySvc.distanceKm(c.lat, c.lng, a.lat, a.lng);
  }

  todayHours(a: Agency): string {
    const day = this.agencySvc.now().getDay();
    const range = day === 0 ? a.schedule.sun : day === 6 ? a.schedule.sat : a.schedule.monFri;
    if (!range) return this.i18n.t('agencies.closedToday');
    return `${range[0]} – ${range[1]}`;
  }

  directionsUrl(a: Agency): string {
    return `https://www.google.com/maps/dir/?api=1&destination=${a.lat},${a.lng}`;
  }
}
