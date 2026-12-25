import { useState } from 'react'
import { Bell, Search, Menu, X, Home, BookOpen, Calendar, Award, User } from 'lucide-react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui'
import { useAuth } from '@/features/auth'
import { useTenantAccess } from '@/features/tenants'
import { supabase } from '@/lib/supabase'
import { useTenant } from './TenantContext'
import { navigation } from './navigation'
import { rolePath, useRole, type Role } from './role'
import { ThemeToggle } from './ThemeToggle'

const roles: Role[] = ['teacher', 'student', 'admin', 'coordinator', 'platform']

export function RoleLayout({ role }: { role: Role }) {
  const { t } = useTranslation()
  const brand = useTenant()
  const auth = useAuth()
  const access = useTenantAccess()
  const location = useLocation()
  const navigate = useNavigate()
  const setRole = useRole((state) => state.setRole)
  const [signOutError, setSignOutError] = useState('')
  const [openMenuFor, setOpenMenuFor] = useState<string | null>(null)
  const menuOpen = openMenuFor === location.key
  const links = navigation[role]
  const viewOptions = (['admin', 'teacher', 'coordinator'] as const).filter((item) => access.views?.[item])

  async function handleSignOut() {
    setSignOutError('')
    try {
      await auth.signOut()
      navigate(`/iniciar-sesion${location.search}`, { replace: true })
    } catch {
      setSignOutError('No se pudo cerrar sesión. Inténtalo de nuevo.')
    }
  }

  const showViewSelector = !!supabase && viewOptions.length > 1 && (viewOptions as readonly Role[]).includes(role)
  const viewSelector = (mobile: boolean) => showViewSelector && (
    <label className={mobile ? 'grid gap-1 text-sm font-semibold' : 'hidden min-w-0 items-center gap-2 text-sm font-semibold lg:flex'}>
      <span>{t('viewSelector')}</span>
      <select value={role} aria-label={t('viewSelector')}
        onChange={(event) => {
          setOpenMenuFor(null)
          navigate(`${rolePath[event.target.value as Role]}${location.search}`)
        }}
        className="min-h-11 min-w-0 max-w-full rounded-control border border-border bg-surface px-2 font-normal">
        {viewOptions.map((item) => <option key={item} value={item}>{t(`views.${item}`)}</option>)}
      </select>
    </label>
  )
  const renderLinks = (mobile = false) => links.map(({ key, segment }) => (
    <NavLink key={key} to={`${rolePath[role]}/${segment}${location.search}`}
      onClick={mobile ? () => setOpenMenuFor(null) : undefined}
      className={({ isActive }) => `flex min-h-11 items-center rounded-control px-3 text-sm font-medium hover:bg-brand-soft ${isActive ? 'bg-brand-soft text-brand font-semibold' : 'text-text-muted'}`}>
      {t(`nav.${role}.${key}`)}
    </NavLink>
  ))
  const studentIcons = { home: Home, courses: BookOpen, calendar: Calendar, certificates: Award, profile: User }

  return (
    <div className="senda-shell min-h-screen">
      <header className="sticky top-0 z-30 flex min-h-16 items-center gap-1.5 border-b border-border bg-surface px-3 sm:gap-3 sm:px-6">
        <Button variant="ghost" aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={menuOpen} aria-controls="senda-mobile-navigation"
          onClick={() => setOpenMenuFor(menuOpen ? null : location.key)}
          className="w-11 shrink-0 px-0 lg:hidden">
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </Button>
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
          <span
            role="img"
            aria-label={brand.logos.alt}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-brand text-lg sm:h-11 sm:w-11 sm:text-xl font-bold text-brand-on"
          >
            {brand.logos.mark}
          </span>
          <div className="min-w-0">
            <p className="truncate font-heading text-sm font-bold sm:text-base">
              {brand.name}
            </p>
            <p className="text-xs text-text-muted">{t('school')}</p>
          </div>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-2">
          {access.location.kind === 'platform' &&
            access.memberships.length > 0 && (
              <NavLink
                to={`/${location.search}`}
                className="hidden min-h-11 items-center rounded-control px-3 text-sm font-semibold hover:bg-brand-soft lg:inline-flex"
              >
                {t('selectSchool')}
              </NavLink>
            )}
          {viewSelector(false)}
          <Button variant="ghost" aria-label={t('search')} className="hidden px-3 xl:inline-flex">
            <Search size={20} />
          </Button>
          <Button
            variant="ghost"
            aria-label={t('notifications')}
            className="hidden px-3 xl:inline-flex"
          >
            <Bell size={20} />
          </Button>
          <ThemeToggle />
          <details className="relative">
            <summary
              aria-label={t('accountMenu')}
              className="flex h-10 w-10 shrink-0 cursor-pointer sm:h-11 sm:w-11 list-none items-center justify-center rounded-chip border border-border bg-brand-soft font-bold focus-visible:outline-3"
            >
              {brand.logos.mark}
            </summary>
            <div className="absolute right-0 mt-2 min-w-40 rounded-control border border-border bg-surface p-2 shadow-lg">
              {supabase ? (
                <>
                  <NavLink to={`/nueva-clave${location.search}`}
                    className="block rounded-control px-3 py-2 text-sm hover:bg-brand-soft">
                    Cambiar contraseña
                  </NavLink>
                  <Button
                    variant="ghost"
                    className="w-full justify-start"
                    onClick={() => void handleSignOut()}
                  >
                    Cerrar sesión
                  </Button>
                  {signOutError && (
                    <p role="alert" className="px-3 text-sm text-error">
                      {signOutError}
                    </p>
                  )}
                </>
              ) : (
                <NavLink
                  to={`/iniciar-sesion${location.search}`}
                  className="block rounded-control px-3 py-2 text-sm hover:bg-brand-soft"
                >
                  {t('signIn')}
                </NavLink>
              )}
            </div>
          </details>
        </div>
        {menuOpen && (
          <div id="senda-mobile-navigation" className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-border bg-surface p-3 shadow-lg lg:hidden"
            onKeyDown={(event) => { if (event.key === 'Escape') setOpenMenuFor(null) }}>
            <nav aria-label={t(`role${role.charAt(0).toUpperCase()}${role.slice(1)}`)} className="grid gap-1">
              {renderLinks(true)}
              {access.location.kind === 'platform' && access.memberships.length > 0 && (
                <NavLink to={`/${location.search}`} onClick={() => setOpenMenuFor(null)} className="flex min-h-11 items-center rounded-control px-3 text-sm font-semibold hover:bg-brand-soft">{t('selectSchool')}</NavLink>
              )}
            </nav>
            {showViewSelector && <div className="mt-3 border-t border-border pt-3">{viewSelector(true)}</div>}
          </div>
        )}
      </header>
      {menuOpen && <button type="button" aria-label="Cerrar navegación" onClick={() => setOpenMenuFor(null)} className="fixed inset-0 z-20 bg-black/35 lg:hidden" />}

      <div className="mx-auto flex max-w-7xl">
        <aside
          className="hidden w-56 shrink-0 border-r border-border p-4 lg:block xl:w-60"
          aria-label={t(`role${role.charAt(0).toUpperCase()}${role.slice(1)}`)}
        >
          <nav className="grid gap-1">
            {renderLinks()}
          </nav>
        </aside>

        <main
          className={`senda-role-main min-w-0 w-full flex-1 p-3 sm:p-6 lg:p-8 ${role === 'student' ? 'pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-8' : ''}`}
        >
          {import.meta.env.DEV && !supabase && (
            <div className="mb-6 flex flex-wrap items-center gap-3 rounded-control border border-border bg-surface p-3">
              <label htmlFor="demo-role" className="text-sm font-semibold">
                {t('demoRole')}
              </label>
              <select
                id="demo-role"
                value={role}
                onChange={(event) => {
                  const nextRole = event.target.value as Role
                  setRole(nextRole)
                  navigate(`${rolePath[nextRole]}${location.search}`)
                }}
                className="min-h-11 rounded-control border border-border bg-surface px-3 text-sm"
              >
                {roles.map((item) => (
                  <option key={item} value={item}>
                    {t(`role${item.charAt(0).toUpperCase()}${item.slice(1)}`)}
                  </option>
                ))}
              </select>
            </div>
          )}
          <Outlet />
        </main>
      </div>

      {role === 'student' && (
        <nav
          aria-label={t('roleStudent')}
          className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          {links.map(({ key, segment }) => {
            const Icon = studentIcons[key as keyof typeof studentIcons]
            return <NavLink
              key={key}
              to={`${rolePath[role]}/${segment}${location.search}`}
              className={({ isActive }) =>
                `flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-center text-[10px] leading-tight sm:text-xs ${isActive ? 'font-bold text-brand' : 'text-text-muted'}`
              }
            >
              {Icon && <Icon size={20} aria-hidden="true" />}
              <span className="max-w-full break-words">{t(`nav.${role}.${key}`)}</span>
            </NavLink>
          })}
        </nav>
      )}
    </div>
  )
}

