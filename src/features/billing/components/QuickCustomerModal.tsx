import { useForm } from 'react-hook-form'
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/components/ui/select'
import { useCreateCustomer } from '@/features/customers/hooks/useCustomers'
import { CUSTOMER_SEGMENT_LABELS, PRICE_TIER_LABELS } from '@/domain'
import type { Customer, CustomerSegment } from '@/data/schema/customer'
import { UserPlus } from 'lucide-react'

interface QuickCustomerModalProps {
  open: boolean
  onClose: () => void
  onCustomerCreated: (customer: Customer) => void
}

interface QuickCustomerForm {
  docNumber: string
  docType: 'NIT' | 'CC' | 'CE'
  name: string
  phone: string
  email: string
  city: string
  address: string
  segment: CustomerSegment
  priceTier: 'PUBLIC' | 'WHOLESALE'
}

export function QuickCustomerModal({
  open,
  onClose,
  onCustomerCreated,
}: QuickCustomerModalProps) {
  const createCustomerMutation = useCreateCustomer()

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { isSubmitting },
  } = useForm<QuickCustomerForm>({
    defaultValues: {
      docNumber: '',
      docType: 'NIT',
      name: '',
      phone: '',
      email: '',
      city: 'Ciudad de Ejemplo',
      address: '',
      segment: 'WORKSHOP',
      priceTier: 'WHOLESALE',
    },
  })

  const onSubmit = async (data: QuickCustomerForm) => {
    try {
      const created = await createCustomerMutation.mutateAsync({
        docNumber: data.docNumber.trim(),
        docType: data.docType,
        name: data.name.trim(),
        phone: data.phone.trim(),
        email: data.email.trim() || 'cliente@example.com',
        city: data.city,
        address: data.address.trim() || 'Sin dirección',
        segment: data.segment,
        priceTier: data.priceTier,
        creditLimit: data.segment === 'WORKSHOP' ? 5000000 : 0,
        creditGraceDays: 30,
      })
      reset()
      onCustomerCreated(created)
      onClose()
    } catch {
      // Error manejado en hook
    }
  }

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2 text-primary">
            <UserPlus className="h-5 w-5" />
            <DialogTitle>Creación Rápida de Cliente</DialogTitle>
          </div>
          <DialogDescription>
            Registra los datos del cliente sin salir de la venta actual.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3 pt-2">
          <div className="grid grid-cols-3 gap-2">
            <div>
              <Label htmlFor="docType" className="text-xs">Tipo Doc.</Label>
              <Select
                defaultValue="NIT"
                onValueChange={(val) => setValue('docType', val as QuickCustomerForm['docType'])}
              >
                <SelectTrigger id="docType" className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NIT">NIT</SelectItem>
                  <SelectItem value="CC">Cédula (CC)</SelectItem>
                  <SelectItem value="CE">Cédula Ext. (CE)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="col-span-2">
              <Label htmlFor="docNumber" className="text-xs">Número de Documento</Label>
              <Input
                id="docNumber"
                placeholder="Ej. 000.000.099-0"
                required
                {...register('docNumber')}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="name" className="text-xs">Nombre Completo o Razón Social</Label>
            <Input
              id="name"
              placeholder="Ej. Taller Ejemplo S.A.S."
              required
              {...register('name')}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor="phone" className="text-xs">Teléfono / WhatsApp</Label>
              <Input id="phone" placeholder="300 000 0099" required {...register('phone')} />
            </div>
            <div>
              <Label htmlFor="email" className="text-xs">Correo Electrónico</Label>
              <Input id="email" type="email" placeholder="contacto@example.com" {...register('email')} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor="segment" className="text-xs">Segmento Comercial</Label>
              <Select
                defaultValue="WORKSHOP"
                onValueChange={(val) => setValue('segment', val as QuickCustomerForm['segment'])}
              >
                <SelectTrigger id="segment" className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="WORKSHOP">{CUSTOMER_SEGMENT_LABELS.WORKSHOP}</SelectItem>
                  <SelectItem value="CONTRACTOR">{CUSTOMER_SEGMENT_LABELS.CONTRACTOR}</SelectItem>
                  <SelectItem value="INDUSTRIAL">{CUSTOMER_SEGMENT_LABELS.INDUSTRIAL}</SelectItem>
                  <SelectItem value="RETAIL">{CUSTOMER_SEGMENT_LABELS.RETAIL}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="priceTier" className="text-xs">Lista de precios</Label>
              <Select
                defaultValue="WHOLESALE"
                onValueChange={(val) => setValue('priceTier', val as QuickCustomerForm['priceTier'])}
              >
                <SelectTrigger id="priceTier" className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="WHOLESALE">{PRICE_TIER_LABELS.WHOLESALE}</SelectItem>
                  <SelectItem value="PUBLIC">{PRICE_TIER_LABELS.PUBLIC}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Guardando...' : 'Asignar y Guardar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
