import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { type NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const rawNext = searchParams.get('next') ?? '/dashboard'
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/dashboard'

  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim()
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim()
  const isHttps = forwardedProto === 'https' || request.nextUrl.protocol === 'https:'
  const redirectOrigin =
    process.env.NODE_ENV !== 'development' && forwardedHost
      ? `${isHttps ? 'https' : 'http'}://${forwardedHost}`
      : origin

  if (code) {
    const cookieStore = await cookies()
    const cookiesToSetLater = new Map<
      string,
      { name: string; value: string; options: CookieOptions }
    >()
    let resolveCookiesSet: (() => void) | null = null
    const cookiesSetPromise = new Promise<void>((resolve) => {
      resolveCookiesSet = resolve
    })

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll()
          },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options),
              )
            } catch {
              // Route handler response cookies are applied explicitly below.
            }

            cookiesToSet.forEach((cookie) => {
              cookiesToSetLater.set(cookie.name, cookie)
            })
            resolveCookiesSet?.()
          },
        },
        cookieOptions: {
          secure: isHttps,
        },
      },
    )

    const { data, error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error && data?.session) {
      // @supabase/auth-js schedules SIGNED_IN notification via setTimeout(..., 0),
      // so createServerClient's applyServerStorage (setAll) runs asynchronously right after return.
      if (cookiesToSetLater.size === 0) {
        await Promise.race([
          cookiesSetPromise,
          new Promise<void>((resolve) => setTimeout(resolve, 500)),
        ])
      }

      const response = NextResponse.redirect(`${redirectOrigin}${next}`)

      cookiesToSetLater.forEach(({ name, value, options }) => {
        response.cookies.set(name, value, {
          ...options,
          secure: isHttps,
        })
      })

      return response
    }

    const errorMessage = error?.message || 'Unknown error occurred'
    // eslint-disable-next-line no-console
    console.error('Auth Code Exchange Error:', error || 'No session data returned')
    return NextResponse.redirect(
      `${redirectOrigin}/auth/auth-code-error?error=${encodeURIComponent(errorMessage)}`,
    )
  }

  return NextResponse.redirect(`${redirectOrigin}/auth/auth-code-error`)
}
