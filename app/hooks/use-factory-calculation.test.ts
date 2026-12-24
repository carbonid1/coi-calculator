import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

import { createCalculationScheduler } from '../helpers/factory-calculation/factory-calculation-scheduler'
import { createCacheTestModel } from '../test-fixtures/factory-calculation-cache'
import { calculateInWorker, useFactoryCalculation } from './use-factory-calculation'

const calculate = vi.hoisted(() => vi.fn(() => { throw new Error('Synchronous solve') }))

vi.mock('../helpers/factory-calculation/factory-calculation', () => ({ calculateFactoryCalculation: calculate }))

it('renders a stable startup state without solving or opening browser storage during SSR', () => {
  const Probe = () => {
    const { settled, failed } = useFactoryCalculation(createCacheTestModel(), 'code-a')

    expect(failed).toBe(false)
    return createElement('p', null, settled ? 'ready' : 'loading')
  }

  expect(renderToStaticMarkup(createElement(Probe))).toBe('<p>loading</p>')
  expect(calculate).not.toHaveBeenCalled()
})

it('pairs each reply with its active model and keeps the saved preview intact', async () => {
  const worker = Object.assign(new EventTarget(), {
    postMessage: vi.fn(),
    terminate: vi.fn(),
    onerror: null,
    onmessage: null,
    onmessageerror: null,
  })
  const reply = (data: unknown) => worker.dispatchEvent(new MessageEvent('message', { data }))
  const version = 'code-a'
  const model = createCacheTestModel()
  const saved = { model, revision: model.calculationRevision, version, calculation: {} }
  const first = { ...model, calculationRevision: 'first' }
  const next = { ...model, calculationRevision: 'next' }
  const onPreview = vi.fn()
  const onSettled = vi.fn()
  const { signal } = new AbortController()
  const scheduler = createCalculationScheduler({
    calculate: (revision, input: typeof model) =>
      calculateInWorker(worker, { model: input, revision, version }, onPreview, signal),
    onError: vi.fn(),
    onSettled,
  })

  scheduler.request('first', first)
  scheduler.request('next', next)
  expect(worker.postMessage).toHaveBeenCalledTimes(1)
  reply({ type: 'preview', revision: 'first', result: saved })
  reply({ type: 'settled', revision: 'next', calculation: { stale: true } })
  reply({ type: 'settled', revision: 'first', calculation: { first: true } })
  await Promise.resolve()

  expect(onPreview).toHaveBeenCalledExactlyOnceWith(saved)
  expect(onSettled).toHaveBeenCalledExactlyOnceWith('first', first, {
    revision: 'first',
    model: first,
    version,
    calculation: { first: true },
  })
  reply({ type: 'settled', revision: 'next', calculation: { next: true } })
  await Promise.resolve()
  expect(onSettled).toHaveBeenLastCalledWith('next', next, {
    revision: 'next',
    model: next,
    version,
    calculation: { next: true },
  })
})
