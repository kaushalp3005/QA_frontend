'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { isAuthenticated, getAuthToken, getStoredCompany, logout } from '@/lib/api/auth'
import { clearSession } from '@/lib/auth'
import { landingPathFromStorage } from '@/lib/landing'

interface AuthGuardProps {
  children: React.ReactNode
}

export default function AuthGuard({ children }: AuthGuardProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [isChecking, setIsChecking] = useState(true)

  // Handle force-logout event (fired on 401 from any API call)
  const handleForceLogout = useCallback(() => {
    logout()
    clearSession()
    // Back to the same page after signing in. Already on /login: keep its returnUrl.
    const { pathname: path, search } = window.location
    if (path === '/login') return
    router.push(path === '/' ? '/login' : `/login?returnUrl=${encodeURIComponent(path + search)}`)
  }, [router])

  useEffect(() => {
    window.addEventListener('force-logout', handleForceLogout)
    return () => window.removeEventListener('force-logout', handleForceLogout)
  }, [handleForceLogout])

  useEffect(() => {
    const checkAuth = () => {
      // Public routes that don't need authentication. /forgot-password must be
      // here — the whole point of that page is that the user cannot sign in,
      // so guarding it would redirect them to the page they are stuck on.
      const publicRoutes = ['/login', '/forgot-password', '/']

      // The Maintenance system signs in against its own backend and guards
      // itself (app/maintenance/layout.tsx), so the QC session is irrelevant there.
      if (pathname === '/maintenance' || pathname.startsWith('/maintenance/')) {
        setIsChecking(false)
        return
      }

      // The training questionnaire link is filled by workers with no QC
      // account, so it must open without a login.
      if (pathname === '/questionnaire-form' || pathname.startsWith('/questionnaire-form/')) {
        setIsChecking(false)
        return
      }

      // Check if current route is public
      const isPublicRoute = publicRoutes.includes(pathname)

      // If not authenticated and trying to access protected route
      if (!isAuthenticated() && !isPublicRoute) {
        // Store the current path as return URL for redirect after login
        const returnUrl = pathname + (typeof window !== 'undefined' ? window.location.search : '')
        router.push(`/login?returnUrl=${encodeURIComponent(returnUrl)}`)
        return
      }

      // If authenticated and trying to access login page, check for return URL
      if (isAuthenticated() && pathname === '/login') {
        // Check for return URL in query params
        const urlParams = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '')
        // Sent here to sign in to Maintenance — a QC session doesn't cover that.
        if (urlParams.get('system') === 'maintenance') {
          setIsChecking(false)
          return
        }
        const returnUrl = urlParams.get('returnUrl')
        if (returnUrl) {
          router.push(returnUrl)
        } else {
          router.push(landingPathFromStorage())
        }
        return
      }

      setIsChecking(false)
    }

    checkAuth()
  }, [pathname, router])

  // Show loading while checking authentication
  if (isChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-cream-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-tan-200 border-t-sage-300 mx-auto"></div>
          <p className="mt-4 text-sage-600 font-medium">Loading...</p>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
