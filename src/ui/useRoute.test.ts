import { describe, expect, it } from 'vitest'
import { inviteInRoute, treeInRoute } from './useRoute.ts'

const id = '0b1f0c5e-8a55-4c1e-9d0e-3f4f5a6b7c8d'

describe('routes', () => {
  it('tell trees and invites apart', () => {
    expect([treeInRoute(`tree/${id}`), inviteInRoute(`tree/${id}`)]).toEqual([id, undefined])
    expect([treeInRoute(`invite/${id}`), inviteInRoute(`invite/${id}`)]).toEqual([undefined, id])
  })

  it('ignore anything that is not an id', () => {
    for (const route of ['', 'invite/', 'invite/abc', `invite/${id}/more`, `invite/${id.replace('0', 'x')}`]) expect(inviteInRoute(route)).toBeUndefined()
  })
})
