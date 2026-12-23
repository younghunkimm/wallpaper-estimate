import { useId } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import './components.css'

type TextFieldProps = Omit<ComponentProps<'input'>, 'type'> & {
  label: ReactNode
  type?: 'text' | 'number'
  unit?: string
  hint?: ReactNode
  error?: ReactNode
}

export function TextField({ label, unit, hint, error, id, className, 'aria-describedby': describedBy, ...props }: TextFieldProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const hintId = hint ? `${inputId}-hint` : undefined
  const errorId = error ? `${inputId}-error` : undefined
  const description = [describedBy, hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={['ui-field', className].filter(Boolean).join(' ')}>
      <label className="ui-field__label" htmlFor={inputId}>
        {label}{unit && <span className="ui-field__unit"> ({unit})</span>}
      </label>
      <input {...props} id={inputId} className="ui-field__input" aria-invalid={error ? true : props['aria-invalid']} aria-describedby={description} />
      {hint && <p id={hintId} className="ui-field__hint">{hint}</p>}
      {error && <p id={errorId} className="ui-field__error">{error}</p>}
    </div>
  )
}
