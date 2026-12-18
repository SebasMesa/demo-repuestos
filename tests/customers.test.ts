import { describe, it, expect } from 'vitest'
import { customerRepository } from '../src/data/repositories'

describe('Fase 5 — CRM de Clientes, Flotillas y Cartera', () => {
  it('debe listar clientes y permitir filtrar por segmento comercial', async () => {
    const all = await customerRepository.getAll()
    expect(all.length).toBeGreaterThanOrEqual(10)

    const workshops = await customerRepository.getAll({ segment: 'WORKSHOP' })
    expect(workshops.length).toBeGreaterThan(0)
    workshops.forEach((w) => {
      expect(w.segment).toBe('WORKSHOP')
    })
  })

  it('debe filtrar clientes con saldo pendiente de pago (cartera activa)', async () => {
    const debtCustomers = await customerRepository.getAll({ hasDebt: true })
    expect(debtCustomers.length).toBeGreaterThan(0)
    debtCustomers.forEach((c) => {
      expect(c.usedCredit).toBeGreaterThan(0)
    })
  })

  it('debe agregar un vehículo de maquinaria pesada o automotriz a la flota del cliente', async () => {
    const customers = await customerRepository.getAll()
    const targetCustomer = customers[0]!
    const initialFleetCount = targetCustomer.fleet.length

    const updated = await customerRepository.addFleetVehicle(targetCustomer.id, {
      licensePlate: 'DEM-999',
      brand: 'Toyota',
      model: 'Hilux 2.8 Turbo Diesel',
      year: 2024,
      engine: '1GD-FTV',
      notes: 'Vehículo de ejemplo',
    })

    expect(updated.fleet.length).toBe(initialFleetCount + 1)
    const added = updated.fleet.find((f) => f.licensePlate === 'DEM-999')
    expect(added).toBeDefined()
    expect(added?.brand).toBe('Toyota')
    expect(added?.model).toBe('Hilux 2.8 Turbo Diesel')
  })

  it('debe registrar notas internas de seguimiento comercial en la bitácora', async () => {
    const customers = await customerRepository.getAll()
    const targetCustomer = customers[0]!

    const updated = await customerRepository.addNote(
      targetCustomer.id,
      'Se concertó visita técnica para cotizar repuestos de flotilla',
      'usr_seller_01',
      'Vendedor de la demo'
    )

    expect(updated.internalNotes.length).toBeGreaterThan(0)
    const latestNote = updated.internalNotes[0]!
    expect(latestNote.text).toContain('Se concertó visita técnica')
    expect(latestNote.userName).toBe('Vendedor de la demo')
  })

  it('debe actualizar los datos de contacto y cupo de crédito del cliente', async () => {
    const customers = await customerRepository.getAll()
    const targetCustomer = customers[0]!

    const updated = await customerRepository.update(targetCustomer.id, {
      creditLimit: 35000000,
      phone: '300 000 0999',
    })

    expect(updated.creditLimit).toBe(35000000)
    expect(updated.phone).toBe('300 000 0999')
  })
})
