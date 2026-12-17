'use client'

import { Button, cn, Tooltip } from '@carbonid1/design-system'
import { type ReactNode, useId, useState } from 'react'

import { type ResourceId } from '../db/resources'
import { getProductIconUrl } from '../helpers/products/products'
import { useResourceNavigation } from './ResourceNavigation'
import { useProductState } from './ResourceProducts'

/** The same reveal behavior for an icon or an authored recipe configuration. */
export const ResourceTooltip = ({ label, detail, shape = 'text', children, onClick }: {
  label: string
  detail?: string
  shape?: 'icon' | 'text'
  children: ReactNode
  onClick?: () => void
}) => {
  const [open, setOpen] = useState(false)
  const triggerId = useId()
  const ariaLabel = detail ? `${label} · ${detail}` : label

  return (
    <Tooltip.Root open={open} onOpenChange={setOpen} triggerId={triggerId}>
      <Tooltip.Trigger id={triggerId} delay={400} closeOnClick={false}
        onClick={() => {
          if (onClick) {
            setOpen(false)
            onClick()
          } else {
            setOpen(true)
          }
        }}
        render={shape === 'icon'
          ? <Button type="button" variant="ghost" size="icon" className="rounded-md" aria-label={ariaLabel} />
          // Stock padding, pulled out so the label lines up with the text around it.
          : <Button type="button" variant="ghost" size="small" aria-label={ariaLabel}
              className="-mx-2.5 h-auto min-h-7 text-left whitespace-normal" />}>
        {children}
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner>
          <Tooltip.Popup className="max-w-[min(22rem,calc(100vw-1rem))] flex-col items-start gap-1 whitespace-normal [overflow-wrap:anywhere]">
            <span className="block font-medium">{label}</span>
            {detail && <span className="block whitespace-pre-line">{detail}</span>}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

/** Named tokens are inert by default for use inside links and menu items. */
export const ResourceToken = ({ resourceId, label, named = false, interactive = !named, detail, amount, layout = 'inline', onInspect }: {
  resourceId: ResourceId
  label?: string
  named?: boolean
  interactive?: boolean
  detail?: string
  amount?: ReactNode
  layout?: 'inline' | 'stacked'
  onInspect?: () => void
}) => {
  const inspectResource = useResourceNavigation()
  const { resources, products } = useProductState()
  const onClick = interactive ? onInspect ?? (inspectResource ? () => inspectResource(resourceId) : undefined) : undefined
  const [failedSource, setFailedSource] = useState<string>()
  const source = getProductIconUrl(resources[resourceId].productId, products?.sessionId)
  const name = label ?? resources[resourceId].name
  const showImage = source && source !== failedSource
  const showName = named || !showImage
  const stacked = layout === 'stacked' && named && amount != null
  const textColumn = showImage ? 'col-start-2' : 'col-start-1'
  // The game's icons have a fixed display size, including the loading state.
  const image = showImage && (
    <img src={source} alt="" width={24} height={24} className="size-6 shrink-0 object-contain"
      decoding="async" onError={() => setFailedSource(source)} />
  )
  const amountText = amount != null && (
    <span className={cn('font-mono text-sm font-normal tabular-nums whitespace-nowrap text-foreground', stacked && cn(textColumn, 'row-start-1 font-semibold'))}>{amount}</span>
  )

  if (!interactive || (!showImage && !detail && !onClick && amount == null)) {
    return (
      <span className={cn('inline-flex min-w-0 items-center gap-1.5 align-middle', stacked && cn('grid gap-x-2 gap-y-0', showImage ? 'grid-cols-[1.5rem_minmax(0,1fr)]' : 'grid-cols-1'))}>
        {image && <span className={cn('inline-flex shrink-0', stacked && 'row-span-2')}>{image}</span>}
        {showName && <span className={stacked ? cn(textColumn, 'row-start-2 min-w-0 text-xs wrap-break-word') : undefined}>{name}</span>}
        {amountText}
      </span>
    )
  }

  const trigger = (
    <ResourceTooltip label={name} detail={detail} onClick={onClick} shape={showName ? 'text' : 'icon'}>
      {image}
      {showName && name}
    </ResourceTooltip>
  )

  // The amount sits under the button, outside its hit target.
  return amount == null ? trigger : (
    <span className="inline-flex min-w-8 flex-col items-center align-middle">{trigger}{amountText}</span>
  )
}
