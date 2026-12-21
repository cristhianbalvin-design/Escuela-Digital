import { useState } from 'react'
import { Button, Input } from '@/components/ui'
import { supabase } from '@/lib/supabase'

export function InitialPasswordForm({ tenantId, offeringId, userId, name, onClose }: {
  tenantId: string; offeringId: string; userId: string; name: string; onClose: () => void
}) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [done, setDone] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setMessage('')
    if (password.length < 12 || new TextEncoder().encode(password).length > 72) {
      setMessage('Usa al menos 12 caracteres y como máximo 72 bytes.')
      return
    }
    if (password !== confirm) { setMessage('Las contraseñas no coinciden.'); return }
    if (!supabase) { setMessage('No hay conexión disponible.'); return }
    setBusy(true)
    try {
      const { data: { session }, error } = await supabase.auth.getSession()
      if (error || !session) throw new Error('no_session')
      const response = await fetch('/api/people/initial-password', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ tenant_id: tenantId, offering_id: offeringId, user_id: userId, password }),
        cache: 'no-store',
      })
      if (!response.ok) {
        const result = await response.json().catch(() => ({})) as { error?: string }
        throw new Error(result.error ?? 'failed')
      }
      setPassword(''); setConfirm(''); setDone(true)
    } catch (error) {
      const code = error instanceof Error ? error.message : ''
      setMessage(code === 'not_initial_account'
        ? 'Solo se puede asignar una contraseña inicial a cuentas de alumno que aún no han ingresado.'
        : code === 'forbidden'
          ? 'No tienes permiso o la cuenta no reúne los requisitos para esta operación.'
          : 'No se pudo asignar la contraseña. Revisa la sesión e inténtalo de nuevo.')
    } finally { setBusy(false) }
  }

  if (done) return <div role="status" className="grid gap-2">
    <p>Contraseña inicial asignada a {name}. Compártela por un medio privado.</p>
    <p>El alumno puede cambiarla desde el menú de su cuenta tras ingresar.</p>
    <Button variant="secondary" onClick={onClose}>Cerrar</Button>
  </div>

  return <form onSubmit={(event) => void submit(event)} className="grid gap-3">
    <p>Asignar contraseña inicial a {name}. Esta opción es solo para cuentas que aún no han ingresado.</p>
    <Input label="Contraseña inicial" type="password" autoComplete="new-password" value={password}
      onChange={(event) => setPassword(event.target.value)} disabled={busy} />
    <Input label="Confirmar contraseña inicial" type="password" autoComplete="new-password" value={confirm}
      onChange={(event) => setConfirm(event.target.value)} disabled={busy} />
    {message && <p role="alert" className="text-sm text-error">{message}</p>}
    <div className="flex gap-2">
      <Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Asignar contraseña'}</Button>
      <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>Cancelar</Button>
    </div>
  </form>
}
