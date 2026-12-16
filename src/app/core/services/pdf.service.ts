import { Injectable, inject } from '@angular/core';
import { CashSession, OrderStatus, Transaction } from '../models';
import { FormatService } from '../format.service';
import { I18nService } from '../i18n/i18n.service';

@Injectable({ providedIn: 'root' })
export class PdfService {
  private readonly fmt = inject(FormatService);
  private readonly i18n = inject(I18nService);

  async downloadReceipt(tx: Transaction): Promise<void> {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const t = (k: string) => this.i18n.t(k);
    const yellow: [number, number, number] = [255, 216, 0];
    const black: [number, number, number] = [17, 17, 19];
    const gray: [number, number, number] = [100, 96, 112];

    // Cabecera
    doc.setFillColor(...yellow);
    doc.rect(0, 0, 210, 38, 'F');
    doc.setTextColor(...black);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.text('Western Union', 16, 18);
    doc.setFontSize(10);
    doc.text('WU-Digital Core', 16, 25);
    doc.setFontSize(16);
    doc.text(t('pdf.title'), 194, 16, { align: 'right' });
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`${t('pdf.issued')}: ${this.fmt.dateTime(tx.createdAt)}`, 194, 23, { align: 'right' });

    // MTCN
    doc.setFillColor(...black);
    doc.roundedRect(16, 46, 178, 28, 4, 4, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(9);
    doc.text(t('pdf.mtcn'), 24, 55);
    doc.setFontSize(24);
    doc.setFont('helvetica', 'bold');
    doc.text(this.fmt.formatMtcn(tx.mtcn), 24, 67);
    doc.setFontSize(11);
    doc.setTextColor(255, 216, 0);
    doc.text(this.statusLabel(tx.status), 186, 64, { align: 'right' });

    // Partes
    let y = 86;
    doc.setTextColor(...black);
    doc.setFontSize(11);
    doc.text(t('pdf.sender'), 16, y);
    doc.text(t('pdf.beneficiary'), 110, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    y += 6;
    doc.text(tx.senderName, 16, y);
    doc.text(tx.beneficiaryName, 110, y);
    y += 5;
    doc.setTextColor(...gray);
    doc.text(`${this.fmt.country(tx.senderCountry)} (${tx.senderCurrency})`, 16, y);
    doc.text(`${this.fmt.country(tx.beneficiaryCountry)} (${tx.beneficiaryCurrency})`, 110, y);
    if (tx.beneficiaryCity) {
      y += 5;
      doc.text(tx.beneficiaryCity, 110, y);
    }
    if (tx.senderDocument) {
      y += 5;
      doc.text(`${tx.senderDocument}`, 16, y);
    }

    // Detalle de montos
    y += 14;
    doc.setDrawColor(230, 226, 240);
    doc.line(16, y, 194, y);
    y += 8;
    doc.setTextColor(...black);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(t('pdf.breakdown'), 16, y);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    y += 8;
    const row = (label: string, value: string, bold = false) => {
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      doc.text(label, 16, y);
      doc.text(value, 194, y, { align: 'right' });
      y += 7;
    };
    row(t('pdf.amountSent'), this.fmt.money(tx.amountOrigin, tx.senderCurrency, true));
    row(t('pdf.fee'), tx.fee === 0 ? `${this.fmt.money(0, tx.senderCurrency, true)} (${t('transfer.promoFree')})` : this.fmt.money(tx.fee, tx.senderCurrency, true));
    row(t('pdf.rate'), this.fmt.rateLabel(tx.fxRate, tx.senderCurrency, tx.beneficiaryCurrency));
    row(t('pdf.totalPaid'), this.fmt.money(tx.totalPaid, tx.senderCurrency, true), true);
    y += 2;
    doc.setFillColor(...yellow);
    doc.roundedRect(16, y - 2, 178, 20, 3, 3, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(t('pdf.amountReceive'), 22, y + 6);
    doc.setFontSize(15);
    doc.text(this.fmt.money(tx.amountDest, tx.beneficiaryCurrency, true), 188, y + 8, { align: 'right' });
    y += 30;

    // Entrega y estado
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...black);
    row(t('pdf.deliveryMethod'), t(`delivery.${tx.deliveryMethod}`));
    row(t('pdf.status'), this.statusLabel(tx.status));
    if (tx.payout) {
      row(t('pdf.paidAt'), this.fmt.dateTime(tx.payout.paidAt));
      row(t('pdf.paidDocument'), `${tx.payout.documentType} ${tx.payout.documentNumber}`);
    }
    if (tx.refunded) {
      row(t('pdf.refunded'), t('common.yes'));
    }

    // Pie
    doc.setDrawColor(230, 226, 240);
    doc.line(16, 268, 194, 268);
    doc.setTextColor(...gray);
    doc.setFontSize(8);
    doc.text(t('pdf.legal'), 16, 275);
    doc.text(`${t('pdf.generated')}: ${this.fmt.utcDateTime(new Date())}`, 16, 280);

    doc.save(`comprobante-WU-${tx.mtcn}.pdf`);
  }

  async downloadShiftReport(
    session: CashSession,
    theoretical: number,
    counted: number,
    units: number,
  ): Promise<void> {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const t = (k: string) => this.i18n.t(k);
    const black: [number, number, number] = [17, 17, 19];
    doc.setFillColor(255, 216, 0);
    doc.rect(0, 0, 210, 30, 'F');
    doc.setTextColor(...black);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text(t('close.pdfTitle'), 16, 16);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.text(`${session.cashierName} · ${session.terminal} · ${session.shift} · ${this.fmt.dateTime(session.openedAt)}`, 16, 24);

    let y = 44;
    doc.setFontSize(10);
    doc.text(`${t('close.initialCash')}: ${this.fmt.money(session.initialCash, 'USD', true)}`, 16, y);
    y += 7;
    doc.text(`${t('close.inflow')}: ${this.fmt.money(session.inflow, 'USD', true)} (${session.inflowCount} ${t('close.ops')})`, 16, y);
    y += 7;
    doc.text(`${t('close.outflow')}: ${this.fmt.money(session.outflow, 'USD', true)} (${session.outflowCount} ${t('close.ops')})`, 16, y);
    y += 7;
    doc.setFont('helvetica', 'bold');
    doc.text(`${t('close.theoretical')}: ${this.fmt.money(theoretical, 'USD', true)}`, 16, y);
    y += 7;
    doc.text(`${t('close.countedTotal')}: ${this.fmt.money(counted, 'USD', true)} (${units} ${t('close.units')})`, 16, y);
    y += 7;
    doc.text(`${t('close.difference')}: ${this.fmt.money(counted - theoretical, 'USD', true)}`, 16, y);

    y += 14;
    doc.text(t('close.denomination'), 16, y);
    doc.text(t('close.countedQty'), 110, y);
    doc.text(t('close.subtotal'), 194, y, { align: 'right' });
    y += 3;
    doc.line(16, y, 194, y);
    y += 7;
    doc.setFont('helvetica', 'normal');
    for (const [value, count] of Object.entries(session.counted)) {
      doc.text(`$${value}`, 16, y);
      doc.text(String(count), 110, y);
      doc.text(this.fmt.money(Number(value) * Number(count), 'USD'), 194, y, { align: 'right' });
      y += 6;
    }
    doc.setFontSize(8);
    doc.setTextColor(100, 96, 112);
    doc.text(`${t('pdf.generated')}: ${this.fmt.utcDateTime(new Date())}`, 16, 285);
    doc.save(`acta-arqueo-${session.id}.pdf`);
  }

  statusLabel(status: OrderStatus): string {
    return this.i18n.t(`status.${status}`);
  }
}
