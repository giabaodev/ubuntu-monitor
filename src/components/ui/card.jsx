import { cn } from '@/lib/utils'

export function Card({ className, ...props }) {
  return <section className={cn('rounded-xl border border-border bg-card text-card-foreground', className)} {...props} />
}

export function CardHeader({ className, ...props }) {
  return <div className={cn('flex flex-col gap-1.5 px-5 pt-5', className)} {...props} />
}

export function CardTitle({ className, ...props }) {
  return <h2 className={cn('font-semibold leading-none', className)} {...props} />
}

export function CardContent({ className, ...props }) {
  return <div className={cn('px-5 pb-5', className)} {...props} />
}
