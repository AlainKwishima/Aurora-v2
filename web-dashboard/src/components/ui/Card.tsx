import * as React from 'react'
import { cn } from '../../lib/cn'

type Variant = 'solid' | 'subtle' | 'inset'

export function Card({
  className,
  variant = 'solid',
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { variant?: Variant }) {
  const variants: Record<Variant, string> = {
    solid: 'bg-panel border-border shadow-panel',
    subtle: 'bg-panel/70 border-border/70',
    inset: 'bg-panel2 border-border',
  }
  return (
    <div
      className={cn(
        'rounded-lg border',
        variants[variant],
        className,
      )}
      {...props}
    />
  )
}

export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('px-4 py-3 border-b border-border', className)} {...props} />
  )
}

export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('text-[13px] font-semibold', className)} {...props} />
}

export function CardBody({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('px-4 py-4', className)} {...props} />
}
