import * as React from 'react'
import { cn } from '../../lib/cn'

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md'
}

export function Button({ className, variant = 'secondary', size = 'md', ...props }: Props) {
  const base =
    'inline-flex items-center justify-center rounded-md border border-border px-3 py-2 text-[13px] font-medium ' +
    'text-text bg-panel2 hover:bg-panel2/80 focus:outline-none focus:ring-2 focus:ring-accent/30 disabled:opacity-50 disabled:pointer-events-none'

  const variants: Record<string, string> = {
    primary: 'bg-accent/15 border-accent/30 hover:bg-accent/20',
    secondary: '',
    ghost: 'bg-transparent border-transparent hover:border-border hover:bg-panel2/40',
    danger: 'bg-red/15 border-red/30 hover:bg-red/20',
  }

  const sizes: Record<string, string> = {
    sm: 'h-8 px-2.5',
    md: 'h-9',
  }

  return (
    <button className={cn(base, variants[variant], sizes[size], className)} {...props} />
  )
}

