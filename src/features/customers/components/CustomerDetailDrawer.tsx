import { useState, useId } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/shared/components/ui/dialog'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/shared/components/ui/tabs'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import { Badge } from '@/shared/components/ui/badge'
import { Card, CardContent } from '@/shared/components/ui/card'
import {
  useCustomerInvoices,
  useAddCustomerNote,
  useAddFleetVehicle,
} from '@/features/customers/hooks/useCustomers'
import { formatCOP } from '@/shared/lib/currency'
import { formatDate, formatDateTime } from '@/shared/lib/dates'
import {
  CUSTOMER_SEGMENT_LABELS,
  INVOICE_STATUS_LABELS,
  PRICE_TIER_LABELS,
} from '@/domain'
import { useAuthStore } from '@/stores/authStore'
import type { Customer } from '@/data/schema/customer'
import {
  User,
  Car,
  Receipt,
  MessageSquare,
  Plus,
  Phone,
  MapPin,
} from 'lucide-react'
import { toast } from 'sonner'

interface CustomerDetailDrawerProps {
  customer: Customer | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function CustomerDetailDrawer({
  customer,
  open,
  onOpenChange,
}: CustomerDetailDrawerProps) {
  const { user } = useAuthStore()
  const [activeTab, setActiveTab] = useState<'info' | 'fleet' | 'invoices' | 'notes'>('info')

  // Hooks for related data
  const { data: invoices = [], isLoading: isLoadingInvoices } = useCustomerInvoices(customer?.id)
  const addNoteMutation = useAddCustomerNote()
  const addVehicleMutation = useAddFleetVehicle()

  // New Note State
  const [newNoteText, setNewNoteText] = useState('')

  // New Fleet Vehicle State
  const [showAddVehicle, setShowAddVehicle] = useState(false)
  const [vehiclePlate, setVehiclePlate] = useState('')
  const [vehicleBrand, setVehicleBrand] = useState('')
  const [vehicleModel, setVehicleModel] = useState('')
  const [vehicleYear, setVehicleYear] = useState<number>(2022)
  const [vehicleEngine, setVehicleEngine] = useState('')

  // Accessibility unique IDs
  const vPlateId = useId()
  const vYearId = useId()
  const vBrandId = useId()
  const vModelId = useId()
  const vEngineId = useId()
  const noteTextInputId = useId()

  if (!customer) return null

  const availableCredit = Math.max(0, customer.creditLimit - customer.usedCredit)
  const creditUsagePct =
    customer.creditLimit > 0
      ? Math.min(100, Math.round((customer.usedCredit / customer.creditLimit) * 100))
      : 0

  const handleAddNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newNoteText.trim()) return

    try {
      await addNoteMutation.mutateAsync({
        customerId: customer.id,
        text: newNoteText.trim(),
        userId: user?.id || 'usr-seller',
        userName: user?.name || 'Asesor Comercial',
      })
      setNewNoteText('')
    } catch {
      // Manejado en hook
    }
  }

  const handleAddVehicleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!vehiclePlate.trim() || !vehicleBrand.trim() || !vehicleModel.trim()) {
      toast.error('Complete placa, marca y modelo')
      return
    }

    try {
      await addVehicleMutation.mutateAsync({
        customerId: customer.id,
        vehicle: {
          licensePlate: vehiclePlate.trim().toUpperCase(),
          brand: vehicleBrand.trim(),
          model: vehicleModel.trim(),
          year: Number(vehicleYear) || 2022,
          engine: vehicleEngine.trim() || undefined,
        },
      })
      setShowAddVehicle(false)
      setVehiclePlate('')
      setVehicleBrand('')
      setVehicleModel('')
      setVehicleEngine('')
    } catch {
      // Manejado en hook
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
        {/* Encabezado del Perfil 360° */}
        <DialogHeader className="p-5 border-b border-border bg-muted/20">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <DialogTitle className="text-lg font-bold text-foreground">
                  {customer.name}
                </DialogTitle>
                <Badge variant="outline" className="text-[11px]">
                  {CUSTOMER_SEGMENT_LABELS[customer.segment]}
                </Badge>
                <Badge
                  variant="outline"
                  className={`text-[11px] ${
                    customer.priceTier === 'WHOLESALE'
                      ? 'border-primary/40 text-primary bg-primary/10'
                      : 'border-muted text-muted-foreground'
                  }`}
                >
                  Tarifa {PRICE_TIER_LABELS[customer.priceTier]}
                </Badge>
              </div>

              <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                <span className="font-mono font-medium text-foreground">
                  {customer.docType}: {customer.docNumber}
                </span>
                {customer.contactPerson && (
                  <>
                    <span>&middot;</span>
                    <span>Contacto: {customer.contactPerson}</span>
                  </>
                )}
                <span>&middot;</span>
                <span className="flex items-center gap-1">
                  <Phone className="h-3 w-3" /> {customer.phone}
                </span>
                <span>&middot;</span>
                <span className="flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> {customer.city}
                </span>
              </div>
            </div>
          </div>

          {/* Barra Financiera de Crédito */}
          {customer.creditLimit > 0 && (
            <div className="mt-3 p-3 rounded-md bg-background border border-border space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="text-muted-foreground">Estado del Cupo de Crédito:</span>
                <span className="font-mono text-[11px]">
                  {creditUsagePct}% utilizado ({customer.creditGraceDays} días de gracia)
                </span>
              </div>

              {/* Barra de progreso visual */}
              <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    creditUsagePct > 80
                      ? 'bg-red-500'
                      : creditUsagePct > 50
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${creditUsagePct}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs pt-1">
                <div>
                  <span className="text-[10px] text-muted-foreground block">Cupo Total</span>
                  <span className="font-mono font-semibold tabular-nums">{formatCOP(customer.creditLimit)}</span>
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground block">Deuda Actual</span>
                  <span className="font-mono font-semibold text-amber-600 tabular-nums">
                    {formatCOP(customer.usedCredit)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground block">Cupo Disponible</span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatCOP(availableCredit)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </DialogHeader>

        {/* Pestañas 360° */}
        <div className="flex-1 overflow-y-auto p-5">
          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as typeof activeTab)}
            className="w-full space-y-4"
          >
            <TabsList className="grid grid-cols-4 h-9 p-1">
              <TabsTrigger value="info" className="text-xs gap-1.5">
                <User className="h-3.5 w-3.5" />
                Información
              </TabsTrigger>
              <TabsTrigger value="fleet" className="text-xs gap-1.5">
                <Car className="h-3.5 w-3.5" />
                Vehículos ({customer.fleet.length})
              </TabsTrigger>
              <TabsTrigger value="invoices" className="text-xs gap-1.5">
                <Receipt className="h-3.5 w-3.5" />
                Facturas ({invoices.length})
              </TabsTrigger>
              <TabsTrigger value="notes" className="text-xs gap-1.5">
                <MessageSquare className="h-3.5 w-3.5" />
                Notas ({customer.internalNotes.length})
              </TabsTrigger>
            </TabsList>

            {/* Pestaña: Información General */}
            <TabsContent value="info" className="space-y-4 mt-0">
              <Card className="border-border">
                <CardContent className="p-4 space-y-3 text-xs">
                  <h4 className="font-semibold text-sm text-foreground">Datos comerciales</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-muted-foreground block">Razón Social:</span>
                      <span className="font-medium text-foreground">{customer.name}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Documento:</span>
                      <span className="font-mono font-semibold text-foreground">
                        {customer.docType}: {customer.docNumber}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Correo Electrónico:</span>
                      <span className="text-foreground">{customer.email}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Teléfono / WhatsApp:</span>
                      <span className="text-foreground">{customer.phone}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Ciudad y Dirección:</span>
                      <span className="text-foreground">
                        {customer.city} &middot; {customer.address}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Descuento Comercial Habitual:</span>
                      <span className="font-mono font-bold text-emerald-600">
                        {customer.discountPercentage}% en todas sus compras
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Pestaña: Flotilla de Maquinaria */}
            <TabsContent value="fleet" className="space-y-4 mt-0">
              <div className="flex justify-between items-center">
                <div>
                  <h4 className="font-semibold text-sm text-foreground">Vehículos y Maquinaria Registrada</h4>
                  <p className="text-xs text-muted-foreground">
                    Permite seleccionar el vehículo en el POS para vincular la orden y repuestos exactos.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setShowAddVehicle(!showAddVehicle)}
                  className="h-8 text-xs gap-1"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Agregar Vehículo
                </Button>
              </div>

              {/* Formulario rápido para agregar vehículo */}
              {showAddVehicle && (
                <form
                  onSubmit={handleAddVehicleSubmit}
                  className="p-3.5 rounded-lg border border-primary/30 bg-primary/5 space-y-3 text-xs"
                >
                  <h5 className="font-semibold text-foreground">Nuevo Vehículo / Máquina de Flota</h5>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div>
                      <Label htmlFor={vPlateId} className="text-xs">Placa / Serial</Label>
                      <Input
                        id={vPlateId}
                        placeholder="Ej. DEM-099"
                        value={vehiclePlate}
                        onChange={(e) => setVehiclePlate(e.target.value)}
                        required
                        className="h-8 text-xs font-mono uppercase"
                      />
                    </div>
                    <div>
                      <Label htmlFor={vBrandId} className="text-xs">Marca</Label>
                      <Input
                        id={vBrandId}
                        placeholder="Ej. Chevrolet"
                        value={vehicleBrand}
                        onChange={(e) => setVehicleBrand(e.target.value)}
                        required
                        className="h-8 text-xs"
                      />
                    </div>
                    <div>
                      <Label htmlFor={vModelId} className="text-xs">Modelo</Label>
                      <Input
                        id={vModelId}
                        placeholder="Ej. D-Max 4x4"
                        value={vehicleModel}
                        onChange={(e) => setVehicleModel(e.target.value)}
                        required
                        className="h-8 text-xs"
                      />
                    </div>
                    <div>
                      <Label htmlFor={vYearId} className="text-xs">Año</Label>
                      <Input
                        id={vYearId}
                        type="number"
                        min={1980}
                        max={2030}
                        value={vehicleYear}
                        onChange={(e) => setVehicleYear(Number(e.target.value))}
                        className="h-8 text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor={vEngineId} className="text-xs">Motorización / Especificación (Opcional)</Label>
                    <Input
                      id={vEngineId}
                      placeholder="Ej. 2.5L Turbo Diesel 4JJ1"
                      value={vehicleEngine}
                      onChange={(e) => setVehicleEngine(e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowAddVehicle(false)}
                      className="h-7 text-xs"
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={addVehicleMutation.isPending}
                      className="h-7 text-xs"
                    >
                      {addVehicleMutation.isPending ? 'Guardando...' : 'Guardar Vehículo'}
                    </Button>
                  </div>
                </form>
              )}

              {customer.fleet.length === 0 ? (
                <Card className="border-dashed border-border p-8 text-center text-muted-foreground">
                  <Car className="h-8 w-8 mx-auto mb-2 text-muted-foreground/40" />
                  <p className="text-xs font-medium">El cliente no tiene vehículos de flota registrados aún.</p>
                </Card>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {customer.fleet.map((v) => (
                    <Card key={v.id} className="border-border">
                      <CardContent className="p-3.5 flex items-start justify-between gap-3 text-xs">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-xs bg-muted px-2 py-0.5 rounded border border-border text-foreground">
                              {v.licensePlate}
                            </span>
                            <span className="font-semibold text-foreground">
                              {v.brand} {v.model}
                            </span>
                          </div>
                          <p className="text-[11px] text-muted-foreground">
                            Año: {v.year}
                            {v.engine ? ` · Motor: ${v.engine}` : ''}
                          </p>
                          {v.notes && <p className="text-[10px] text-muted-foreground">Obs: {v.notes}</p>}
                        </div>

                        <Car className="h-5 w-5 text-primary shrink-0 opacity-80" />
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            {/* Pestaña: Historial de Facturas */}
            <TabsContent value="invoices" className="space-y-3 mt-0">
              <div className="border border-border rounded-md overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-muted/40 border-b border-border text-muted-foreground">
                    <tr className="text-left font-medium">
                      <th className="py-2 px-3">No. Factura</th>
                      <th className="py-2 px-3">Fecha</th>
                      <th className="py-2 px-3">Vendedor</th>
                      <th className="py-2 px-3 text-right">Total</th>
                      <th className="py-2 px-3 text-right">Saldo</th>
                      <th className="py-2 px-3 text-center">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {isLoadingInvoices ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-muted-foreground">
                          Cargando historial de facturas...
                        </td>
                      </tr>
                    ) : invoices.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-muted-foreground">
                          No hay facturas registradas para este cliente.
                        </td>
                      </tr>
                    ) : (
                      invoices.map((inv) => (
                        <tr key={inv.id} className="hover:bg-muted/20">
                          <td className="py-2 px-3 font-mono font-bold text-foreground">
                            {inv.number}
                          </td>
                          <td className="py-2 px-3 text-muted-foreground whitespace-nowrap">
                            {formatDate(inv.issueDate)}
                          </td>
                          <td className="py-2 px-3 text-muted-foreground truncate max-w-[120px]">
                            {inv.sellerName}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums text-foreground">
                            {formatCOP(inv.total)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {inv.balance > 0 ? (
                              <span className="text-amber-600 font-bold">{formatCOP(inv.balance)}</span>
                            ) : (
                              <span className="text-emerald-600">$ 0</span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-center">
                            <Badge
                              variant="outline"
                              className={`text-[11px] ${
                                inv.status === 'PAID'
                                  ? 'border-emerald-500/40 text-emerald-600'
                                  : inv.status === 'CANCELLED'
                                  ? 'border-zinc-400 text-zinc-500 line-through'
                                  : 'border-amber-500/40 text-amber-600'
                              }`}
                            >
                              {INVOICE_STATUS_LABELS[inv.status]}
                            </Badge>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </TabsContent>

            {/* Pestaña: Notas Comerciales */}
            <TabsContent value="notes" className="space-y-4 mt-0">
              <form onSubmit={handleAddNoteSubmit} className="space-y-2">
                <Label htmlFor={noteTextInputId} className="text-xs font-semibold text-foreground">
                  Registrar Nota de Seguimiento o Acuerdo Comercial
                </Label>
                <div className="flex gap-2">
                  <Input
                    id={noteTextInputId}
                    placeholder="Ej. Se acordó pago parcial este viernes contra entrega de repuestos..."
                    value={newNoteText}
                    onChange={(e) => setNewNoteText(e.target.value)}
                    className="text-xs h-9 flex-1"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={addNoteMutation.isPending || !newNoteText.trim()}
                    className="h-9 text-xs gap-1"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {addNoteMutation.isPending ? 'Guardando...' : 'Agregar'}
                  </Button>
                </div>
              </form>

              {customer.internalNotes.length === 0 ? (
                <Card className="border-dashed border-border p-8 text-center text-muted-foreground">
                  <MessageSquare className="h-8 w-8 mx-auto mb-2 text-muted-foreground/40" />
                  <p className="text-xs font-medium">No hay notas de seguimiento registradas.</p>
                </Card>
              ) : (
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {customer.internalNotes.map((note) => (
                    <div
                      key={note.id}
                      className="p-3 rounded-md bg-muted/20 border border-border text-xs space-y-1"
                    >
                      <div className="flex justify-between items-center text-muted-foreground text-[11px]">
                        <span className="font-semibold text-foreground">{note.userName}</span>
                        <span>{formatDateTime(note.createdAt)}</span>
                      </div>
                      <p className="text-foreground leading-relaxed">{note.text}</p>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  )
}
