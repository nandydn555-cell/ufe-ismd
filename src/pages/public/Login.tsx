import { useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { LogIn } from 'lucide-react'
import { DEMO_ACCOUNTS, DEMO_MODE, DEMO_PASSWORD, useAuth } from '@/data/auth'
import { useLang } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/form'
import { Badge } from '@/components/ui/misc'
import { Card } from '@/components/ui/card'

export default function Login() {
  const { t, lang } = useLang()
  const { signIn, userId, ready, mode } = useAuth()
  const [params] = useSearchParams()
  const next = params.get('next') || '/app'
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<string | null>(null)

  if (ready && userId) return <Navigate to={next.startsWith('/') ? next : '/app'} replace />

  const go = async (e: string, p: string, key: string) => {
    setError('')
    setBusy(key)
    try {
      await signIn(e, p)
      navigate(next.startsWith('/') ? next : '/app', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-8 md:grid-cols-[1fr_1fr] md:items-start">
      <div>
        <h1 className="font-display text-[36px] leading-tight tracking-[-0.015em] text-ink">{t('Нэвтрэх', 'Sign in')}</h1>
        <p className="mt-2 text-[15px] text-muted">{t('ISMD Student Hub-д тавтай морил.', 'Welcome back to ISMD Student Hub.')}</p>
        <form
          className="mt-8 grid gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            void go(email, password, 'form')
          }}
        >
          <Field label={t('Имэйл', 'Email')} required>
            {(id, d) => <Input id={id} aria-describedby={d} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder="name@ufe.edu.mn" />}
          </Field>
          <Field label={t('Нууц үг', 'Password')} required error={error || undefined}>
            {(id, d) => <Input id={id} aria-describedby={d} aria-invalid={!!error} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />}
          </Field>
          <Button type="submit" size="lg" loading={busy === 'form'}>
            <LogIn aria-hidden /> {t('Нэвтрэх', 'Sign in')}
          </Button>
          <p className="text-sm text-muted">
            {t('Бүртгэлгүй юу?', 'No account yet?')}{' '}
            <Link to="/join" className="font-semibold text-brand hover:underline">
              {t('Нэгдэх', 'Join ISMD Hub')}
            </Link>
          </p>
        </form>
      </div>

      {DEMO_MODE && mode === 'local' ? (
        <Card className="p-5">
          <div className="flex items-center gap-2">
            <Badge tone="demo">{t('Демо горим', 'Demo mode')}</Badge>
          </div>
          <p className="mt-3 text-[13.5px] leading-6 text-ink-2">
            {t(
              'Энэ хувилбар хөтөч дотроо ажилладаг демо. Доорх дансаар шууд нэвтэрч эрх бүрийн харагдацыг туршина уу. Нууц үг:',
              'This build runs as an in-browser demo. Use an account below to try each role. Password:',
            )}{' '}
            <code className="rounded bg-canvas px-1.5 py-0.5 text-[12.5px] font-semibold">{DEMO_PASSWORD}</code>
          </p>
          <ul className="mt-4 grid gap-2">
            {DEMO_ACCOUNTS.map((a) => (
              <li key={a.email}>
                <button
                  type="button"
                  onClick={() => void go(a.email, DEMO_PASSWORD, a.email)}
                  disabled={!!busy}
                  className="flex w-full items-center justify-between gap-3 rounded-item border border-line px-3.5 py-2.5 text-left hover:border-brand hover:bg-sky/40 disabled:opacity-60"
                >
                  <span>
                    <span className="block text-sm font-semibold text-ink">{lang === 'en' ? a.en : a.mn}</span>
                    <span className="block text-[12.5px] text-muted">{a.email}</span>
                  </span>
                  <span className="text-[12.5px] font-semibold text-brand">{busy === a.email ? '…' : t('Нэвтрэх', 'Sign in')}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  )
}
