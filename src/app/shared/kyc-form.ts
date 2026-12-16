import { Component, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '../core/i18n/t.pipe';
import { I18nService } from '../core/i18n/i18n.service';
import { AuthService } from '../core/services/auth.service';
import { ToastService } from '../core/services/toast.service';
import { KycDocs } from '../core/models';

type DocKey = 'idFront' | 'idBack' | 'selfie';

@Component({
  selector: 'app-kyc-form',
  imports: [FormsModule, TranslatePipe],
  template: `
    <form class="kyc-form" (ngSubmit)="submit()" novalidate>
      <div class="grid-2">
        <div class="field">
          <label class="field-label" for="kyc-doc-type">{{ 'kyc.docType' | t }}</label>
          <div class="input-wrap">
            <select id="kyc-doc-type" [(ngModel)]="docType" name="docType">
              @for (t of docTypes; track t.value) {
                <option [value]="t.value">{{ t.labelKey | t }}</option>
              }
            </select>
          </div>
        </div>
        <div class="field">
          <label class="field-label" for="kyc-doc-number">{{ 'kyc.docNumber' | t }}</label>
          <div class="input-wrap">
            <input
              id="kyc-doc-number"
              name="docNumber"
              [(ngModel)]="docNumber"
              [placeholder]="'kyc.docNumberPlaceholder' | t"
              autocomplete="off"
            />
          </div>
        </div>
      </div>

      <div class="docs-grid">
        @for (slot of slots; track slot.key) {
          <div class="doc-slot" [class.filled]="!!docs()[slot.key]">
            @if (docs()[slot.key]; as src) {
              <img [src]="src" [alt]="slot.labelKey | t" />
              <div class="doc-meta">
                <span class="badge badge-green">
                  <span class="material-symbols-rounded" style="font-size:14px">check_circle</span>
                  {{ 'kyc.uploaded' | t }}
                </span>
                <label class="btn-link upload-link">
                  <input
                    class="sr-only"
                    type="file"
                    accept="image/*"
                    (change)="onFile(slot.key, $event)"
                  />
                  {{ 'kyc.change' | t }}
                </label>
              </div>
            } @else {
              <span class="material-symbols-rounded doc-icon">{{ slot.icon }}</span>
              <strong>{{ slot.labelKey | t }}</strong>
              <span class="doc-hint">{{ slot.hintKey | t }}</span>
              <label class="btn btn-soft btn-sm upload-link">
                <input class="sr-only" type="file" accept="image/*" (change)="onFile(slot.key, $event)" />
                <span class="material-symbols-rounded icon-sm">upload</span>
                {{ 'kyc.upload' | t }}
              </label>
            }
          </div>
        }
      </div>

      <div class="row-between wrap demo-row">
        <button type="button" class="btn-link" (click)="useDemoDocs()">
          {{ 'kyc.useDemo' | t }}
        </button>
        <span class="small muted">{{ 'kyc.privacy' | t }}</span>
      </div>

      @if (error()) {
        <p class="error-box" role="alert">
          <span class="material-symbols-rounded icon-sm">error</span>
          {{ error() }}
        </p>
      }

      <button type="submit" class="btn btn-yellow btn-block btn-lg">
        <span class="material-symbols-rounded">verified_user</span>
        {{ 'kyc.submit' | t }}
      </button>
    </form>
  `,
  styles: `
    .kyc-form {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .docs-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 12px;
    }
    .doc-slot {
      border: 1.5px dashed var(--wu-lavender-3);
      background: var(--wu-lavender);
      border-radius: 18px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      text-align: center;
      min-height: 196px;
    }
    .doc-slot.filled {
      border-style: solid;
      border-color: var(--wu-border);
      background: #fff;
      padding: 8px;
      justify-content: flex-start;
    }
    .doc-slot img {
      width: 100%;
      aspect-ratio: 4 / 3;
      object-fit: cover;
      border-radius: 12px;
    }
    .doc-icon {
      font-size: 30px;
      color: var(--wu-muted);
    }
    .doc-slot strong {
      font-size: 0.82rem;
    }
    .doc-hint {
      font-size: 0.7rem;
      color: var(--wu-muted);
      line-height: 1.3;
    }
    .upload-link {
      cursor: pointer;
      position: relative;
      margin-top: 4px;
    }
    .doc-meta {
      width: 100%;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
      padding: 6px 4px 2px;
      flex-wrap: wrap;
    }
    .demo-row {
      margin-top: -2px;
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
    @media (max-width: 640px) {
      .docs-grid {
        grid-template-columns: 1fr;
      }
      .doc-slot {
        min-height: 150px;
      }
    }
  `,
})
export class KycForm {
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly i18n = inject(I18nService);

  readonly done = output<void>();

  readonly docTypes = [
    { value: 'DNI / Documento Nacional', labelKey: 'kyc.types.nationalId' },
    { value: 'Pasaporte', labelKey: 'kyc.types.passport' },
    { value: 'Cédula de ciudadanía', labelKey: 'kyc.types.cedula' },
    { value: 'Licencia de conducir', labelKey: 'kyc.types.driverLicense' },
  ];

  readonly slots: Array<{ key: DocKey; labelKey: string; hintKey: string; icon: string }> = [
    { key: 'idFront', labelKey: 'kyc.front', hintKey: 'kyc.frontHint', icon: 'badge' },
    { key: 'idBack', labelKey: 'kyc.back', hintKey: 'kyc.backHint', icon: 'credit_card' },
    { key: 'selfie', labelKey: 'kyc.selfie', hintKey: 'kyc.selfieHint', icon: 'face' },
  ];

  docType = 'DNI / Documento Nacional';
  docNumber = '';
  readonly docs = signal<KycDocs>({});
  readonly error = signal('');

  onFile(key: DocKey, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.toast.error(this.i18n.t('kyc.errorImage'));
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      this.toast.error(this.i18n.t('kyc.errorSize'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      this.docs.update((d) => ({ ...d, [key]: String(reader.result) }));
      this.error.set('');
    };
    reader.readAsDataURL(file);
    input.value = '';
  }

  useDemoDocs(): void {
    const user = this.auth.currentUser();
    const name = user?.name ?? 'Usuario Demo';
    if (!this.docNumber.trim()) {
      this.docNumber = '001-290483-0002A';
    }
    this.docs.set({
      idFront: this.mockDoc('front', name, this.docNumber),
      idBack: this.mockDoc('back', name, this.docNumber),
      selfie: this.mockDoc('selfie', name, this.i18n.t('kyc.demoSelfieLabel')),
    });
    this.error.set('');
  }

  private mockDoc(kind: 'front' | 'back' | 'selfie', name: string, docNumber: string): string {
    const bg = kind === 'selfie' ? '#2b2d36' : '#f4f0fb';
    const accent = kind === 'selfie' ? '#ffd800' : '#111111';
    const title =
      kind === 'front'
        ? this.i18n.t('kyc.docFrontTitle')
        : kind === 'back'
          ? this.i18n.t('kyc.docBackTitle')
          : this.i18n.t('kyc.docSelfieTitle');
    const body =
      kind === 'selfie'
        ? '<circle cx="200" cy="135" r="46" fill="#ffd800"/><path d="M120 270 Q200 195 280 270 Z" fill="#ffd800"/>'
        : '<rect x="70" y="150" width="260" height="16" rx="8" fill="#d9d2ea"/><rect x="70" y="180" width="190" height="14" rx="7" fill="#e3ddf0"/>';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="280" viewBox="0 0 400 280">
      <rect width="400" height="280" rx="20" fill="${bg}"/>
      <text x="24" y="36" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="${accent}">${title}</text>
      <text x="24" y="78" font-family="Arial, sans-serif" font-size="20" font-weight="700" fill="${kind === 'selfie' ? '#ffffff' : '#111111'}">${this.escape(name)}</text>
      <text x="24" y="102" font-family="Arial, sans-serif" font-size="14" fill="${kind === 'selfie' ? '#d6d6dc' : '#5b5668'}">${this.escape(docNumber)}</text>
      ${body}
      <text x="24" y="258" font-family="Arial, sans-serif" font-size="11" fill="${kind === 'selfie' ? '#a8a8b3' : '#7a7488'}">WU-Digital Core · Demo</text>
    </svg>`;
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  }

  private escape(s: string): string {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  submit(): void {
    this.error.set('');
    if (!this.docNumber.trim()) {
      this.error.set(this.i18n.t('kyc.errorDocNumber'));
      return;
    }
    const d = this.docs();
    if (!d.idFront || !d.idBack || !d.selfie) {
      this.error.set(this.i18n.t('kyc.errorDocs'));
      return;
    }
    const res = this.auth.submitKyc(this.docType, this.docNumber.trim(), d);
    if (!res.ok) {
      this.error.set(this.i18n.t('kyc.errorGeneric'));
      return;
    }
    this.toast.success(this.i18n.t('kyc.success'));
    this.done.emit();
  }
}
