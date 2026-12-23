import type { ComponentProps } from 'react'
import './components.css'

export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div {...props} className={['ui-card', className].filter(Boolean).join(' ')} />
}
