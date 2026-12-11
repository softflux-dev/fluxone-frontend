import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { BrandLogo } from '@/components/shared/BrandLogo'
import { AuthLayout } from '@/layouts/AuthLayout'
import { API_BASE_URL, BRAND } from '@/lib/constants'

const BRAND_GRADIENT = { background: `linear-gradient(90deg, ${BRAND.purple}, ${BRAND.deep})` }
const RULES = [
  ['At least 8 characters', (p) => p.length >= 8],
  ['An uppercase letter', (p) => /[A-Z]/.test(p)],
  ['A lowercase letter', (p) => /[a-z]/.test(p)],
  ['A number', (p) => /\d/.test(p)],
]

async function call(path, options) {
  let res
  try {
    res = await fetch(`${API_BASE_URL}/auth/${path}`, { headers: { 'Content-Type': 'application/json' }, ...options })
  } catch {
    throw Object.assign(new Error('Cannot reach the server. Check your connection and try again.'), { status: 0 })
  }
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(typeof json?.error === 'string' ? json.error : 'Something went wrong. Please try again.'), { status: res.status })
  return json?.data ?? json
}

// Opened from the invite email sent when the Super Admin creates a company (valid 72 hours, single use).
export function SetPasswordPage() {
  const navigate = useNavigate()
  const token = useSearchParams()[0].get('token') || ''
  const [info, setInfo] = useState(null)
  const [state, setState] = useState(token ? 'checking' : 'invalid')
  const [message, setMessage] = useState('')
  const [pw, setPw] = useState('')
  const [again, setAgain] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!token) return
    call(`set-password/${encodeURIComponent(token)}`).then(
      (d) => { setInfo(d); setState('form') },
      (e) => { setMessage(e.message); setState('invalid') },
    )
  }, [token])
  useEffect(() => {
    if (state !== 'done') return
    const t = setTimeout(() => navigate('/login'), 2500)
    return () => clearTimeout(t)
  }, [state, navigate])

  async function submit(e) {
    e.preventDefault()
    if (!RULES.every(([, ok]) => ok(pw))) return setError('Use at least 8 characters with an uppercase letter, a lowercase letter and a number.')
    if (pw !== again) return setError('The two passwords do not match.')
    setBusy(true); setError('')
    try { await call('set-password', { method: 'POST', body: JSON.stringify({ token, password: pw }) }); setState('done') }
    catch (err) {
      if (err.status === 410) { setMessage(err.message); setState('invalid') } else setError(err.message)
    } finally { setBusy(false) }
  }

  return (
    <AuthLayout>
      <div className="flex w-full flex-col items-center">
        <div className="mb-3"><BrandLogo size="xl" /></div>
        {state === 'checking' && <Loader2 className="mt-8 size-6 animate-spin text-slate-400" aria-label="Checking your link" />}
        {state === 'invalid' && (
          <>
            <h1 className="text-center text-xl font-bold tracking-tight sm:text-2xl">This link can’t be used</h1>
            <p role="alert" className="mt-2 text-center text-sm text-muted-foreground">{message || 'This link is missing or incomplete. Open it again from your email.'}</p>
            <p className="mt-4 text-center text-sm text-muted-foreground">Ask your administrator to resend the link, or <Link to="/login" className="font-medium text-foreground hover:underline">go to sign in</Link>.</p>
          </>
        )}
        {state === 'done' && (
          <>
            <h1 className="text-center text-xl font-bold tracking-tight sm:text-2xl">Password set</h1>
            <p role="status" className="mt-1 text-center text-sm text-muted-foreground">Taking you to sign in…</p>
          </>
        )}
        {state === 'form' && (
          <>
            <h1 className="text-center text-xl font-bold tracking-tight sm:text-2xl">Set your password</h1>
            <p className="mt-1 text-center text-sm text-muted-foreground">{info?.companyName} · {info?.email}</p>
            <form onSubmit={submit} noValidate className="mt-6 w-full space-y-5">
              <div className="space-y-2">
                <Label htmlFor="sp-pw" className="font-semibold">New password</Label>
                <div className="relative">
                  <Input id="sp-pw" type={show ? 'text' : 'password'} autoComplete="new-password" value={pw} aria-invalid={!!error} aria-describedby="sp-rules sp-error"
                    onChange={(e) => { setPw(e.target.value); setError('') }} className="h-11 rounded-lg pr-11" />
                  <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate-500">
                    {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                <ul id="sp-rules" className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  {RULES.map(([label, ok]) => <li key={label} className={ok(pw) ? 'font-medium text-emerald-700' : 'text-muted-foreground'}>{ok(pw) ? '✓' : '•'} {label}</li>)}
                </ul>
              </div>
              <div className="space-y-2">
                <Label htmlFor="sp-again" className="font-semibold">Re-enter password</Label>
                <Input id="sp-again" type={show ? 'text' : 'password'} autoComplete="new-password" value={again} aria-invalid={!!error}
                  onChange={(e) => { setAgain(e.target.value); setError('') }} className="h-11 rounded-lg" />
              </div>
              <p id="sp-error" role="alert" className="min-h-5 text-sm text-red-600">{error}</p>
              <Button type="submit" disabled={busy} className="h-11 w-full rounded-lg text-base font-semibold text-white" style={BRAND_GRADIENT}>
                {busy ? <Loader2 className="size-4 animate-spin" /> : 'Set password'}
              </Button>
            </form>
          </>
        )}
      </div>
    </AuthLayout>
  )
}

export default SetPasswordPage
