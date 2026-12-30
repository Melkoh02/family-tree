import { expect, it } from 'vitest'
import { suggestPassword } from './newPassword.ts'

it('suggests a different, readable password each time', () => {
  const passwords = Array.from({ length: 200 }, suggestPassword)
  for (const password of passwords) expect(password).toMatch(/^[a-hjkmnp-z2-9]{4}(-[a-hjkmnp-z2-9]{4}){3}$/)
  expect(new Set(passwords).size).toBe(200)
})
