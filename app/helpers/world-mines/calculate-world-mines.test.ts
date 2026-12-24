import { describe, expect, it } from 'vitest'

import { createWorldMine, createWorldRoute, createWorldState } from '../../test-fixtures/world-mines'
import { calculateWorldMines, getWorldShippingStatus } from './calculate-world-mines'

const noFuel = { state: 'NotEnoughFuel', fuelQuantity: 0 }

describe('world-mine shipping status', () => {
  it('ignores paused ships and accepts a Unity-fueled ship even with no cargo available', () => {
    const world = createWorldState(createWorldMine({ outputPerCycle: 0 }))
    const sibling = createWorldRoute(1, 200)
    const status = () => getWorldShippingStatus(calculateWorldMines(world).routes, 'sulfur')

    world.routes[0]!.operation.dockBlocked = true
    world.routes.push(sibling)
    sibling.ship!.running = false
    expect(status()).toBe('CannotLeave')
    sibling.ship!.running = true
    Object.assign(sibling.operation.ship!, noFuel)
    expect(status()).toBe('Blocked')
    sibling.operation.ship!.canUseUnityForFuel = true
    expect(status()).toBe('Running')
  })

  it('requires pickup capacity for the selected product on a mixed ship', () => {
    const route = createWorldRoute(2)
    const world = createWorldState(createWorldMine(), route)
    const coal = createWorldMine({
      entityId: 2,
      product: { productId: 'Product_Coal', name: 'Coal' },
    })

    world.mines.push(coal)
    route.modules[0]!.running = false
    route.modules[1]!.selectedProduct = coal.product
    const { routes } = calculateWorldMines(world)

    expect(getWorldShippingStatus(routes, 'sulfur')).toBe('NoCargoCapacity')
    expect(getWorldShippingStatus(routes, 'coal')).toBe('Running')
  })
})

describe('world-mine delivery', () => {
  it('follows actual production and shared shipping fuel without demand-capping imports', () => {
    const result = calculateWorldMines(createWorldState())

    expect(result.supplies.sulfur).toBeCloseTo(432)
    expect(result.fuelDemands.hydrogen).toBeCloseTo(432 / 9600 * 800)
    expect(result.workers).toBe(96 + 64 + 20)
    expect(result.mineUnityPerCycle).toBe(1.6)
  })
  it('does not assume mine count, level, product, module count, or fuel type', () => {
    const mine = createWorldMine({ product: { productId: 'Product_Water', name: 'Water' }, outputPerCycle: 75, capacityPerCycle: 75, workers: 7, workersNeeded: 7 })
    const route = createWorldRoute(3)

    route.ship!.fuelProduct = { productId: 'Product_Diesel', name: 'Diesel' }
    route.modules.forEach(module => { module.selectedProduct = mine.product })
    const result = calculateWorldMines(createWorldState(mine, route))

    expect(result.supplies).toEqual({ water: 75 })
    expect(result.fuelDemands).toEqual({ diesel: 75 / 3600 * 800 })
    expect(result.workers).toBe(7 + 24 + 20)
  })
  it('keeps offshore stock finite during an eight-module burst', () => {
    const mine = createWorldMine({ bufferQuantity: 19000 })
    const route = createWorldRoute()

    route.operation.ship!.availableCargo[0]!.quantity = 19000
    const result = calculateWorldMines(createWorldState(mine, route))

    expect(result.supplies.sulfur).toBeCloseTo(2400)
    expect(result.sustainedSupplies.sulfur).toBeCloseTo(432)
    expect(result.routes[0]!.burstCyclesRemaining).toBeCloseTo(19000 / (2400 - 432))
    expect(result.fuelDemands.hydrogen).toBeCloseTo(200)
  })
  it('stops recurring imports independently from mine production', () => {
    const world = createWorldState()

    world.routes[0]!.ship!.running = false
    const result = calculateWorldMines(world)

    expect(result.supplies).toEqual({})
    expect(result.fuelDemands.hydrogen).toBe(0)
    expect(result.mineUnityPerCycle).toBe(1.6)
    expect(result.workers).toBe(180) // Assigned counts are authoritative, including enabled shore modules.
  })
  it('reserves whole pickups from a shared paused mine without duplicating stock or fuel', () => {
    const mine = createWorldMine({
      running: false,
      state: 'Paused',
      outputPerCycle: 0,
      bufferQuantity: 19000,
      workers: 0,
      unityPerCycle: 0,
    })
    const first = createWorldRoute()
    const second = createWorldRoute(8, 200)
    const world = createWorldState(mine, first)

    first.operation.ship!.availableCargo[0]!.quantity = 19000
    second.operation.ship!.availableCargo[0]!.quantity = 19000
    for (const routes of [[first], [first, second], [second, first]]) {
      const result = calculateWorldMines({ ...world, routes })

      expect(result.supplies.sulfur).toBe(2400)
      expect(result.sustainedSupplies.sulfur).toBe(0)
      expect(result.fuelDemands.hydrogen).toBe(200)
      const departing = result.routes.find(route => route.delivered.sulfur === 2400)

      expect(departing?.route.depotEntityId).toBe(first.depotEntityId)
      expect(departing?.burstCyclesRemaining).toBeCloseTo(19000 / 2400)
    }

    world.routes.push(second)
    mine.bufferQuantity = 19200
    mine.bufferCapacity = 19200
    for (const route of world.routes) {
      Object.assign(route.operation.ship!.availableCargo[0]!, { quantity: 19200, capacity: 19200 })
    }
    const both = calculateWorldMines(world)

    expect(both.supplies.sulfur).toBe(4800)
    expect(both.fuelDemands.hydrogen).toBe(400)
    expect(both.routes.map(route => route.burstCyclesRemaining)).toEqual([4, 4])

    Object.assign(first.operation.ship!, noFuel)
    const missing = calculateWorldMines(world)

    expect(missing.supplies.sulfur).toBe(2400)
    expect(missing.fuelDemands.hydrogen).toBe(400)
    expect(missing.routes[1]!.burstCyclesRemaining).toBe(8)
  })
  it('preserves cargo already aboard when the ship is paused', () => {
    const world = createWorldState()

    world.routes[0]!.ship!.running = false
    world.routes[0]!.operation.modules[0]!.onboardQuantity = 1200
    const result = calculateWorldMines(world)

    expect(result.routes[0]!.onboard.sulfur).toBe(1200)
    expect(result.supplies).toEqual({})
  })
  it('shares production and buffers between depots instead of duplicating them', () => {
    const world = createWorldState()

    world.routes.push(createWorldRoute(4, 200))
    expect(calculateWorldMines(world).supplies.sulfur).toBeCloseTo(432)
  })
  it('does not invent first-voyage timing', () => {
    const world = createWorldState()

    world.routes[0]!.ship!.journeyDurationSeconds = null
    const result = calculateWorldMines(world)

    expect(result.supplies).toEqual({})
    expect(result.fuelComplete).toBe(false)
    expect(result.routes[0]!.fuelPerCycle).toBeNull()
  })
  it('charges one voyage for a manual partial pickup alongside a full load', () => {
    const mine = createWorldMine({
      running: false,
      state: 'Paused',
      outputPerCycle: 0,
      bufferQuantity: 11000,
    })
    const world = createWorldState(mine)
    const manual = world.routes[0]!.operation.ship!
    const second = createWorldRoute(8, 200)

    manual.availableCargo[0]!.quantity = 500
    expect(calculateWorldMines(world).supplies.sulfur).toBe(0)
    manual.departureRequested = true
    second.operation.ship!.availableCargo[0]!.quantity = 11000
    world.routes.push(second)
    const result = calculateWorldMines(world)

    expect(result.supplies.sulfur).toBe(2400 + 125)
    expect(result.fuelDemands.hydrogen).toBe(400)
    expect(result.routes[0]!.burstCyclesRemaining).toBe(4)
    expect(result.routes[1]!.burstCyclesRemaining).toBeCloseTo(10500 / 2400)
  })
  it('uses a smaller enabled mine buffer to size recurring pickups', () => {
    const world = createWorldState(createWorldMine({ bufferCapacity: 1000, outputPerCycle: 250, capacityPerCycle: 250 }), createWorldRoute(1))
    const result = calculateWorldMines(world)

    expect(result.supplies.sulfur).toBe(250)
    expect(result.fuelDemands.hydrogen).toBe(200)
  })
  it('shares one voyage between mixed resources, including a partial second product', () => {
    const world = createWorldState(createWorldMine({ bufferQuantity: 9600 }))
    const water = createWorldMine({ entityId: 2, product: { productId: 'Product_Water', name: 'Water' }, outputPerCycle: 25, capacityPerCycle: 25, bufferQuantity: 100 })

    world.mines.push(water)
    world.routes[0]!.modules.slice(4).forEach(module => { module.selectedProduct = water.product })
    world.routes[0]!.operation.ship!.availableCargo = [
      { product: world.mines[0]!.product, quantity: 9600, capacity: 19000 },
      { product: water.product, quantity: 100, capacity: 19000 },
    ]
    const blocked = createWorldRoute(8, 200)

    Object.assign(blocked.operation.ship!, noFuel)
    blocked.operation.ship!.availableCargo[0]!.quantity = 9600
    world.routes.push(blocked)
    const result = calculateWorldMines(world)

    expect(result.supplies.sulfur).toBe(1200)
    expect(result.supplies.water).toBe(50)
    expect(result.fuelDemands.hydrogen).toBe(200)
  })
  it('preserves feasible mixed voyages regardless of module order', () => {
    const paused = { running: false, state: 'Paused', outputPerCycle: 0 }
    const world = createWorldState(createWorldMine({ ...paused, bufferQuantity: 8400 }))
    const water = { productId: 'Product_Water', name: 'Water' }
    const coal = { productId: 'Product_Coal', name: 'Coal' }
    const slow = world.routes[0]!

    world.mines.push(
      createWorldMine({ ...paused, entityId: 2, product: water, bufferQuantity: 1200 }),
      createWorldMine({ ...paused, entityId: 3, product: coal, bufferQuantity: 8400 }),
    )
    slow.ship!.journeyDurationSeconds = 420
    slow.modules[7]!.selectedProduct = water
    for (const depot of [200, 300]) {
      const route = createWorldRoute(8, depot)

      for (const slot of route.modules.slice(1)) slot.selectedProduct = coal
      world.routes.push(route)
    }
    for (const route of world.routes) {
      route.operation.ship!.availableCargo = world.mines.map(mine => ({
        product: mine.product,
        quantity: mine.bufferQuantity,
        capacity: mine.bufferCapacity,
      }))
    }
    const full = calculateWorldMines(world)

    expect(full.fuelDemands.hydrogen).toBe(500)
    slow.modules.reverse()
    expect(calculateWorldMines(world).supplies).toEqual(full.supplies)
  })
  it('charges missing fuel only for cargo that working ships cannot carry', () => {
    const world = createWorldState()

    Object.assign(world.routes[0]!.operation.ship!, noFuel)
    world.routes.push(createWorldRoute(8, 200))
    const covered = calculateWorldMines(world)

    expect(covered.sustainedSupplies.sulfur).toBe(432)
    expect(covered.routes[0]).toMatchObject({ status: 'NotEnoughFuel', fuelPerCycle: 0 })
    expect(covered.routes[1]!.delivered.sulfur).toBe(432)
    expect(covered.fuelDemands.hydrogen).toBe(36)

    Object.assign(world.routes[1]!.operation.ship!, noFuel)
    for (const routes of [world.routes, world.routes.slice(0, 1)]) {
      const result = calculateWorldMines({ ...world, routes })

      expect(result.supplies).toEqual({})
      expect(result.sustainedSupplies).toEqual({})
      expect(result.fuelDemands.hydrogen).toBe(36)
    }
  })
  it('does not charge both full fuel and Unity for a fuel shortfall', () => {
    const world = createWorldState()

    Object.assign(world.routes[0]!.operation.ship!, {
      state: 'NotEnoughFuel',
      fuelQuantity: 400,
      canUseUnityForFuel: true,
      unityPerTrip: 3,
    })
    const result = calculateWorldMines(world)

    expect(result.supplies.sulfur).toBe(432)
    expect(result.fuelDemands.hydrogen).toBe(18)
    expect(result.routes[0]!.unityPerCycle).toBeCloseTo(432 / 9600 * 3)
  })
  it('stops further pickups when the ship cannot unload into a full shore buffer', () => {
    const world = createWorldState()

    Object.assign(world.routes[0]!.operation.modules[0]!, { onboardQuantity: 1200, shoreQuantity: 1600, shoreFreeCapacity: 0 })
    const result = calculateWorldMines(world)

    expect(result.routes[0]!.status).toBe('ShoreStorageFull')
    expect(result.supplies).toEqual({})
    expect(result.routes[0]!.onboard.sulfur).toBe(1200)
  })
  it('marks missing trip fuel unavailable instead of crediting zero-cost imports', () => {
    const world = createWorldState()

    world.routes[0]!.ship!.fuelPerTrip = null
    const result = calculateWorldMines(world)

    expect(result.fuelComplete).toBe(false)
    expect(result.supplies).toEqual({})
  })
  it.each(['NotEnoughWorkers', 'NotEnoughUnity', 'ResourceDepleted', 'Paused'])('does not produce from a %s mine', state => {
    const result = calculateWorldMines(createWorldState(createWorldMine({ state, outputPerCycle: 0 })))

    expect(result.supplies.sulfur ?? 0).toBe(0)
  })
})
