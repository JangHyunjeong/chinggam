'use client'

import { Button } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

export default function Home() {
  const router = useRouter()
  const [supabase] = useState(() => createClient())
  const [isLoggingIn, setIsLoggingIn] = useState(false)

  useEffect(() => {
    let active = true

    const checkSession = async () => {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser()
        if (active && user) {
          router.replace('/dashboard')
        }
      } catch {
        // Ignore session check errors on public landing page
      }
    }

    checkSession()

    return () => {
      active = false
    }
  }, [router, supabase])

  const handleLogin = async () => {
    if (isLoggingIn) return

    if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
      alert('Supabase 환경 변수가 설정되지 않았습니다. (.env.local 확인)')
      return
    }

    setIsLoggingIn(true)
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'kakao',
        options: {
          redirectTo: `${location.origin}/auth/callback`,
        },
      })

      if (error) {
        alert('Login Error: ' + error.message)
        setIsLoggingIn(false)
      } else if (!data?.url) {
        setIsLoggingIn(false)
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Login unexpected error:', error)
      setIsLoggingIn(false)
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
      <div className="w-full max-w-md space-y-8">
        <div className="space-y-4">
          <div className="animate-bounce text-6xl">⛓️🏢⛓️</div>
          <h1 className="text-4xl font-black sm:text-5xl">칭찬감옥</h1>
          <p className="text-lg font-medium text-gray-600">로그인해서 칭찬으로 혼쭐한번 나보시죠</p>
        </div>

        <div className="space-y-4 pt-8">
          <Button
            className="h-14 w-full border-black bg-[#FEE500] text-lg text-black hover:bg-[#FDD835]"
            onClick={handleLogin}
            disabled={isLoggingIn}
          >
            {isLoggingIn ? '카카오 로그인 이동 중...' : '카카오로 3초 만에 로그인'}
          </Button>
        </div>
      </div>
    </main>
  )
}
