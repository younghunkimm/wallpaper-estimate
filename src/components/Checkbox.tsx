import { useId } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import './components.css'

type CheckboxProps = Omit<ComponentProps<'input'>, 'type'> & {
  label: ReactNode
  hint?: ReactNode
}

export function Checkbox({ label, hint, id, className, 'aria-describedby': describedBy, ...props }: CheckboxProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const hintId = hint ? `${inputId}-hint` : undefined
  const description = [describedBy, hintId].filter(Boolean).join(' ') || undefined

  return (
    <div className={['ui-choice-field', className].filter(Boolean).join(' ')}>
      <label className="ui-choice" htmlFor={inputId}>
        <input {...props} id={inputId} type="checkbox" aria-describedby={description} />
        <span>{label}</span>
      </label>
      {hint && <p id={hintId} className="ui-field__hint">{hint}</p>}
    </div>
  )
}
