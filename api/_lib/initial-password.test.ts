import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  actor: 'admin', targetRole: 'student', otherTenant: false, enrolled: true,
  platform: false, signedIn: false, changes: 0,
}))

vi.mock('@supabase/supabase-js', () => {
  const actorId = '11111111-1111-4111-8111-111111111111'
  const tenantId = '33333333-3333-4333-8333-333333333333'
  const offeringId = '44444444-4444-4444-8444-444444444444'
  function chain(table: string) {
    const filters: Record<string, string> = {}
    const q = {
      select() { return q },
      eq(key: string, value: string) { filters[key] = value; return q },
      is() { return q },
      in() { return q },
      limit() { return q },
      result() {
        let data: unknown
        if (table === 'tenant_members' && filters.user_id === actorId) {
          data = { role: state.actor, status: 'active' }
        } else if (table === 'tenant_members') {
          data = [{ tenant_id: state.otherTenant ? actorId : tenantId, role: state.targetRole,
            status: 'active', can_author: false, can_issue_certificates: false }]
        } else if (table === 'offerings' || table === 'enrollments') data = state.enrolled ? { id: offeringId } : null
        else if (table === 'platform_admins') data = state.platform ? { user_id: actorId } : null
        else if (table === 'client_members') data = [{ tenant_id: tenantId, role: 'member' }]
        else data = []
        return { data, error: null }
      },
      maybeSingle() { return Promise.resolve(q.result()) },
      then(resolve: (value: unknown) => void) { return Promise.resolve(q.result()).then(resolve) },
    }
    return q
  }
  const admin = {
    from: chain,
    auth: { admin: {
      async getUserById() {
        return { data: { user: { email: 'student@example.com',
          last_sign_in_at: state.signedIn ? '2026-01-01' : null,
          app_metadata: { provider: 'email' } } }, error: null }
      },
      async updateUserById() { state.changes += 1; return { error: null } },
    } },
  }
  const visitor = { auth: { async getUser() {
    return { data: { user: { id: actorId } }, error: null }
  } } }
  return { createClient: (_url: string, key: string) => key === 'secret' ? admin : visitor }
})

import { handleInitialPassword } from './initial-password'

const ids = {
  tenant_id: '33333333-3333-4333-8333-333333333333',
  offering_id: '44444444-4444-4444-8444-444444444444',
  user_id: '22222222-2222-4222-8222-222222222222',
}
const env = { url: 'https://example.test', anonKey: 'anon', serviceKey: 'secret' }
async function invoke(body: Record<string, string> = { ...ids, password: 'valid-password-123' }, authorized = true) {
  const request = new Request('https://example.test/api', {
    method: 'POST',
    headers: authorized ? { authorization: 'Bearer valid-token' } : {},
    body: JSON.stringify(body),
  })
  return handleInitialPassword(request, env)
}

describe('asignación inicial de contraseña', () => {
  beforeEach(() => Object.assign(state, {
    actor: 'admin', targetRole: 'student', otherTenant: false, enrolled: true,
    platform: false, signedIn: false, changes: 0,
  }))

  it('permite al administrador registrar la contraseña de un alumno nuevo matriculado', async () => {
    expect((await invoke()).status).toBe(200)
    expect(state.changes).toBe(1)
  })

  it.each([
    ['sin autorización', { authorized: false }, 401],
    ['otro alumno como actor', { actor: 'student' }, 403],
    ['cuenta administrativa como objetivo', { targetRole: 'admin' }, 403],
    ['usuario en otra escuela', { otherTenant: true }, 403],
    ['sin matrícula', { enrolled: false }, 403],
    ['administrador de plataforma', { platform: true }, 403],
    ['cuenta que ya ingresó', { signedIn: true }, 409],
  ])('rechaza %s', async (_name, scenario, expected) => {
    const { authorized = true, ...values } = scenario
    Object.assign(state, values)
    expect((await invoke({ ...ids, password: 'valid-password-123' }, authorized)).status).toBe(expected)
    expect(state.changes).toBe(0)
  })

  it('rechaza contraseñas cortas', async () => {
    expect((await invoke({ ...ids, password: 'corta' })).status).toBe(400)
    expect(state.changes).toBe(0)
  })
})
