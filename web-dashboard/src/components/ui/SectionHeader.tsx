import * as React from 'react'
import { cn } from '../../lib/cn'

export function SectionHeader({
  title,
  subtitle,
  right,
  className,
}: {
  title: string
  subtitle?: string
  right?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex items-start justify-between gap-4', className)}>
      <div className="min-w-0">
        <div className="text-[13px] font-semibold">{title}</div>
        {subtitle ? <div className="mt-0.5 text-[12px] text-muted">{subtitle}</div> : null}
      </div>
      {right ? <div className="shrink-0">{right}</div> : null}
    </div>
  )
}

