import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

function clearSupabaseCookies(request: NextRequest, response: NextResponse) {
  request.cookies.getAll().forEach((cookie) => {
    if (cookie.name.startsWith('sb-')) {
      response.cookies.delete(cookie.name)
    }
  })
}

export async function updateSession(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseAnonKey) {
    // eslint-disable-next-line no-console
    console.error('Missing Supabase Environment Variables')
    if (request.nextUrl.pathname === '/') {
      return NextResponse.next()
    }
    return NextResponse.redirect(new URL('/', request.url))
  }

  try {
    let response = NextResponse.next({
      request: {
        headers: request.headers,
      },
    })

    const isHttps =
      request.headers.get('x-forwarded-proto') === 'https' || request.nextUrl.protocol === 'https:'

    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          )
        },
      },
      cookieOptions: {
        secure: isHttps,
      },
    })

    const { error } = await supabase.auth.getUser()

    if (error && (error.message.includes('base64') || error.message.includes('malformed'))) {
      // eslint-disable-next-line no-console
      console.warn('Malformed cookie detected, clearing sessions.')
      clearSupabaseCookies(request, response)
    }

    return response
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('Critical Error in updateSession:', e)

    if (request.nextUrl.pathname === '/') {
      const response = NextResponse.next()
      clearSupabaseCookies(request, response)
      return response
    }

    const response = NextResponse.redirect(new URL('/', request.url))
    clearSupabaseCookies(request, response)
    return response
  }
}
