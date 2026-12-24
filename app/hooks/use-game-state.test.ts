import { afterEach, expect, it, vi } from 'vitest'

import * as gameState from '../game-state'
import { createCacheTestModel } from '../test-fixtures/factory-calculation-cache'
import { getInitialRefreshAt, startSnapshotCache, withCachedSnapshot } from './use-game-state'

const cacheKey = 'coi-game-state-last-valid-v1'

const mockStorage = (cached: string | null) => {
  vi.useFakeTimers()
  const localStorage = {
    getItem: vi.fn(() => cached),
    setItem: vi.fn(),
    removeItem: vi.fn(),
  }

  vi.stubGlobal('window', { localStorage, setTimeout, clearTimeout })
  return localStorage
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('compares live snapshots without decoding storage and writes only changed content', () => {
  const { snapshot } = createCacheTestModel()
  const storage = mockStorage(JSON.stringify(snapshot))
  const normalize = vi.spyOn(gameState, 'normalizeGameStateSnapshot')

  startSnapshotCache(snapshot, vi.fn())
  expect(storage.getItem).not.toHaveBeenCalled()
  vi.runAllTimers()
  expect(storage.setItem).not.toHaveBeenCalled()

  const updated = { ...snapshot, sessionId: 'different-session' }

  startSnapshotCache(updated, vi.fn())
  vi.runAllTimers()
  expect(storage.setItem).toHaveBeenCalledExactlyOnceWith(cacheKey, JSON.stringify(updated))
  expect(normalize).not.toHaveBeenCalled()
})

it('persists a sync that beats the startup timer even if reading storage fails', () => {
  const { snapshot } = createCacheTestModel()
  const latest = { ...snapshot, saveId: 'new' }
  const storage = mockStorage(null)

  storage.getItem.mockImplementation(() => {
    throw new Error('Read failed')
  })
  const cache = startSnapshotCache(snapshot, vi.fn())

  cache.schedule(latest)
  vi.advanceTimersByTime(0)
  expect(storage.setItem).toHaveBeenCalledExactlyOnceWith(cacheKey, JSON.stringify(latest))
  vi.runAllTimers()
  expect(storage.setItem).toHaveBeenCalledTimes(1)
  expect(storage.removeItem).not.toHaveBeenCalled()
})

it('coalesces later writes and clears the older factory if a write fails', () => {
  const { snapshot } = createCacheTestModel()
  const storage = mockStorage(null)
  const cache = startSnapshotCache(snapshot, vi.fn())

  vi.advanceTimersByTime(0)
  expect(storage.setItem).toHaveBeenCalledExactlyOnceWith(cacheKey, JSON.stringify(snapshot))
  storage.setItem.mockImplementation(() => {
    throw new Error('Quota exceeded')
  })
  const latest = { ...snapshot, saveId: 'latest' }

  cache.schedule({ ...snapshot, saveId: 'intermediate' })
  cache.schedule(latest)
  expect(storage.setItem).toHaveBeenCalledTimes(1)
  vi.runAllTimers()
  expect(storage.setItem).toHaveBeenCalledTimes(2)
  expect(storage.setItem).toHaveBeenLastCalledWith(cacheKey, JSON.stringify(latest))
  expect(storage.removeItem).toHaveBeenCalledExactlyOnceWith(cacheKey)
})

it('cancels pending startup and idle writes on disposal', () => {
  const { snapshot } = createCacheTestModel()
  const storage = mockStorage(null)

  startSnapshotCache(snapshot, vi.fn()).dispose()
  const cache = startSnapshotCache(null, vi.fn())

  vi.runAllTimers()
  cache.schedule(snapshot)
  cache.dispose()
  vi.runAllTimers()
  expect(storage.setItem).not.toHaveBeenCalled()
})

it.each(['{', '{}'])('rejects an invalid offline fallback (%s)', cached => {
  mockStorage(cached)
  const restore = vi.fn()

  startSnapshotCache(null, restore)
  vi.runAllTimers()
  expect(restore).not.toHaveBeenCalled()
})

// Only identity fields matter to the swap; a full snapshot is megabytes.
const cachedFactory = (exportedAtUtc: string) => ({ exportedAtUtc, saveId: 'save-a' })
const serverResult = (status: 'loading' | 'available' | 'missing' | 'error', error: string | null) => ({
  error, exportedAtUtc: null, isFresh: false, revision: null, snapshot: null, source: 'none', status,
})

it('credits only a live snapshot still fresh at hydration', () => {
  vi.useFakeTimers()
  const capturedAt = Date.now()
  const exportedAtUtc = new Date(capturedAt).toISOString()
  const live = {
    ...serverResult('available', null),
    exportedAtUtc,
    snapshot: cachedFactory(exportedAtUtc),
    source: 'live',
    isFresh: true,
  }

  expect(getInitialRefreshAt(live)).toBe(capturedAt)
  expect(getInitialRefreshAt({ ...live, isFresh: false })).toBeUndefined()
  expect(getInitialRefreshAt({ ...live, source: 'cached' })).toBeUndefined()
  expect(getInitialRefreshAt({ ...live, snapshot: cachedFactory('invalid') })).toBeUndefined()
  vi.setSystemTime(capturedAt - 1)
  expect(getInitialRefreshAt(live)).toBeUndefined()
  vi.setSystemTime(capturedAt + 19_999)
  expect(getInitialRefreshAt(live)).toBe(capturedAt)
  vi.setSystemTime(capturedAt + 20_000)
  expect(getInitialRefreshAt(live)).toBeUndefined()
})

it.each(['missing', 'error'] as const)('keeps a %s status and its reason when the cached factory is shown', status => {
  const cached = cachedFactory('2026-08-31T10:00:00Z')

  expect(withCachedSnapshot(serverResult(status, 'Enable CoI Calculator Bridge in the loaded game.'), cached)).toEqual({
    error: 'Enable CoI Calculator Bridge in the loaded game.', exportedAtUtc: '2026-08-31T10:00:00Z',
    isFresh: false, revision: null, snapshot: cached, source: 'cached', status,
  })
})

it('shows the cached factory as loading when nothing has failed yet', () => {
  const cached = cachedFactory('2026-08-31T10:00:00Z')

  expect(withCachedSnapshot(serverResult('loading', null), cached)).toMatchObject({ error: null, source: 'cached', status: 'loading' })
})

it('never replaces live data with the cached factory', () => {
  const live = {
    ...serverResult('available', null), snapshot: cachedFactory('2026-08-31T10:00:05Z'), source: 'live', revision: 'r1',
  }

  expect(withCachedSnapshot(live, cachedFactory('2026-08-31T10:00:00Z'))).toBe(live)
})
