import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export const buttonVariants = cva(
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-semibold transition-[background,color,box-shadow,transform] duration-150 disabled:pointer-events-none disabled:opacity-50 active:translate-y-px [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-brand text-white shadow-[inset_0_1px_0_rgba(255,255,255,.22),0_8px_18px_-10px_rgba(0,82,204,.8)] hover:bg-brand-600',
        secondary: 'border border-line bg-white text-ink hover:border-line-2 hover:bg-sky/40',
        soft: 'bg-sky text-royal hover:bg-sky-2',
        ghost: 'text-ink-2 hover:bg-sky/60 hover:text-ink',
        danger: 'bg-must text-white hover:bg-[#a8172f]',
        'danger-soft': 'bg-must-bg text-must hover:bg-[#fbd9df]',
        leaf: 'bg-leaf text-white hover:bg-[#256b4c]',
        navy: 'bg-navy text-white hover:bg-navy-900',
        link: 'h-auto px-0 text-brand underline-offset-4 hover:underline',
      },
      size: {
        sm: 'h-8 rounded-chip px-3 text-[13px]',
        md: 'h-10 rounded-item px-4 text-sm',
        lg: 'h-12 rounded-item px-5 text-[15px]',
        icon: 'size-9 rounded-item',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)

type Variants = VariantProps<typeof buttonVariants>

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, Variants {
  loading?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, loading, disabled, children, type = 'button', ...rest },
  ref,
) {
  return (
    <button ref={ref} type={type} className={cn(buttonVariants({ variant, size }), className)} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? <Loader2 className="animate-spin" aria-hidden /> : null}
      {children}
    </button>
  )
})

/** A router link styled as a button — every CTA leads somewhere real. */
export function ButtonLink({ className, variant, size, children, ...rest }: LinkProps & Variants & { children: ReactNode }) {
  return (
    <Link className={cn(buttonVariants({ variant, size }), className)} {...rest}>
      {children}
    </Link>
  )
}
