import { useId, useState } from 'react'

export const MIN_PASSWORD_LENGTH = 8

/** A password box that can show what was typed. A new password also gets a minimum length. */
export function PasswordField({ label, isNew = false }: { label: string; isNew?: boolean }) {
  const [isShown, setIsShown] = useState(false)
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="password">
        <input
          id={id}
          name="password"
          type={isShown ? 'text' : 'password'}
          required
          minLength={isNew ? MIN_PASSWORD_LENGTH : undefined}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          autoCapitalize="none"
          spellCheck={false}
          aria-describedby={isNew ? `${id}-hint` : undefined}
        />
        <button type="button" className="link-button" aria-pressed={isShown} aria-label="Show password" onClick={() => setIsShown(!isShown)}>
          {isShown ? 'Hide' : 'Show'}
        </button>
      </div>
      {isNew && <p id={`${id}-hint`} className="hint">At least {MIN_PASSWORD_LENGTH} characters</p>}
    </div>
  )
}
