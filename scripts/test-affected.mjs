import { execFileSync } from 'node:child_process'
import { startVitest } from 'vitest/node'

// Vitest --changed can mistake a failed Git command for an empty diff.
const paths = (...args) =>
  execFileSync('git', [...args, '-z'], { encoding: 'utf8' })
    .split('\0')
    .filter(Boolean)

const changed = new Set([
  ...paths('diff', '--name-only', '--no-renames', 'main...HEAD'),
  ...paths('diff', '--name-only', '--no-renames', '--cached'),
  ...paths('ls-files', '--modified', '--others', '--exclude-standard'),
])

// These inputs are read from disk, outside Vitest's import graph.
if (changed.has('tests/fixtures/factory.json.gz')) {
  changed.add('app/test-fixtures/recorded-game-data.ts')
  changed.add('tests/processing-chains.smoke.test.ts')
  changed.add('tests/factory.smoke.test.ts')
}
if (changed.has('tests/fixtures/factory-baseline.json')) changed.add('tests/factory.smoke.test.ts')

const shared = [
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'tsconfig.json',
  'vitest.config.ts',
]
const runAll = shared.some(file => changed.has(file))

await startVitest('test', [], {
  run: true,
  reporters: ['default'],
  related: runAll ? undefined : [...changed],
  passWithNoTests: !runAll,
})
