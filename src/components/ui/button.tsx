import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const buttonStyles = cva('button', {
  variants: {
    variant: {
      primary: 'button-primary',
      secondary: 'button-secondary',
      outline: 'button-outline',
      dark: 'button-dark',
      ghost: 'button-ghost',
    },
    size: {
      sm: 'button-small',
      md: '',
      lg: 'button-large',
    },
  },
  defaultVariants: { variant: 'primary', size: 'md' },
});

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'size'> & VariantProps<typeof buttonStyles> & { children: ReactNode };

export function Button({ className, variant, size, children, ...props }: Props) {
  return <button className={cn(buttonStyles({ variant, size }), className)} {...props}>{children}</button>;
}
