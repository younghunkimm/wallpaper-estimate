import type { ComponentProps } from 'react'
import './components.css'

type ButtonProps = ComponentProps<'button'> & {
  variant?: 'primary' | 'secondary'
}

export function Button({ variant = 'primary', type = 'button', className, ...props }: ButtonProps) {
  return <button {...props} type={type} className={['ui-button', `ui-button--${variant}`, className].filter(Boolean).join(' ')} />
}
