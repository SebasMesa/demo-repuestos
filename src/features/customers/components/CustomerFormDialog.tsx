import { useState, useId } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/shared/components/ui/dialog'
import { Button } from '@/shared/components/ui/button'
import { Input } from '@/shared/components/ui/input'
import { Label } from '@/shared/components/ui/label'
import {
  useCreateCustomer,
  useUpdateCustomer,
} from '@/features/customers/hooks/useCustomers'
import { CUSTOMER_SEGMENT_LABELS, DEMO_COMPANY, PRICE_TIER_LABELS } from '@/domain'
import type { Customer, CreateCustomerInput, CustomerSegment } from '@/data/schema/customer'
import { User, Building2 } from 'lucide-react'

interface CustomerFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  customerToEdit?: Customer | null
}

export function CustomerFormDialog({
  open,
  onOpenChange,
  customerToEdit,
}: CustomerFormDialogProps) {
  const createMutation = useCreateCustomer()
  const updateMutation = useUpdateCustomer()

  const [formData, setFormData] = useState<CreateCustomerInput>({
    docNumber: '',
    docType: 'NIT',
    name: '',
    contactPerson: '',
    email: '',
    phone: '',
    city: DEMO_COMPANY.city,
    address: '',
    segment: 'WORKSHOP',
    priceTier: 'WHOLESALE',
    creditLimit: 5000000,
    creditGraceDays: 30,
    discountPercentage: 5,
  })

  // Accessibility unique IDs
  const cDocTypeId = useId()
  const cDocNumId = useId()
  const cNameId = useId()
  const cContactId = useId()
  const cPhoneId = useId()
  const cEmailId = useId()
  const cCityId = useId()
  const cAddressId = useId()
  const cSegmentId = useId()
  const cPriceTierId = useId()
  const cCreditLimitId = useId()
  const cCreditGraceDaysId = useId()
  const cDiscountPctId = useId()

  const formKey = `${open ? 'open' : 'closed'}::${customerToEdit?.id ?? 'new'}`
  const [prevFormKey, setPrevFormKey] = useState(formKey)

  if (prevFormKey !== formKey) {
    setPrevFormKey(formKey)
    if (customerToEdit) {
      setFormData({
        docNumber: customerToEdit.docNumber,
        docType: customerToEdit.docType,
        name: customerToEdit.name,
        contactPerson: customerToEdit.contactPerson || '',
        email: customerToEdit.email,
        phone: customerToEdit.phone,
        city: customerToEdit.city,
        address: customerToEdit.address,
        segment: customerToEdit.segment,
        priceTier: customerToEdit.priceTier,
        creditLimit: customerToEdit.creditLimit,
        creditGraceDays: customerToEdit.creditGraceDays,
        discountPercentage: customerToEdit.discountPercentage,
      })
    } else {
      setFormData({
        docNumber: '',
        docType: 'NIT',
        name: '',
        contactPerson: '',
        email: '',
        phone: '',
        city: DEMO_COMPANY.city,
        address: '',
        segment: 'WORKSHOP',
        priceTier: 'WHOLESALE',
        creditLimit: 5000000,
        creditGraceDays: 30,
        discountPercentage: 5,
      })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      if (customerToEdit) {
        await updateMutation.mutateAsync({
          id: customerToEdit.id,
          data: formData,
        })
      } else {
        await createMutation.mutateAsync(formData)
      }
      onOpenChange(false)
    } catch {
      // Manejado en hook
    }
  }

  const isPending = createMutation.isPending || updateMutation.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="p-4 border-b border-border bg-muted/20">
          <DialogTitle className="text-base font-bold flex items-center gap-2">
            {customerToEdit ? (
              <>
                <User className="h-5 w-5 text-primary" />
                Editar Ficha del Cliente
              </>
            ) : (
              <>
                <Building2 className="h-5 w-5 text-primary" />
                Registrar Nuevo Cliente en CRM
              </>
            )}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="p-4 flex-1 overflow-y-auto space-y-3.5 text-xs">
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <Label htmlFor={cDocTypeId} className="text-xs">Tipo Doc.</Label>
              <select
                id={cDocTypeId}
                value={formData.docType}
                onChange={(e) =>
                  setFormData({ ...formData, docType: e.target.value as 'NIT' | 'CC' | 'CE' })
                }
                className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="NIT">NIT</option>
                <option value="CC">Cédula (CC)</option>
                <option value="CE">Cédula Ext. (CE)</option>
              </select>
            </div>

            <div className="col-span-2 space-y-1">
              <Label htmlFor={cDocNumId} className="text-xs">Número de Documento</Label>
              <Input
                id={cDocNumId}
                placeholder="Ej. 000.000.099-0"
                value={formData.docNumber}
                onChange={(e) => setFormData({ ...formData, docNumber: e.target.value })}
                required
                className="text-xs font-mono"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label htmlFor={cNameId} className="text-xs">Razón Social o Nombre Completo</Label>
            <Input
              id={cNameId}
              placeholder="Ej. Taller Ejemplo"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              className="text-xs"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <Label htmlFor={cContactId} className="text-xs">Contacto / Asesor</Label>
              <Input
                id={cContactId}
                placeholder="Ej. Contacto de ejemplo"
                value={formData.contactPerson || ''}
                onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                className="text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={cPhoneId} className="text-xs">Teléfono / WhatsApp</Label>
              <Input
                id={cPhoneId}
                placeholder="300 000 0099"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                required
                className="text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={cEmailId} className="text-xs">Correo Electrónico</Label>
              <Input
                id={cEmailId}
                type="email"
                placeholder="cliente@example.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor={cCityId} className="text-xs">Ciudad</Label>
              <Input
                id={cCityId}
                placeholder={DEMO_COMPANY.city}
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                className="text-xs"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={cAddressId} className="text-xs">Dirección</Label>
              <Input
                id={cAddressId}
                placeholder={DEMO_COMPANY.address}
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className="text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border">
            <div className="space-y-1">
              <Label htmlFor={cSegmentId} className="text-xs">Segmento Comercial</Label>
              <select
                id={cSegmentId}
                value={formData.segment}
                onChange={(e) =>
                  setFormData({ ...formData, segment: e.target.value as CustomerSegment })
                }
                className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="WORKSHOP">{CUSTOMER_SEGMENT_LABELS.WORKSHOP}</option>
                <option value="CONTRACTOR">{CUSTOMER_SEGMENT_LABELS.CONTRACTOR}</option>
                <option value="INDUSTRIAL">{CUSTOMER_SEGMENT_LABELS.INDUSTRIAL}</option>
                <option value="RETAIL">{CUSTOMER_SEGMENT_LABELS.RETAIL}</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor={cPriceTierId} className="text-xs">Lista de precios base</Label>
              <select
                id={cPriceTierId}
                value={formData.priceTier}
                onChange={(e) =>
                  setFormData({ ...formData, priceTier: e.target.value as 'PUBLIC' | 'WHOLESALE' })
                }
                className="w-full h-9 rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="WHOLESALE">{PRICE_TIER_LABELS.WHOLESALE}</option>
                <option value="PUBLIC">{PRICE_TIER_LABELS.PUBLIC}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1">
            <div className="space-y-1">
              <Label htmlFor={cCreditLimitId} className="text-xs">Cupo de Crédito ($ COP)</Label>
              <Input
                id={cCreditLimitId}
                type="number"
                min={0}
                value={formData.creditLimit || ''}
                onChange={(e) => setFormData({ ...formData, creditLimit: Number(e.target.value) })}
                className="text-xs font-mono"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor={cCreditGraceDaysId} className="text-xs">Plazo Pago (Días)</Label>
              <Input
                id={cCreditGraceDaysId}
                type="number"
                min={0}
                value={formData.creditGraceDays || ''}
                onChange={(e) =>
                  setFormData({ ...formData, creditGraceDays: Number(e.target.value) })
                }
                className="text-xs font-mono"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor={cDiscountPctId} className="text-xs">Descuento Habitual (%)</Label>
              <Input
                id={cDiscountPctId}
                type="number"
                min={0}
                max={100}
                value={formData.discountPercentage || ''}
                onChange={(e) =>
                  setFormData({ ...formData, discountPercentage: Number(e.target.value) })
                }
                className="text-xs font-mono"
              />
            </div>
          </div>

          <DialogFooter className="pt-3 border-t border-border">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Cancelar
            </Button>
            <Button type="submit" size="sm" disabled={isPending}>
              {isPending
                ? 'Guardando...'
                : customerToEdit
                ? 'Actualizar Cliente'
                : 'Crear Cliente'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
