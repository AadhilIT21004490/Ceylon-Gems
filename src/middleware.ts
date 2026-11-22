import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { isAdminClaims, supabaseKey, supabaseUrl } from './lib/supabase/env'

const LOGIN_PATH = '/dbportal/login'

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const isLoginPage = pathname === LOGIN_PATH

  if (!supabaseUrl || !supabaseKey) {
    // Without configuration nobody can sign in; show the login page, which explains the problem.
    return isLoginPage ? NextResponse.next() : NextResponse.redirect(new URL(LOGIN_PATH, request.url))
  }

  let response = NextResponse.next({ request })

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value))
      },
    },
  })

  // getClaims() verifies the session token and refreshes it when it has expired.
  const { data } = await supabase.auth.getClaims()
  const isAdmin = isAdminClaims(data?.claims)

  const redirectTo = (path: string) => {
    const redirect = NextResponse.redirect(new URL(path, request.url))
    // Keep any refreshed session cookies.
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie))
    return redirect
  }

  if (!isAdmin && !isLoginPage) return redirectTo(LOGIN_PATH)
  if (isAdmin && isLoginPage) return redirectTo('/dbportal')

  return response
}

export const config = {
  matcher: ['/dbportal', '/dbportal/:path*'],
}
