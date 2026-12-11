import { cn } from '@/lib/utils'

export function Button({ className, ...props }) {
  return <button type="button" className={cn('inline-flex h-9 items-center justify-center gap-2 rounded-md border border-border px-3 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50', className)} {...props} />
}
