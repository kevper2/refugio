import type { Order, PrintJob, StoreSettings } from '../types.ts';

export function formatARS(amount: number): string {
  return `$${Math.round(amount).toLocaleString('es-AR')}`;
}

export function formatTimeAR(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('es-AR', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function formatDateTimeAR(iso: string): string {
  try {
    return new Date(iso).toLocaleString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function buildWhatsAppOrderUrl(order: Order, settings: StoreSettings): string {
  const cleanPhone = settings.whatsappPhone.replace(/\D/g, '');
  const lines: string[] = [
    `*PEDIDO ${order.code} - EL REFUGIO*`,
    `Cliente: ${order.customer.name}`,
    order.customer.phone ? `Tel: ${order.customer.phone}` : '',
    order.deliveryMode === 'envio'
      ? `Modalidad: Envío a ${order.customer.address ?? ''}`
      : 'Modalidad: Retiro en el local',
    '',
    '*Detalle:*',
    ...order.items.map((item) => {
      const bread = item.breadName
        ? ` (${item.breadName}${item.breadVariant ? ` · ${item.breadVariant}` : ''})`
        : '';
      const extras =
        item.toppings.length > 0
          ? ` + ${item.toppings.map((t) => t.name).join(', ')}`
          : '';
      const note = item.notes ? ` [Nota: ${item.notes}]` : '';
      return `• ${item.quantity}x ${item.name}${bread}${extras}${note} — ${formatARS(item.lineTotal)}`;
    }),
    '',
    order.deliveryFee > 0 ? `Envío: ${formatARS(order.deliveryFee)}` : '',
    `*TOTAL: ${formatARS(order.total)}*`,
    `Pago: Transferencia bancaria (Alias: ${settings.bankAlias})`,
    order.customer.transferReference
      ? `Ref. transferencia: ${order.customer.transferReference}`
      : '',
    order.notes ? `Observaciones: ${order.notes}` : '',
  ].filter(Boolean);

  const text = encodeURIComponent(lines.join('\n'));
  return `https://wa.me/${cleanPhone}?text=${text}`;
}

/**
 * Generates raw ESC/POS bytes for 80mm thermal printers (USB/Serial Comandera).
 */
export function buildEscPosReceipt(ticket: PrintJob['ticketPayload']): Uint8Array {
  const lines: string[] = [];
  const sep = '------------------------------------------';
  lines.push('EL REFUGIO');
  lines.push('de sandwich y focaccias');
  lines.push(sep);
  lines.push(`COMANDA: ${ticket.code}`);
  lines.push(`CANAL:   ${ticket.channelLabel}`);
  lines.push(`ENTREGA: ${ticket.deliveryLabel}`);
  lines.push(`FECHA:   ${formatDateTimeAR(ticket.createdAt)}`);
  lines.push(`CLIENTE: ${ticket.customerName}`);
  if (ticket.customerPhone) lines.push(`TEL:     ${ticket.customerPhone}`);
  if (ticket.address) lines.push(`DIR:     ${ticket.address}`);
  lines.push(sep);
  for (const item of ticket.items) {
    lines.push(`${item.quantity}x ${item.name}   ${formatARS(item.lineTotal)}`);
    if (item.breadName) {
      lines.push(
        `   PAN: ${item.breadName}${item.breadVariant ? ` (${item.breadVariant})` : ''}`
      );
    }
    if (item.toppings.length > 0) {
      for (const t of item.toppings) {
        lines.push(`   + ${t.name}`);
      }
    }
    if (item.notes) {
      lines.push(`   NOTA: ${item.notes}`);
    }
  }
  lines.push(sep);
  if (ticket.deliveryFee > 0) {
    lines.push(`ENVIO:   ${formatARS(ticket.deliveryFee)}`);
  }
  lines.push(`TOTAL:   ${formatARS(ticket.total)}`);
  lines.push('PAGO:    TRANSFERENCIA CONFIRMADA');
  if (ticket.transferReference) {
    lines.push(`REF:     ${ticket.transferReference}`);
  }
  if (ticket.notes) {
    lines.push(`OBS:     ${ticket.notes}`);
  }
  lines.push(sep);
  lines.push('Gracias por elegir El Refugio!');
  lines.push('\n\n\n\n');

  const encoder = new TextEncoder();
  const textBytes = encoder.encode(lines.join('\n'));
  // ESC @ (init), GS V 0 (full cut)
  const init = new Uint8Array([0x1b, 0x40]);
  const cut = new Uint8Array([0x1d, 0x56, 0x00]);
  const out = new Uint8Array(init.length + textBytes.length + cut.length);
  out.set(init, 0);
  out.set(textBytes, init.length);
  out.set(cut, init.length + textBytes.length);
  return out;
}

export function playKitchenBell() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(880, now);
    osc1.frequency.exponentialRampToValueAtTime(1318.5, now + 0.08);
    gain1.gain.setValueAtTime(0.18, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.46);
  } catch {
    // ignore audio autoplay restrictions
  }
}
