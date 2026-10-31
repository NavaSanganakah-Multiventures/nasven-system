'use client'

import { usePathname, useRouter } from 'next/navigation'
import { Button } from "@/components/ui/button"

export function LanguageSwitcher({ currentLang }: { currentLang: string }) {
  const router = useRouter()
  const pathname = usePathname()

  const switchLanguage = (newLang: string) => {
    localStorage.setItem('preferred-lang', newLang);
    // Keep the cookie in sync so server-side redirects (middleware) respect it.
    document.cookie = `preferred-lang=${encodeURIComponent(newLang)}; path=/; max-age=31536000; samesite=lax`;
    if (!pathname) return
    const pathSegments = pathname.split('/')
    if (pathSegments.length >= 2 && (pathSegments[1] === 'en' || pathSegments[1] === 'hi')) {
      pathSegments[1] = newLang
      router.push(pathSegments.join('/'))
    } else {
      router.push(`/${newLang}${pathname}`)
    }
  }

  return (
    <div className="flex gap-2 items-center">
      <Button
        variant={currentLang === 'en' ? 'default' : 'outline'}
        size="sm"
        onClick={() => switchLanguage('en')}
        className="text-xs"
      >
        EN
      </Button>
      <Button
        variant={currentLang === 'hi' ? 'default' : 'outline'}
        size="sm"
        onClick={() => switchLanguage('hi')}
        className="text-xs"
      >
        HI
      </Button>
    </div>
  )
}
