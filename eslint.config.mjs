import designSystem from '@carbonid1/design-system/eslint'
import sharedConfig from '@carbonid1/eslint-config/nextjs'

const config = [
  ...sharedConfig,
  ...designSystem,
  { ignores: ['.next/**', '.claude/**', '.worktrees/**', 'out/**', 'Builds/**', 'next-env.d.ts'] },
]

export default config
