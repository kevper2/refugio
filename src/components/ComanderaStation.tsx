import React, { useEffect, useRef, useState } from 'react';
import { Check, Printer, Usb, Volume2, VolumeX } from 'lucide-react';
import type { PrintJob } from '../types.ts';
import {
  buildEscPosReceipt,
  formatARS,
  formatDateTimeAR,
  playKitchenBell,
} from '../utils/format.ts';

interface ComanderaStationProps {
  printJobs: PrintJob[];
  autoPrintEnabled: boolean;
  soundEnabled: boolean;
  onToggleAutoPrint: () => void;
  onToggleSound: () => void;
  onAckPrintJob: (jobId: string) => Promise<void>;
  latestAutoPrintJob: PrintJob | null;
  onClearLatestAutoPrint: () => void;
}

export function ComanderaStation({
  printJobs,
  autoPrintEnabled,
  soundEnabled,
  onToggleAutoPrint,
  onToggleSound,
  onAckPrintJob,
  latestAutoPrintJob,
  onClearLatestAutoPrint,
}: ComanderaStationProps) {
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [serialConnected, setSerialConnected] = useState(false);
  const [printerNotice, setPrinterNotice] = useState<string | null>(null);
  const serialPortRef = useRef<{
    writable: WritableStream<Uint8Array>;
  } | null>(null);

  const activeJob =
    printJobs.find((j) => j.id === selectedJobId) ??
    latestAutoPrintJob ??
    printJobs[0] ??
    null;

  const sendToThermalSerial = async (job: PrintJob): Promise<boolean> => {
    const port = serialPortRef.current;
    if (!port || !port.writable) return false;
    try {
      const writer = port.writable.getWriter();
      const bytes = buildEscPosReceipt(job.ticketPayload);
      await writer.write(bytes);
      writer.releaseLock();
      return true;
    } catch {
      return false;
    }
  };

  const triggerPrintJob = async (job: PrintJob) => {
    setSelectedJobId(job.id);
    if (soundEnabled) playKitchenBell();

    // 1. Try direct ESC/POS USB/Serial printer if connected
    const sentSerial = await sendToThermalSerial(job);
    if (sentSerial) {
      setPrinterNotice(`Ticket ${job.orderCode} enviado a comandera térmica USB/Serial.`);
    } else {
      // 2. Fall back to browser 80mm thermal print dialog
      setTimeout(() => {
        window.print();
      }, 120);
    }

    if (job.status === 'queued') {
      await onAckPrintJob(job.id);
    }
  };

  useEffect(() => {
    if (!latestAutoPrintJob) return;
    setSelectedJobId(latestAutoPrintJob.id);
    if (autoPrintEnabled) {
      void triggerPrintJob(latestAutoPrintJob).finally(() => {
        onClearLatestAutoPrint();
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestAutoPrintJob?.id]);

  const handleConnectUsbSerial = async () => {
    const nav = navigator as unknown as {
      serial?: {
        requestPort: () => Promise<{
          open: (opts: { baudRate: number }) => Promise<void>;
          writable: WritableStream<Uint8Array>;
        }>;
      };
    };
    if (!nav.serial) {
      setPrinterNotice(
        'Tu navegador no soporta Web Serial USB directo. Se usará el diálogo de impresión térmica 80mm del sistema.'
      );
      return;
    }
    try {
      const port = await nav.serial.requestPort();
      await port.open({ baudRate: 9600 });
      serialPortRef.current = port;
      setSerialConnected(true);
      setPrinterNotice('Comandera ESC/POS conectada por puerto Serial/USB.');
    } catch {
      setPrinterNotice('Conexión USB/Serial cancelada.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Control Strip */}
      <div className="rounded-xl border border-[#0D4D2C]/25 bg-[#FBF7EC] p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-lg font-extrabold text-[#0D4D2C]">
            Comandera Térmica Automática (80mm)
          </h3>
          <p className="text-xs text-[#575247]">
            Cada transferencia bancaria confirmada dispara automáticamente la emisión del ticket para cocina.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onToggleAutoPrint}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition-colors min-h-[40px] whitespace-nowrap ${
              autoPrintEnabled
                ? 'bg-[#0D4D2C] text-[#FBF7EC] border-[#0D4D2C]'
                : 'bg-[#F6F0DF] text-[#1C1B18] border-[#0D4D2C]/30'
            }`}
          >
            Auto-Impresión: {autoPrintEnabled ? 'ACTIVA' : 'PAUSADA'}
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            className="px-3 py-2 rounded-lg text-xs font-bold border border-[#0D4D2C]/30 bg-[#F6F0DF] text-[#1C1B18] flex items-center gap-1.5 min-h-[40px]"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{soundEnabled ? 'Timbre ON' : 'Silencio'}</span>
          </button>

          <button
            type="button"
            onClick={handleConnectUsbSerial}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold border flex items-center gap-1.5 min-h-[40px] whitespace-nowrap ${
              serialConnected
                ? 'bg-[#0D4D2C] text-[#FBF7EC] border-[#0D4D2C]'
                : 'bg-white text-[#1C1B18] border-[#0D4D2C]/30 hover:border-[#0D4D2C]'
            }`}
          >
            <Usb className="w-4 h-4" />
            <span>{serialConnected ? 'USB/ESC-POS Conectada' : 'Conectar USB ESC/POS'}</span>
          </button>
        </div>
      </div>

      {printerNotice && (
        <div className="rounded-lg border border-[#0D4D2C]/30 bg-[#FBF7EC] px-4 py-2.5 text-xs font-medium text-[#0D4D2C]">
          {printerNotice}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Queue table */}
        <div className="lg:col-span-7 rounded-xl border border-[#0D4D2C]/25 bg-[#FBF7EC] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#0D4D2C]/15 flex items-center justify-between">
            <h4 className="font-display font-bold text-sm uppercase text-[#0D4D2C]">
              Cola e Historial de Tickets ({printJobs.length})
            </h4>
          </div>

          {printJobs.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#575247]">
              Todavía no se emitieron tickets. Cuando confirmes el pago por transferencia de un pedido en el Tablero en Vivo, aparecerá aquí automáticamente.
            </div>
          ) : (
            <div className="divide-y divide-[#0D4D2C]/12 max-h-[540px] overflow-y-auto">
              {printJobs.map((job) => {
                const selected = activeJob?.id === job.id;
                return (
                  <div
                    key={job.id}
                    onClick={() => setSelectedJobId(job.id)}
                    className={`p-3.5 flex flex-wrap items-center justify-between gap-3 cursor-pointer transition-colors ${
                      selected ? 'bg-[#F6F0DF]' : 'hover:bg-[#F6F0DF]/50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2 text-sm font-bold">
                        <span className="font-mono-tabular text-[#BA1F16]">
                          {job.orderCode}
                        </span>
                        <span className="text-xs font-medium text-[#575247]">
                          · {job.ticketPayload.channelLabel}
                        </span>
                      </div>
                      <div className="text-xs text-[#575247] mt-0.5">
                        {job.ticketPayload.customerName} · {formatDateTimeAR(job.createdAt)} ·{' '}
                        {job.trigger === 'auto_payment_confirmed'
                          ? 'Auto por pago confirmado'
                          : 'Reimpresión manual'}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-semibold ${
                          job.status === 'printed' ? 'text-[#0D4D2C]' : 'text-[#BA1F16]'
                        }`}
                      >
                        {job.status === 'printed' ? 'Impreso' : 'En cola'}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void triggerPrintJob(job);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#0D4D2C] text-[#FBF7EC] text-xs font-bold flex items-center gap-1 hover:bg-[#09371f]"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Imprimir</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 80mm Thermal Receipt Preview + Print Target */}
        <div className="lg:col-span-5 flex flex-col items-center">
          {activeJob ? (
            <div className="w-full max-w-[340px] space-y-3">
              <div
                id="comandera-print-area"
                className="bg-white text-black border border-neutral-300 shadow-sm p-5 font-mono-tabular text-xs leading-relaxed"
              >
                <div className="text-center border-b border-dashed border-black pb-3 mb-3">
                  <div className="text-base font-extrabold tracking-wide">EL REFUGIO</div>
                  <div className="text-[11px]">de sandwich y focaccias</div>
                  <div className="mt-2 text-lg font-bold">{activeJob.ticketPayload.code}</div>
                  <div className="text-[11px] font-bold">
                    {activeJob.ticketPayload.channelLabel}
                  </div>
                  <div className="text-[11px]">{activeJob.ticketPayload.deliveryLabel}</div>
                </div>

                <div className="space-y-0.5 border-b border-dashed border-black pb-2.5 mb-2.5 text-[11px]">
                  <div>FECHA: {formatDateTimeAR(activeJob.ticketPayload.createdAt)}</div>
                  <div>CLIENTE: {activeJob.ticketPayload.customerName}</div>
                  {activeJob.ticketPayload.customerPhone && (
                    <div>TEL: {activeJob.ticketPayload.customerPhone}</div>
                  )}
                  {activeJob.ticketPayload.address && (
                    <div>DIR: {activeJob.ticketPayload.address}</div>
                  )}
                </div>

                <div className="space-y-2 border-b border-dashed border-black pb-3 mb-3">
                  {activeJob.ticketPayload.items.map((item) => (
                    <div key={item.id}>
                      <div className="flex justify-between font-bold">
                        <span>
                          {item.quantity}x {item.name}
                        </span>
                        <span>{formatARS(item.lineTotal)}</span>
                      </div>
                      {item.breadName && (
                        <div className="pl-3 text-[11px]">
                          PAN: {item.breadName}
                          {item.breadVariant ? ` (${item.breadVariant})` : ''}
                        </div>
                      )}
                      {item.toppings.map((t, idx) => (
                        <div key={`${t.toppingId}-${idx}`} className="pl-3 text-[11px]">
                          + {t.name}
                        </div>
                      ))}
                      {item.notes && (
                        <div className="pl-3 text-[11px] font-bold">NOTA: {item.notes}</div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="space-y-1 border-b border-dashed border-black pb-2.5 mb-2.5">
                  {activeJob.ticketPayload.deliveryFee > 0 && (
                    <div className="flex justify-between">
                      <span>ENVÍO</span>
                      <span>{formatARS(activeJob.ticketPayload.deliveryFee)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm font-extrabold">
                    <span>TOTAL</span>
                    <span>{formatARS(activeJob.ticketPayload.total)}</span>
                  </div>
                  <div className="text-[11px] font-bold pt-1">
                    PAGO: TRANSFERENCIA CONFIRMADA
                  </div>
                  {activeJob.ticketPayload.transferReference && (
                    <div className="text-[11px]">
                      REF: {activeJob.ticketPayload.transferReference}
                    </div>
                  )}
                  {activeJob.ticketPayload.notes && (
                    <div className="text-[11px] font-bold pt-1">
                      OBS: {activeJob.ticketPayload.notes}
                    </div>
                  )}
                </div>

                <div className="text-center text-[11px]">
                  ¡Gracias por elegir El Refugio!
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void triggerPrintJob(activeJob)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#BA1F16] text-[#FBF7EC] font-bold text-xs flex items-center justify-center gap-2 hover:bg-[#93160F]"
                >
                  <Printer className="w-4 h-4" />
                  <span>Imprimir Ticket 80mm</span>
                </button>
                {activeJob.status === 'queued' && (
                  <button
                    type="button"
                    onClick={() => void onAckPrintJob(activeJob.id)}
                    className="py-2.5 px-3 rounded-xl border border-[#0D4D2C] text-[#0D4D2C] font-bold text-xs flex items-center gap-1 hover:bg-[#0D4D2C]/10"
                  >
                    <Check className="w-4 h-4" />
                    <span>Listo</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="w-full max-w-[340px] rounded-xl border border-dashed border-[#0D4D2C]/30 p-8 text-center text-xs text-[#575247]">
              Vista previa del ticket térmico 80mm.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
