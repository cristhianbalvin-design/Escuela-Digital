import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import '@/lib/i18n'
import { RoleLayout } from './RoleLayout'
import { navigation } from './navigation'
import { rolePath, type Role } from './role'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))
vi.mock('@/features/auth', () => ({ useAuth: () => ({ signOut: vi.fn() }) }))
vi.mock('@/features/tenants', () => ({ useTenantAccess: () => ({
  location: { kind: 'platform' }, memberships: [], views: { admin: true, teacher: true, coordinator: true },
}) }))
vi.mock('./TenantContext', () => ({ useTenant: () => ({ name: 'TIDEO Escuela', logos: { alt: 'TIDEO', mark: 'T' } }) }))
vi.mock('./ThemeToggle', () => ({ ThemeToggle: () => null }))

afterEach(cleanup)

describe('Navegación móvil de SENDA', () => {
  it.each(Object.keys(navigation) as Role[])('muestra todos los destinos del rol %s y cierra al navegar', (role) => {
    const first = navigation[role][0]!
    render(<MemoryRouter initialEntries={[`${rolePath[role]}/${first.segment}?tenant=escuela`]}>
      <Routes><Route path={`${rolePath[role]}/*`} element={<RoleLayout role={role} />} /></Routes>
    </MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menú' }))
    const menu = document.getElementById('senda-mobile-navigation')!
    expect(menu).toBeInTheDocument()
    const links = within(menu).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual(navigation[role].map(({ segment }) => `${rolePath[role]}/${segment}?tenant=escuela`))
    fireEvent.click(links[0]!)
    expect(document.getElementById('senda-mobile-navigation')).toBeNull()
  })
})
