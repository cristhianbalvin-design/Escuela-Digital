import type { HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-card border border-border bg-surface min-w-0 p-4 shadow-sm sm:p-6',
        className,
      )}
      {...props}
    />
  )
}

