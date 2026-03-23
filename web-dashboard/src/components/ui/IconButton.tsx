import * as React from 'react'
import { cn } from '../../lib/cn'

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  active?: boolean
  size?: 'sm' | 'md'
}

export function IconButton({ className, active = false, size = 'md', ...props }: Props) {
  const sizes: Record<string, string> = {
    sm: 'h-8 w-8',
    md: 'h-9 w-9',
  }

  return (
    <button
      className={cn(
        'inline-flex items-center justify-center rounded-md border border-border',
        'bg-panel2 hover:bg-panel2/80 focus:outline-none focus:ring-2 focus:ring-accent/30',
        sizes[size],
        active && 'border-accent/30 bg-accent/15',
        className,
      )}
      {...props}
    />
  )
}

