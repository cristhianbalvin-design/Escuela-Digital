import { createClient } from '@supabase/supabase-js'
import type { RenderEnv } from './env.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function json(body: object, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })
}

export async function handleInitialPassword(request: Request, env: RenderEnv | null): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)
  if (!env) return json({ error: 'server_not_configured' }, 500)
  const auth = request.headers.get('authorization') ?? ''
  if (!/^Bearer\s+\S+$/i.test(auth)) return json({ error: 'unauthorized' }, 401)
  const userClient = createClient(env.url, env.anonKey, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const identity = await userClient.auth.getUser(auth.replace(/^Bearer\s+/i, ''))
  if (identity.error || !identity.data.user) return json({ error: 'unauthorized' }, 401)

  let input: Record<string, unknown>
  try {
    const value: unknown = await request.json()
    if (!value || typeof value !== 'object' || Array.isArray(value)) return json({ error: 'bad_request' }, 400)
    input = value as Record<string, unknown>
  } catch { return json({ error: 'bad_request' }, 400) }
  const { tenant_id: tenantId, offering_id: offeringId, user_id: userId, password } = input
  if (typeof tenantId !== 'string' || !UUID.test(tenantId) ||
      typeof offeringId !== 'string' || !UUID.test(offeringId) ||
      typeof userId !== 'string' || !UUID.test(userId) ||
      typeof password !== 'string' || password.length < 12 ||
      new TextEncoder().encode(password).length > 72) return json({ error: 'bad_request' }, 400)
  if (identity.data.user.id === userId) return json({ error: 'forbidden' }, 403)

  const admin = createClient(env.url, env.serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  try {
    const [actor, offering, enrollment, members, clientRoles, platformRole, teaching, collaborations, target] =
      await Promise.all([
        admin.from('tenant_members').select('role,status').eq('tenant_id', tenantId)
          .eq('user_id', identity.data.user.id).maybeSingle(),
        admin.from('offerings').select('id').eq('id', offeringId).eq('tenant_id', tenantId)
          .is('deleted_at', null).maybeSingle(),
        admin.from('enrollments').select('id').eq('offering_id', offeringId)
          .eq('tenant_id', tenantId).eq('user_id', userId).in('status', ['active', 'pending']).maybeSingle(),
        admin.from('tenant_members').select('tenant_id,role,status,can_author,can_issue_certificates').eq('user_id', userId),
        admin.from('client_members').select('tenant_id,role').eq('user_id', userId),
        admin.from('platform_admins').select('user_id').eq('user_id', userId).maybeSingle(),
        admin.from('offering_instructors').select('user_id').eq('user_id', userId).limit(1),
        admin.from('course_collaborators').select('user_id').eq('user_id', userId).limit(1),
        admin.auth.admin.getUserById(userId),
      ])
    if ([actor, offering, enrollment, members, clientRoles, platformRole, teaching, collaborations, target]
      .some((result) => result.error)) return json({ error: 'verification_failed' }, 500)
    if (!actor.data || actor.data.status !== 'active' || !['owner', 'admin'].includes(actor.data.role) ||
        !offering.data || !enrollment.data || !members.data?.length ||
        !clientRoles.data || !teaching.data || !collaborations.data ||
        members.data.some((m) => m.tenant_id !== tenantId || m.role !== 'student' || m.status !== 'active' || m.can_author || m.can_issue_certificates) ||
        clientRoles.data?.some((m) => m.tenant_id !== tenantId || m.role !== 'member') ||
        platformRole.data || teaching.data?.length || collaborations.data?.length) {
      return json({ error: 'forbidden' }, 403)
    }
    const user = target.data.user
    if (!user || user.last_sign_in_at || !user.email || user.email.endsWith('@sin-correo.invalid') ||
        user.app_metadata?.provider !== 'email') return json({ error: 'not_initial_account' }, 409)
    const changed = await admin.auth.admin.updateUserById(userId, { password })
    if (changed.error) return json({ error: 'password_rejected' }, 400)
    return json({ ok: true })
  } catch {
    return json({ error: 'verification_failed' }, 500)
  }
}
