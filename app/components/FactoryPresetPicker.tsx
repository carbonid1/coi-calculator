'use client'

import { Select, Text } from '@carbonid1/design-system'

import { factoryPresets, getFactoryPreset, type FactoryPresetId } from '../db/factory-presets'

interface Props {
  selected: FactoryPresetId
  modified: boolean
  disabled?: boolean
  calculationStatus?: 'loading' | 'updating' | 'error' | 'ready'
  onChange: (id: FactoryPresetId) => void
}

const items = factoryPresets.map(preset => ({ value: preset.id, label: preset.name }))
const calculationLabels = {
  loading: 'Calculating plan…', updating: 'Calculating plan…', error: 'Calculation failed', ready: '',
}

export const FactoryPresetPicker = ({ selected, modified, disabled, onChange, calculationStatus = 'ready' }: Props) => (
  <div className="flex items-center gap-sm">
    <Select aria-label="Factory preset" value={modified ? '' : selected} options={items}
      disabled={disabled} size="small" className="w-40 sm:w-52" menuAlign="end"
      placeholder={selected === 'current' ? 'Modified setup' : `${getFactoryPreset(selected).name} · modified`}
      onValueChange={id => onChange(getFactoryPreset(id).id)} />
    <Text as="span" variant="caption" role="status" data-plan-calculation={calculationStatus} className="w-28">
      {calculationLabels[calculationStatus]}
    </Text>
  </div>
)
