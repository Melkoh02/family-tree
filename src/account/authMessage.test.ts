import { describe, expect, it } from 'vitest'
import { authMessage } from './authMessage.ts'

describe('authMessage', () => {
  it('explains known problems', () => {
    expect(authMessage({ code: 'invalid_credentials', name: 'AuthApiError' })).toContain('don’t match')
  })

  it('tells a lost connection from a refusal', () => {
    expect(authMessage({ name: 'AuthRetryableFetchError' })).toContain('connection')
  })

  it('has an answer for anything else', () => {
    expect(authMessage({ code: 'something_new', name: 'AuthApiError' })).toBe('Something went wrong. Try again.')
    expect(authMessage({ code: 'toString' })).toBe('Something went wrong. Try again.')
  })
})
