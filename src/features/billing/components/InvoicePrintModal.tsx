import { useState } from 'react'
import type { Invoice } from '@/data/schema/invoice'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/shared/components/ui/dialog'
import { Button } from '@/shared/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/shared/components/ui/tabs'
import { formatCOP } from '@/shared/lib/currency'
import { formatDate, formatDateTime } from '@/shared/lib/dates'
import { DEMO_COMPANY, INVOICE_STATUS_LABELS, PAYMENT_METHOD_LABELS } from '@/domain'
import { Printer, CheckCircle2, FileText, Receipt } from 'lucide-react'

interface InvoicePrintModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  invoice: Invoice | null
}

export function InvoicePrintModal({
  open,
  onOpenChange,
  invoice,
}: InvoicePrintModalProps) {
  const [printFormat, setPrintFormat] = useState<'ticket' | 'letter'>('ticket')

  if (!invoice) return null

  const handlePrint = () => {
    window.print()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0 overflow-hidden bg-background">
        <DialogHeader className="p-4 border-b border-border flex flex-row items-center justify-between pr-12">
          <div>
            <DialogTitle className="text-base font-semibold flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-500" />
              Comprobante {invoice.number}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Comprobante de demostración
            </DialogDescription>
          </div>
          <Tabs
            value={printFormat}
            onValueChange={(v) => setPrintFormat(v as 'ticket' | 'letter')}
            className="w-auto"
          >
            <TabsList className="h-8">
              <TabsTrigger value="ticket" className="text-xs gap-1.5 px-2.5 h-7">
                <Receipt className="h-3.5 w-3.5" />
                Ticket 80mm
              </TabsTrigger>
              <TabsTrigger value="letter" className="text-xs gap-1.5 px-2.5 h-7">
                <FileText className="h-3.5 w-3.5" />
                Carta
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </DialogHeader>

        {/* Contenedor imprimible (solo `.printable-receipt` sale en @media print, F15) */}
        <div className="flex-1 overflow-y-auto p-6 bg-muted/20 flex justify-center">
          {printFormat === 'ticket' ? (
            <div className="printable-receipt w-[360px] bg-white dark:bg-zinc-900 border border-border p-6 text-xs text-zinc-800 dark:text-zinc-200 font-mono space-y-4 rounded-sm">
              <div className="text-center space-y-1">
                <p className="text-[11px] uppercase tracking-wider font-semibold text-muted-foreground">
                  Comprobante de demostración
                </p>
                <p className="font-bold text-sm tracking-tight text-foreground">
                  {DEMO_COMPANY.name}
                </p>
                <p className="text-[11px] text-muted-foreground">Doc: {DEMO_COMPANY.docNumber}</p>
                <p className="text-[11px] text-muted-foreground">
                  {DEMO_COMPANY.address}, {DEMO_COMPANY.city}
                </p>
                <p className="text-[11px] text-muted-foreground">Tel: {DEMO_COMPANY.phone}</p>
                <p className="text-[11px] text-muted-foreground">{DEMO_COMPANY.email}</p>
              </div>

              <div className="border-t border-dashed border-zinc-400 dark:border-zinc-700 pt-2 text-[11px] space-y-0.5">
                <div className="flex justify-between">
                  <span className="font-semibold text-foreground">Número:</span>
                  <span className="font-bold text-foreground">{invoice.number}</span>
                </div>
                <div className="flex justify-between">
                  <span>Fecha:</span>
                  <span>{formatDateTime(invoice.issueDate)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Estado:</span>
                  <span>{INVOICE_STATUS_LABELS[invoice.status]}</span>
                </div>
                <div className="flex justify-between">
                  <span>Vendedor:</span>
                  <span>{invoice.sellerName}</span>
                </div>
                {invoice.notes && (
                  <div className="flex justify-between text-muted-foreground text-[11px]">
                    <span>Obs:</span>
                    <span className="text-right">{invoice.notes}</span>
                  </div>
                )}
              </div>

              <div className="border-t border-dashed border-zinc-400 dark:border-zinc-700 pt-2 text-[11px] space-y-0.5">
                <p className="font-semibold text-foreground">CLIENTE:</p>
                <p className="truncate">{invoice.customerName}</p>
                <p>Doc: {invoice.customerDocNumber}</p>
              </div>

              <div className="border-t border-dashed border-zinc-400 dark:border-zinc-700 pt-2">
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="border-b border-dashed border-zinc-300 dark:border-zinc-700 text-left font-bold">
                      <th className="pb-1">Cant.</th>
                      <th className="pb-1">Descripción</th>
                      <th className="pb-1 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {invoice.items.map((it) => (
                      <tr key={it.id} className="align-top">
                        <td className="py-1 tabular-nums">{it.quantity}</td>
                        <td className="py-1 pr-2">
                          <p className="font-medium text-foreground">{it.name}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {it.sku} · {formatCOP(it.unitPrice)}
                            {it.discountPercentage > 0 && ` (-${it.discountPercentage}%)`}
                          </p>
                        </td>
                        <td className="py-1 text-right tabular-nums font-medium text-foreground">
                          {formatCOP(it.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="border-t border-dashed border-zinc-400 dark:border-zinc-700 pt-2 space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span>Base gravable:</span>
                  <span className="tabular-nums">{formatCOP(invoice.subtotal)}</span>
                </div>
                {invoice.totalDiscount > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <span>Descuento:</span>
                    <span className="tabular-nums">-{formatCOP(invoice.totalDiscount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>IVA (19%):</span>
                  <span className="tabular-nums">{formatCOP(invoice.taxAmount)}</span>
                </div>
                <div className="flex justify-between border-t border-double border-zinc-500 pt-1 text-xs font-bold text-foreground">
                  <span>TOTAL:</span>
                  <span className="tabular-nums">{formatCOP(invoice.total)}</span>
                </div>
              </div>

              <div className="border-t border-dashed border-zinc-400 dark:border-zinc-700 pt-2 text-[11px] space-y-0.5">
                <p className="font-semibold text-foreground">FORMA DE PAGO:</p>
                {invoice.payments.length > 0 ? (
                  invoice.payments.map((p) => (
                    <div key={p.id} className="flex justify-between">
                      <span>
                        {PAYMENT_METHOD_LABELS[p.method]}
                        {p.reference && ` (${p.reference})`}:
                      </span>
                      <span className="tabular-nums">{formatCOP(p.amount)}</span>
                    </div>
                  ))
                ) : (
                  <div className="flex justify-between text-amber-600">
                    <span>Venta a crédito:</span>
                    <span className="tabular-nums">{formatCOP(invoice.total)}</span>
                  </div>
                )}
                {invoice.balance > 0 && (
                  <div className="flex justify-between text-red-600 font-bold pt-1 border-t border-dashed border-zinc-300">
                    <span>Saldo pendiente:</span>
                    <span className="tabular-nums">{formatCOP(invoice.balance)}</span>
                  </div>
                )}
              </div>

              <div className="border-t border-dashed border-zinc-400 dark:border-zinc-700 pt-2 text-[11px] text-center text-muted-foreground space-y-1">
                <p className="font-semibold text-foreground">Comprobante de demostración</p>
                <p>Datos inventados. Sin validez fiscal.</p>
              </div>
            </div>
          ) : (
            <div className="printable-receipt w-full max-w-xl bg-white dark:bg-zinc-900 border border-border p-8 text-xs text-zinc-800 dark:text-zinc-200 space-y-6 rounded-md">
              <div className="flex justify-between items-start border-b border-border pb-4 gap-4">
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-primary mb-1">
                    Comprobante de demostración
                  </p>
                  <h2 className="text-lg font-bold text-foreground">{DEMO_COMPANY.name}</h2>
                  <p className="text-xs text-muted-foreground">
                    Doc: {DEMO_COMPANY.docNumber} · {DEMO_COMPANY.subtitle}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {DEMO_COMPANY.address}, {DEMO_COMPANY.city}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Tel: {DEMO_COMPANY.phone} · {DEMO_COMPANY.email}
                  </p>
                </div>
                <div className="text-right border border-border bg-muted/40 p-3 rounded text-xs space-y-0.5 shrink-0">
                  <p className="font-bold text-xs uppercase text-primary">Comprobante</p>
                  <p className="font-mono font-bold text-foreground text-sm">{invoice.number}</p>
                  <p className="text-[11px] text-muted-foreground">
                    Fecha: {formatDate(invoice.issueDate)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Vence: {formatDate(invoice.dueDate)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border-b border-border pb-4 text-xs">
                <div>
                  <p className="font-semibold text-muted-foreground uppercase text-[11px]">Cliente:</p>
                  <p className="font-bold text-foreground text-sm">{invoice.customerName}</p>
                  <p>Doc: {invoice.customerDocNumber}</p>
                </div>
                <div>
                  <p className="font-semibold text-muted-foreground uppercase text-[11px]">
                    Detalles de venta:
                  </p>
                  <p>
                    Vendedor: <span className="font-medium text-foreground">{invoice.sellerName}</span>
                  </p>
                  <p>
                    Estado:{' '}
                    <span className="font-medium text-foreground">
                      {INVOICE_STATUS_LABELS[invoice.status]}
                    </span>
                  </p>
                  {invoice.notes && <p className="text-muted-foreground">Nota: {invoice.notes}</p>}
                </div>
              </div>

              <table className="w-full text-xs">
                <thead className="bg-muted/50 border-y border-border">
                  <tr className="text-left font-semibold text-foreground">
                    <th className="py-2 px-2">Código</th>
                    <th className="py-2 px-2">Descripción</th>
                    <th className="py-2 px-2 text-right">Cant.</th>
                    <th className="py-2 px-2 text-right">Precio unit.</th>
                    <th className="py-2 px-2 text-right">IVA (19%)</th>
                    <th className="py-2 px-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {invoice.items.map((it) => (
                    <tr key={it.id}>
                      <td className="py-2 px-2 font-mono text-muted-foreground">{it.sku}</td>
                      <td className="py-2 px-2 font-medium text-foreground">{it.name}</td>
                      <td className="py-2 px-2 text-right tabular-nums">{it.quantity}</td>
                      <td className="py-2 px-2 text-right tabular-nums">{formatCOP(it.unitPrice)}</td>
                      <td className="py-2 px-2 text-right tabular-nums">{formatCOP(it.taxAmount)}</td>
                      <td className="py-2 px-2 text-right tabular-nums font-semibold text-foreground">
                        {formatCOP(it.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex flex-col sm:flex-row justify-between gap-4 border-t border-border pt-4">
                <div className="space-y-1 text-xs">
                  <p className="font-semibold text-foreground">Pagos registrados:</p>
                  {invoice.payments.length > 0 ? (
                    invoice.payments.map((p) => (
                      <p key={p.id} className="text-muted-foreground tabular-nums">
                        {PAYMENT_METHOD_LABELS[p.method]}: {formatCOP(p.amount)}
                        {p.reference ? ` (${p.reference})` : ''}
                      </p>
                    ))
                  ) : (
                    <p className="text-amber-600">Venta a crédito sin abono inicial</p>
                  )}
                  {invoice.balance > 0 && (
                    <p className="font-semibold text-destructive tabular-nums">
                      Saldo pendiente: {formatCOP(invoice.balance)}
                    </p>
                  )}
                </div>

                <div className="w-64 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Base gravable:</span>
                    <span className="tabular-nums">{formatCOP(invoice.subtotal)}</span>
                  </div>
                  {invoice.totalDiscount > 0 && (
                    <div className="flex justify-between text-emerald-600">
                      <span>Descuento:</span>
                      <span className="tabular-nums">-{formatCOP(invoice.totalDiscount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">IVA 19%:</span>
                    <span className="tabular-nums">{formatCOP(invoice.taxAmount)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-base border-t border-border pt-2 text-foreground">
                    <span>Total:</span>
                    <span className="tabular-nums text-primary">{formatCOP(invoice.total)}</span>
                  </div>
                </div>
              </div>

              <div className="border-t border-border pt-3 text-center text-xs text-muted-foreground space-y-0.5">
                <p className="font-medium text-foreground">Comprobante de demostración</p>
                <p>Datos inventados. Sin validez fiscal.</p>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="p-4 border-t border-border flex justify-between sm:justify-between">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cerrar
          </Button>
          <Button type="button" size="sm" onClick={handlePrint} className="gap-2">
            <Printer className="h-4 w-4" />
            Imprimir comprobante
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
