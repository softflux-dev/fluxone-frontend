import { CheckCircle2 } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { apiClient } from '@/api/api'

export function useAccountEmailVerification({ open, endpoint, data, email, ready }) {
  const context = open ? JSON.stringify(data) : ''
  const [request, setRequest] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [otp, setOtp] = useState('')
  const [time, setTime] = useState(0)
  const operation = useRef(0)

  useEffect(() => {
    setRequest(null)
    setOtp('')
    setError('')
    setBusy(false)
    setTime(0)
    return () => { operation.current++ }
  }, [context])

  const active = request?.context === context ? request : null
  const expired = Boolean(active && (active.status === 'expired' || active.expiresAt <= time))
  const id = active?.status === 'verified' && !expired ? active.id : null
  const resendSeconds = active && !id ? Math.max(0, Math.ceil((active.resendAt - time) / 1000)) : 0

  const coolingDown = resendSeconds > 0

  useEffect(() => {
    if (!active || expired) return
    if (!coolingDown) {
      const expiry = setTimeout(() => setTime(Date.now()), Math.max(0, active.expiresAt - Date.now()))
      return () => clearTimeout(expiry)
    }
    const timer = setInterval(() => setTime(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [active, expired, coolingDown])

  async function perform(action) {
    const current = ++operation.current
    setBusy(true)
    setError('')
    if (action === 'send') setOtp('')
    try {
      const result = action === 'send'
        ? await apiClient.post(endpoint, data)
        : await apiClient.post(endpoint + '/' + active.id + '/verify', { ...data, otp })
      if (current !== operation.current) return
      if (!result.success) throw new Error(result.error)
      if (action === 'send') {
        const now = Date.now()
        setTime(now)
        setRequest({
          id: result.data.id, context, status: 'pending',
          expiresAt: now + result.data.expiresInSeconds * 1000,
          resendAt: now + result.data.resendAfterSeconds * 1000,
        })
      } else {
        setRequest({ ...active, status: result.data.status, resendAt: 0 })
        setOtp('')
      }
    } catch (err) {
      if (current === operation.current) setError(err.message || 'Could not complete email verification.')
    } finally {
      if (current === operation.current) setBusy(false)
    }
  }

  async function send() {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address, such as name@example.com.')
      return
    }
    if (!ready) {
      setError('Complete the account details before sending an OTP.')
      return
    }
    await perform('send')
  }

  function changeOtp(value) {
    setOtp(value.replace(/\D/g, '').slice(0, 6))
    setError('')
  }

  function verify() {
    if (!active || expired || id || busy || !/^\d{6}$/.test(otp)) return
    return perform('verify')
  }

  return { id, active, expired, busy, error, resendSeconds, send, otp, changeOtp, verify }
}

export function AccountEmailSendButton({ verification, disabled }) {
  const { id, active, busy, resendSeconds, send } = verification
  if (id) return null

  return (
    <Button type="button" variant="secondary" disabled={disabled || busy || resendSeconds > 0}
      onClick={send} className="shrink-0 whitespace-nowrap">
      {active ? (resendSeconds ? `Resend in ${resendSeconds}s` : 'Resend OTP') : 'Send OTP'}
    </Button>
  )
}

export function AccountEmailVerification({ verification, disabled }) {
  const { id, active, expired, busy, error, otp, changeOtp, verify } = verification
  const inputId = useId()
  if (id) {
    return (
      <p role="status" className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
        <CheckCircle2 aria-hidden className="size-4 shrink-0" /> Email verified
      </p>
    )
  }
  if (!active && !error) return null

  return (
    <div className="space-y-1.5 text-sm">
      {active && !expired && (
        <div className="space-y-1">
          <label htmlFor={inputId} className="block font-medium">Email verification code</label>
          <div className="flex items-center gap-2">
            <Input
              id={inputId}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="6-digit code"
              className="min-w-0 flex-1"
              value={otp}
              disabled={disabled || busy}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? inputId + '-error' : undefined}
              onChange={(event) => changeOtp(event.target.value)}
            />
            <Button type="button" variant="secondary" disabled={disabled || busy || otp.length !== 6} onClick={verify} className="shrink-0 whitespace-nowrap">
              Verify OTP
            </Button>
          </div>
        </div>
      )}
      {error && <p id={inputId + '-error'} role="alert" className="text-red-700 dark:text-red-300">{error}</p>}
      {expired && <p role="status" className="text-xs text-muted-foreground">The code expired. Send a new OTP.</p>}
    </div>
  )
}
