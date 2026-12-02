import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { type NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const requestedNext = searchParams.get('next') ?? '/dashboard'
  let next = '/dashboard'
  if (
    requestedNext.startsWith('/') &&
    !requestedNext.startsWith('//') &&
    !requestedNext.includes('\\') &&
    !/[\u0000-\u001F\u007F]/.test(requestedNext)
  ) {
    try {
      const destination = new URL(requestedNext, origin)
      if (
        destination.origin === origin &&
        destination.pathname.startsWith('/') &&
        !destination.pathname.startsWith('//')
      ) {
        next = requestedNext
      }
    } catch {
      // Invalid destinations use the dashboard fallback.
    }
  }

  if (!code) return NextResponse.redirect(new URL('/auth/auth-code-error', origin))

  const cookieStore = await cookies()
  const cookiesToSet: { name: string; value: string; options: CookieOptions }[] = []
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (values) => {
          values.forEach(({ name, value, options }) => {
            cookiesToSet.push({ name, value, options })
            try {
              cookieStore.set(name, value, options)
            } catch {
              // Route handlers can write the response cookies below.
            }
          })
        },
      },
    },
  )

  const { error } = await supabase.auth.exchangeCodeForSession(code)
  const response = NextResponse.redirect(new URL(error ? '/auth/auth-code-error' : next, origin))
  cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
  return response
}
