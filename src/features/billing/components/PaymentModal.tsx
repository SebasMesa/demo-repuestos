import { useState, useId } from 'react'
import { Link } from '@tanstack/react-router'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/shared/components/ui/dialog'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { Tabs, TabsList, TabsTrigger } from '@/shared/components/ui/tabs'
import { Card, CardContent } from '@/shared/components/ui/card'
import { formatCOP } from '@/shared/lib/currency'
import { usePosCartStore } from '@/stores/posCartStore'
import { useAuthStore } from '@/stores/authStore'
import { useCreateInvoice } from '@/features/billing/hooks/useInvoices'
import { InvoicePrintModal } from './InvoicePrintModal'
import type { Invoice, PaymentItem, PaymentMethod, CreateInvoiceInput } from '@/data/schema/invoice'
import {
  Banknote,
  Smartphone,
  CreditCard,
  Calendar,
  Layers,
  Check,
  CheckCircle2,
  AlertCircle,
  Clock,
  Plus,
  Trash2,
  Printer,
  Boxes,
  Wallet,
} from 'lucide-react'
import {
  WALK_IN_CUSTOMER_ID,
  addCalendarDaysYmd,
  toLocalYmd,
  ymdToMiddayIso,
} from '@/domain'
import { toast } from 'sonner'

interface PaymentModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

type TabMode = 'CASH' | 'TRANSFER' | 'CARD' | 'CREDIT' | 'MIXED'

interface SplitEntry {
  id: string
  method: PaymentMethod
  amount: number
  reference?: string
}

export function PaymentModal({ open, onOpenChange }: PaymentModalProps) {
  const { user } = useAuthStore()
  const {
    items,
    selectedCustomer,
    selectedMachineryPlate,
    globalDiscountPct,
    getTotal,
    getSubtotal,
    getTotalDiscount,
    getTaxAmount,
    clearCart,
  } = usePosCartStore()

  const createInvoiceMutation = useCreateInvoice()

  const total = getTotal()
  const subtotal = getSubtotal()
  const discount = getTotalDiscount()
  const tax = getTaxAmount()

  const [splitCounter, setSplitCounter] = useState(2)
  const [prevOpen, setPrevOpen] = useState(false)

  const [activeTab, setActiveTab] = useState<TabMode>('CASH')
  const [notes, setNotes] = useState('')
  const [cashReceived, setCashReceived] = useState<number>(total)
  const [transferBank, setTransferBank] = useState('Cuenta bancaria')
  const [transferRef, setTransferRef] = useState('')
  const [cardType, setCardType] = useState<'DEBIT' | 'CREDIT'>('DEBIT')
  const [cardAuth, setCardAuth] = useState('')
  const [creditDays, setCreditDays] = useState<number>(30)
  const [splits, setSplits] = useState<SplitEntry[]>([
    { id: 'split_1', method: 'CASH', amount: Math.round(total / 2) },
    { id: 'split_2', method: 'TRANSFER', amount: total - Math.round(total / 2), reference: '' },
  ])

  const [completedInvoice, setCompletedInvoice] = useState<Invoice | null>(null)
  const [showSuccessDialog, setShowSuccessDialog] = useState(false)
  const [showPrintModal, setShowPrintModal] = useState(false)

  // Corrección F14: al abrir el cobro, efectivo arranca en el total exacto en el mismo render
  if (open && !prevOpen) {
    const firstHalf = Math.round(total / 2)
    setPrevOpen(true)
    setActiveTab('CASH')
    setCashReceived(total)
    setNotes('')
    setTransferRef('')
    setCardAuth('')
    setCreditDays(selectedCustomer?.creditGraceDays || 30)
    setSplits([
      { id: 'split_1', method: 'CASH', amount: firstHalf },
      { id: 'split_2', method: 'TRANSFER', amount: total - firstHalf, reference: '' },
    ])
    setSplitCounter(2)
  } else if (!open && prevOpen) {
    setPrevOpen(false)
  }

  const cashReceivedId = useId()
  const transferRefId = useId()
  const cardAuthId = useId()
  const notesId = useId()

  const customerId = selectedCustomer ? selectedCustomer.id : WALK_IN_CUSTOMER_ID
  const availableCredit = selectedCustomer
    ? Math.max(0, (selectedCustomer.creditLimit || 0) - (selectedCustomer.usedCredit || 0))
    : 0
  const creditAfterSale = availableCredit - total

  const safeCashReceived = Number.isFinite(cashReceived) && cashReceived >= 0 ? cashReceived : 0
  const cashChange = Math.max(0, safeCashReceived - total)
  const cashShortfall = Math.max(0, total - safeCashReceived)

  const splitsSum = splits.reduce((acc, s) => acc + (Number.isFinite(s.amount) ? s.amount : 0), 0)
  const splitsDiff = total - splitsSum
  const creditSplitSum = splits
    .filter((s) => s.method === 'CREDIT')
    .reduce((acc, s) => acc + (Number.isFinite(s.amount) ? s.amount : 0), 0)
  const hasInvalidCreditSplit =
    creditSplitSum > 0 &&
    (!selectedCustomer || selectedCustomer.creditLimit <= 0 || creditSplitSum > availableCredit)

  const handleQuickCash = (increment: number) => {
    setCashReceived((prev) => {
      const current = Number.isFinite(prev) && prev >= 0 ? prev : 0
      return increment === 0 ? total : current + increment
    })
  }

  const handleAddSplit = () => {
    const nextId = splitCounter + 1
    setSplitCounter(nextId)
    setSplits([
      ...splits,
      {
        id: `split_${nextId}`,
        method: 'CASH',
        amount: Math.max(0, splitsDiff),
      },
    ])
  }

  const handleRemoveSplit = (id: string) => {
    if (splits.length <= 1) return
    setSplits(splits.filter((s) => s.id !== id))
  }

  const handleUpdateSplit = (
    id: string,
    field: 'amount' | 'method' | 'reference',
    value: string | number
  ) => {
    setSplits(splits.map((s) => (s.id === id ? { ...s, [field]: value } : s)))
  }

  const handleProcessPayment = async () => {
    if (items.length === 0) {
      toast.error('Agrega productos antes de cobrar.')
      return
    }

    let payments: PaymentItem[] = []
    let dueDate: string | undefined = undefined

    if (activeTab === 'CASH') {
      if (safeCashReceived < total) {
        toast.error(`Faltan ${formatCOP(cashShortfall)} para completar el total.`)
        return
      }
      payments = [{ method: 'CASH', amount: total }]
    } else if (activeTab === 'TRANSFER') {
      if (!transferRef.trim()) {
        toast.error('Ingresa la referencia de la transferencia para continuar.')
        return
      }
      payments = [
        {
          method: 'TRANSFER',
          amount: total,
          reference: `${transferBank}: ${transferRef.trim()}`,
        },
      ]
    } else if (activeTab === 'CARD') {
      if (!cardAuth.trim()) {
        toast.error('Ingresa el número de aprobación del datáfono.')
        return
      }
      payments = [
        {
          method: 'CARD',
          amount: total,
          reference: `Tarjeta ${cardType === 'DEBIT' ? 'Débito' : 'Crédito'}: ${cardAuth.trim()}`,
        },
      ]
    } else if (activeTab === 'CREDIT') {
      if (!selectedCustomer || selectedCustomer.creditLimit <= 0) {
        toast.error('Este cliente no tiene cupo de crédito habilitado.')
        return
      }
      if (total > availableCredit) {
        toast.error('La venta supera el cupo de crédito disponible del cliente.')
        return
      }
      payments = []
      dueDate = ymdToMiddayIso(addCalendarDaysYmd(toLocalYmd(), creditDays))
    } else if (activeTab === 'MIXED') {
      if (splitsDiff !== 0) {
        toast.error('La suma de los medios debe coincidir exactamente con el total.')
        return
      }
      if (hasInvalidCreditSplit) {
        toast.error('La parte a crédito supera el cupo disponible del cliente.')
        return
      }
      payments = splits.map((s) => ({
        method: s.method,
        amount: s.amount,
        reference: s.reference,
      }))
      if (creditSplitSum > 0 && selectedCustomer) {
        dueDate = ymdToMiddayIso(
          addCalendarDaysYmd(toLocalYmd(), selectedCustomer.creditGraceDays || 30)
        )
      }
    }

    const finalNotes = [
      notes.trim(),
      selectedMachineryPlate ? `Vehículo/Placa: ${selectedMachineryPlate}` : '',
    ]
      .filter(Boolean)
      .join(' | ')

    const invoiceData: CreateInvoiceInput = {
      customerId,
      items: items.map((it) => ({
        productId: it.product.id,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        discountPercentage: it.discountPct,
      })),
      globalDiscountPct,
      payments,
      dueDate,
      notes: finalNotes || undefined,
    }

    try {
      const created = await createInvoiceMutation.mutateAsync({
        data: invoiceData,
        sellerId: user?.id || 'usr_seller_01',
        sellerName: user?.name || 'Vendedor de la demo',
      })

      clearCart()
      onOpenChange(false)
      setCompletedInvoice(created)
      setShowSuccessDialog(true)
    } catch {
      // Manejado en el hook
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl p-0 overflow-hidden flex flex-col max-h-[90dvh]">
          <DialogHeader className="p-4 md:p-5 border-b border-[var(--line)] bg-[var(--bg)]/50">
            <DialogTitle className="flex items-center gap-2">
              <Banknote className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
              Cobrar venta
            </DialogTitle>
            <DialogDescription className="text-[14px]">
              Cliente:{' '}
              <span className="font-semibold text-[var(--ink)]">
                {selectedCustomer?.name || 'Cliente de mostrador'}
              </span>
              {selectedMachineryPlate && (
                <span className="ml-2 px-1.5 py-0.5 rounded-[4px] bg-[var(--accent-soft)] text-[var(--accent)] font-mono text-[13px]">
                  {selectedMachineryPlate}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>

          {/* Resumen de valores */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3.5 md:p-4 bg-[var(--bg)]/40 border-b border-[var(--line)] text-[13px]">
            <div className="p-2 rounded-[6px] bg-[var(--surface)] border border-[var(--line)]">
              <span className="text-[var(--ink-2)] block">Subtotal</span>
              <span className="font-semibold text-[var(--ink)] tabular-nums">
                {formatCOP(subtotal)}
              </span>
            </div>
            <div className="p-2 rounded-[6px] bg-[var(--surface)] border border-[var(--line)]">
              <span className="text-[var(--ink-2)] block">Descuentos</span>
              <span className="font-semibold text-[var(--ok)] tabular-nums">
                -{formatCOP(discount)}
              </span>
            </div>
            <div className="p-2 rounded-[6px] bg-[var(--surface)] border border-[var(--line)]">
              <span className="text-[var(--ink-2)] block">IVA (19%)</span>
              <span className="font-semibold text-[var(--ink)] tabular-nums">
                {formatCOP(tax)}
              </span>
            </div>
            <div className="p-2 rounded-[6px] bg-[var(--accent-soft)] border border-[var(--accent)]/25">
              <span className="text-[var(--accent)] font-medium block">Total</span>
              <span className="font-semibold text-[var(--accent)] text-[16px] tabular-nums">
                {formatCOP(total)}
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain p-4 md:p-5 space-y-5">
            <Tabs
              value={activeTab}
              onValueChange={(v) => setActiveTab(v as TabMode)}
              className="w-full"
            >
              <TabsList className="flex w-full h-auto flex-wrap sm:grid sm:grid-cols-5 gap-1 p-1">
                <TabsTrigger value="CASH" className="flex-1 min-h-[40px] gap-1.5">
                  <Banknote className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Efectivo
                </TabsTrigger>
                <TabsTrigger value="TRANSFER" className="flex-1 min-h-[40px] gap-1.5">
                  <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Transferencia
                </TabsTrigger>
                <TabsTrigger value="CARD" className="flex-1 min-h-[40px] gap-1.5">
                  <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Tarjeta
                </TabsTrigger>
                <TabsTrigger value="CREDIT" className="flex-1 min-h-[40px] gap-1.5">
                  <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Crédito
                </TabsTrigger>
                <TabsTrigger value="MIXED" className="flex-1 min-h-[40px] gap-1.5">
                  <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Mixto
                </TabsTrigger>
              </TabsList>

              {/* Efectivo */}
              {activeTab === 'CASH' && (
                <div className="mt-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor={cashReceivedId}>Efectivo recibido ($)</Label>
                      <Input
                        id={cashReceivedId}
                        type="number"
                        inputMode="numeric"
                        min={0}
                        value={cashReceived === 0 ? '' : cashReceived}
                        onChange={(e) => {
                          const parsed = Number(e.target.value)
                          setCashReceived(Number.isFinite(parsed) && parsed >= 0 ? parsed : 0)
                        }}
                        className="text-[18px] font-semibold tabular-nums"
                        autoFocus
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Cambio a devolver</Label>
                      <div
                        className={`min-h-[44px] md:min-h-[40px] px-3 rounded-[6px] border flex items-center font-semibold text-[18px] tabular-nums ${
                          cashShortfall > 0
                            ? 'bg-[var(--bad-bg)] border-[var(--bad)]/30 text-[var(--bad)]'
                            : 'bg-[var(--ok-bg)] border-[var(--ok)]/30 text-[var(--ok)]'
                        }`}
                      >
                        {formatCOP(cashChange)}
                      </div>
                    </div>
                  </div>

                  {cashShortfall > 0 && (
                    <div className="flex items-start gap-2 p-3 rounded-[6px] bg-[var(--bad-bg)] text-[var(--bad)] text-[14px] border border-[var(--bad)]/25">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        Faltan <strong className="tabular-nums">{formatCOP(cashShortfall)}</strong>{' '}
                        para cubrir el total. Sube el valor recibido o elige otro medio.
                      </span>
                    </div>
                  )}

                  <div className="space-y-2">
                    <span className="text-[13px] text-[var(--ink-2)] block font-medium">
                      Atajos rápidos
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleQuickCash(0)}
                      >
                        Exacto ({formatCOP(total)})
                      </Button>
                      {[10000, 20000, 50000, 100000].map((amount) => (
                        <Button
                          key={amount}
                          type="button"
                          variant="outline"
                          size="sm"
                          className="tabular-nums"
                          onClick={() => handleQuickCash(amount)}
                        >
                          +{formatCOP(amount)}
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Transferencia */}
              {activeTab === 'TRANSFER' && (
                <div className="mt-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Canal de transferencia</Label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[
                          'Cuenta bancaria',
                          'Billetera digital',
                          'Transferencia interbancaria',
                          'Otra entidad',
                        ].map((b) => (
                          <Button
                            key={b}
                            type="button"
                            size="sm"
                            variant={transferBank === b ? 'default' : 'outline'}
                            onClick={() => setTransferBank(b)}
                            className="justify-start"
                          >
                            <Check
                              className={`h-4 w-4 shrink-0 ${
                                transferBank === b ? 'opacity-100' : 'opacity-0'
                              }`}
                              aria-hidden="true"
                            />
                            <span className="truncate">{b}</span>
                          </Button>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={transferRefId}>Número de comprobante</Label>
                      <Input
                        id={transferRefId}
                        placeholder="Ej. TR-948210"
                        value={transferRef}
                        onChange={(e) => setTransferRef(e.target.value)}
                        className="font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Tarjeta */}
              {activeTab === 'CARD' && (
                <div className="mt-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Tipo de tarjeta</Label>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          type="button"
                          variant={cardType === 'DEBIT' ? 'default' : 'outline'}
                          onClick={() => setCardType('DEBIT')}
                        >
                          Débito
                        </Button>
                        <Button
                          type="button"
                          variant={cardType === 'CREDIT' ? 'default' : 'outline'}
                          onClick={() => setCardType('CREDIT')}
                        >
                          Crédito
                        </Button>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={cardAuthId}>Número de aprobación</Label>
                      <Input
                        id={cardAuthId}
                        inputMode="numeric"
                        placeholder="Ej. 084321"
                        value={cardAuth}
                        onChange={(e) => setCardAuth(e.target.value)}
                        className="font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Crédito: cupo antes y después */}
              {activeTab === 'CREDIT' && (
                <div className="mt-4 space-y-4">
                  <Card className="bg-[var(--bg)]/40">
                    <CardContent className="p-4 space-y-2.5 text-[14px]">
                      <div className="flex justify-between items-center gap-2">
                        <span className="text-[var(--ink-2)]">Cupo total aprobado</span>
                        <span className="font-medium tabular-nums">
                          {formatCOP(selectedCustomer?.creditLimit || 0)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center gap-2">
                        <span className="text-[var(--ink-2)]">Deuda actual</span>
                        <span className="font-medium text-[var(--warn)] tabular-nums">
                          {formatCOP(selectedCustomer?.usedCredit || 0)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center gap-2 pt-2.5 border-t border-[var(--line)]">
                        <span className="font-medium">Cupo disponible antes</span>
                        <span className="font-semibold tabular-nums text-[var(--ink)]">
                          {formatCOP(availableCredit)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center gap-2">
                        <span className="font-semibold">Cupo después de esta venta</span>
                        <span
                          className={`font-semibold tabular-nums ${
                            creditAfterSale >= 0 ? 'text-[var(--ok)]' : 'text-[var(--bad)]'
                          }`}
                        >
                          {formatCOP(creditAfterSale)}
                        </span>
                      </div>
                    </CardContent>
                  </Card>

                  {(!selectedCustomer || selectedCustomer.creditLimit <= 0) && (
                    <div className="flex items-start gap-2 p-3 rounded-[6px] bg-[var(--bad-bg)] text-[var(--bad)] text-[14px] border border-[var(--bad)]/25">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        El cliente de mostrador o sin cupo no puede comprar a crédito. Elige otro
                        cliente con cupo o cambia el medio de pago.
                      </span>
                    </div>
                  )}

                  {selectedCustomer &&
                    selectedCustomer.creditLimit > 0 &&
                    total > availableCredit && (
                      <div className="flex items-start gap-2 p-3 rounded-[6px] bg-[var(--bad-bg)] text-[var(--bad)] text-[14px] border border-[var(--bad)]/25">
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>
                          La venta ({formatCOP(total)}) supera el cupo disponible (
                          {formatCOP(availableCredit)}). Baja la cantidad o usa pago mixto.
                        </span>
                      </div>
                    )}

                  <div className="space-y-2">
                    <Label>Plazo de pago</Label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[15, 30, 45, 60].map((days) => (
                        <Button
                          key={days}
                          type="button"
                          size="sm"
                          variant={creditDays === days ? 'default' : 'outline'}
                          onClick={() => setCreditDays(days)}
                        >
                          <Clock className="h-4 w-4" aria-hidden="true" />
                          {days} días
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Pago mixto */}
              {activeTab === 'MIXED' && (
                <div className="mt-4 space-y-3">
                  <div className="flex flex-wrap justify-between items-center gap-2 text-[14px]">
                    <span className="text-[var(--ink-2)]">Combina dos o más medios</span>
                    <Button type="button" variant="outline" size="sm" onClick={handleAddSplit}>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Agregar medio
                    </Button>
                  </div>

                  <div className="space-y-2.5">
                    {splits.map((s) => (
                      <div
                        key={s.id}
                        className="p-3 rounded-[6px] border border-[var(--line)] bg-[var(--bg)]/40 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                      >
                        <select
                          aria-label="Medio de pago combinado"
                          value={s.method}
                          onChange={(e) =>
                            handleUpdateSplit(s.id, 'method', e.target.value as PaymentMethod)
                          }
                          className="sm:col-span-4 min-h-[44px] md:min-h-[40px] rounded-[6px] border border-[var(--line)] bg-[var(--surface)] px-2.5 text-[16px] md:text-[14px] text-[var(--ink)]"
                        >
                          <option value="CASH">Efectivo</option>
                          <option value="TRANSFER">Transferencia</option>
                          <option value="CARD">Tarjeta</option>
                          {selectedCustomer && selectedCustomer.creditLimit > 0 && (
                            <option value="CREDIT">Crédito</option>
                          )}
                        </select>

                        <Input
                          aria-label="Valor del medio de pago"
                          type="number"
                          inputMode="numeric"
                          placeholder="Valor"
                          value={s.amount || ''}
                          onChange={(e) =>
                            handleUpdateSplit(s.id, 'amount', Number(e.target.value))
                          }
                          className="sm:col-span-3 tabular-nums"
                        />

                        <Input
                          aria-label="Referencia opcional"
                          type="text"
                          placeholder="Referencia (opcional)"
                          value={s.reference || ''}
                          onChange={(e) =>
                            handleUpdateSplit(s.id, 'reference', e.target.value)
                          }
                          className="sm:col-span-4 font-mono"
                        />

                        <div className="sm:col-span-1 flex justify-end">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => handleRemoveSplit(s.id)}
                            disabled={splits.length <= 1}
                            aria-label="Quitar medio de pago"
                            className="text-[var(--ink-2)] hover:text-[var(--bad)]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap justify-between items-center gap-2 p-3 rounded-[6px] bg-[var(--bg)]/50 text-[14px] border border-[var(--line)] tabular-nums">
                    <span>Distribuido: {formatCOP(splitsSum)}</span>
                    <span
                      className={`font-semibold ${
                        splitsDiff === 0 ? 'text-[var(--ok)]' : 'text-[var(--bad)]'
                      }`}
                    >
                      {splitsDiff === 0
                        ? 'Cuadre exacto'
                        : `Diferencia: ${formatCOP(splitsDiff)}`}
                    </span>
                  </div>

                  {hasInvalidCreditSplit && (
                    <div className="flex items-start gap-2 p-3 rounded-[6px] bg-[var(--bad-bg)] text-[var(--bad)] text-[14px] border border-[var(--bad)]/25">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        La parte a crédito ({formatCOP(creditSplitSum)}) supera el cupo disponible (
                        {formatCOP(availableCredit)}). Reduce el monto a crédito para continuar.
                      </span>
                    </div>
                  )}
                </div>
              )}
            </Tabs>

            <div className="space-y-1.5 pt-3 border-t border-[var(--line)]">
              <Label htmlFor={notesId}>Observaciones (opcional)</Label>
              <Input
                id={notesId}
                placeholder="Ej. Entregado en mostrador"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter className="p-4 border-t border-[var(--line)] bg-[var(--bg)]/30 sm:justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={createInvoiceMutation.isPending}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleProcessPayment}
              disabled={
                createInvoiceMutation.isPending ||
                (activeTab === 'MIXED' && (splitsDiff !== 0 || hasInvalidCreditSplit)) ||
                (activeTab === 'CASH' && cashShortfall > 0) ||
                (activeTab === 'CREDIT' &&
                  (!selectedCustomer ||
                    selectedCustomer.creditLimit <= 0 ||
                    total > availableCredit))
              }
              className="font-semibold"
            >
              {createInvoiceMutation.isPending ? (
                'Guardando...'
              ) : (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Confirmar venta (<span className="tabular-nums">{formatCOP(total)}</span>)
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmación post-venta: "Venta registrada" + 3 enlaces (sección 7.2) */}
      <Dialog open={showSuccessDialog} onOpenChange={setShowSuccessDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-[var(--ok)]" aria-hidden="true" />
              Venta registrada
            </DialogTitle>
            <DialogDescription className="pt-1">
              {completedInvoice && (
                <>
                  Factura <span className="font-mono font-semibold text-[var(--ink)]">{completedInvoice.number}</span>{' '}
                  por <strong className="tabular-nums text-[var(--ink)]">{formatCOP(completedInvoice.total)}</strong>{' '}
                  para <strong className="text-[var(--ink)]">{completedInvoice.customerName}</strong>.
                  {completedInvoice.balance > 0
                    ? ` Quedó un saldo en cartera de ${formatCOP(completedInvoice.balance)}.`
                    : ' Pagada completa.'}
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-1 gap-2 py-2">
            <Button
              type="button"
              onClick={() => {
                setShowSuccessDialog(false)
                setShowPrintModal(true)
              }}
              className="justify-start"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              Ver comprobante
            </Button>

            <Button type="button" variant="outline" asChild className="justify-start">
              <Link to="/inventario" onClick={() => setShowSuccessDialog(false)}>
                <Boxes className="h-4 w-4" aria-hidden="true" />
                Ver inventario
              </Link>
            </Button>

            <Button type="button" variant="outline" asChild className="justify-start">
              <Link to="/cartera" onClick={() => setShowSuccessDialog(false)}>
                <Wallet className="h-4 w-4" aria-hidden="true" />
                Ver cartera
              </Link>
            </Button>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setShowSuccessDialog(false)}
            >
              Hacer otra venta
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <InvoicePrintModal
        open={showPrintModal}
        onOpenChange={setShowPrintModal}
        invoice={completedInvoice}
      />
    </>
  )
}
