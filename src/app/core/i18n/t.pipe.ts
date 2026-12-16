import { Pipe, PipeTransform, inject } from '@angular/core';
import { I18nService } from './i18n.service';

@Pipe({ name: 't', pure: false })
export class TranslatePipe implements PipeTransform {
  private readonly i18n = inject(I18nService);

  transform(key: string, params?: Record<string, string | number>): string {
    // Leer la señal garantiza actualización reactiva al cambiar el idioma.
    this.i18n.lang();
    return this.i18n.t(key, params);
  }
}
