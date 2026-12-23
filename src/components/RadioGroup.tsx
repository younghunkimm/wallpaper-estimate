import { useId } from 'react'
import type { ReactNode } from 'react'
import './components.css'

type RadioOption = { value: string; label: ReactNode; disabled?: boolean }

type RadioGroupProps = {
  label: ReactNode
  name: string
  options: RadioOption[]
  value: string
  onChange: (value: string) => void
  hint?: ReactNode
  error?: ReactNode
  disabled?: boolean
}

export function RadioGroup({ label, name, options, value, onChange, hint, error, disabled }: RadioGroupProps) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const description = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <fieldset className="ui-radio-group" disabled={disabled} aria-describedby={description}>
      <legend className="ui-field__label">{label}</legend>
      <div className="ui-radio-group__options">
        {options.map((option) => (
          <label className="ui-choice" key={option.value}>
            <input type="radio" name={name} value={option.value} checked={value === option.value} disabled={option.disabled} onChange={() => onChange(option.value)} aria-invalid={error ? true : undefined} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      {hint && <p id={hintId} className="ui-field__hint">{hint}</p>}
      {error && <p id={errorId} className="ui-field__error">{error}</p>}
    </fieldset>
  )
}
