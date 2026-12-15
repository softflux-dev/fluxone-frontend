import { useCallback, useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogCancelButton } from '@/components/ui/dialog'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { apiClient } from '@/api/api'
import { toastError, toastSuccess } from '@/lib/toast'

const FIELDS = [
  ['name', 'Name', 'text'],
  ['email', 'Login email', 'email'],
  ['phone', 'Phone number', 'tel'],
  ['designation', 'Designation', 'text'],
]
const LABEL = { name: 'Name', email: 'Login email', phone: 'Phone number', designation: 'Designation', image: 'Profile image' }
const STATUS = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  rejected: 'bg-red-50 text-red-800 border-red-200',
  cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
}
const PATH = '/admin/profile-requests'
const MAX_IMAGE_BYTES = 2 * 1024 * 1024

// Loads the admin's current details plus their request history. Reload after any change.
export function useProfileRequests() {
  const [state, setState] = useState({ loading: true, error: '', current: null, requests: [] })
  const load = useCallback(async () => {
    const r = await apiClient.get(PATH)
    setState(r.success ? { loading: false, error: '', current: r.data.current, requests: r.data.requests } : (s) => ({ ...s, loading: false, error: r.error }))
  }, [])
  useEffect(() => { load() }, [load])
  return { ...state, reload: load }
}

export function ChangeRequestDialog({ open, onOpenChange, current, hasPending, onSubmitted }) {
  const [values, setValues] = useState({})
  const [reasons, setReasons] = useState({})
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)
  const [photo, setPhoto] = useState(null)
  const [preview, setPreview] = useState('')
  const fileRef = useRef(null)

  useEffect(() => { if (!photo) return setPreview(''); const u = URL.createObjectURL(photo); setPreview(u); return () => URL.revokeObjectURL(u) }, [photo])
  useEffect(() => {
    if (!open) return
    setPhoto(null)
    setValues({ name: current?.name || '', email: current?.email || '', phone: current?.phone || '', designation: current?.designation || '' })
    setReasons({}); setErrors({}); setServerError('')
  }, [open, current])

  const changed = FIELDS.filter(([k]) => (values[k] || '').trim() !== (current?.[k] || '').trim())
  const imageChanged = !!photo
  function pick(e) {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) return setErrors({ image: 'Choose a JPEG, PNG or WebP image.' })
    if (f.size > MAX_IMAGE_BYTES) return setErrors({ image: 'That image is larger than 2 MB. Choose a smaller one.' })
    setErrors({}); setPhoto(f)
  }

  async function submit(e) {
    e.preventDefault()
    const found = {}
    if (!changed.length && !imageChanged) found.form = 'Change at least one detail to submit a request.'
    for (const [k] of changed) {
      const v = values[k].trim()
      if (!v) found[k] = 'This cannot be empty.'
      else if (k === 'email' && !/^\S+@\S+\.\S+$/.test(v)) found[k] = 'Enter a valid email address.'
      else if (k === 'phone' && !/^\+\d{7,15}$/.test(v)) found[k] = 'Use international format, for example +923001234567.'
      if ((reasons[k] || '').trim().length < 5) found[`${k}Reason`] = 'Give a short reason (5+ characters).'
    }
    if (imageChanged && (reasons.image || '').trim().length < 5) found.imageReason = 'Give a short reason (5+ characters).'
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true); setServerError('')
    const fields = Object.fromEntries(changed.map(([k]) => [k, { to: values[k].trim(), reason: reasons[k].trim() }]))
    if (imageChanged) {
      const form = new FormData(); form.append('image', photo)
      const up = await apiClient.post(`${PATH}/image`, form)
      if (!up.success) { setBusy(false); return setServerError(up.error) }
      fields.image = { to: up.data.url, reason: reasons.image.trim() }
    }
    const r = await apiClient.post(PATH, { fields })
    setBusy(false)
    if (!r.success) return setServerError(r.error)
    toastSuccess('Request sent. The Super Admin will review it.')
    onOpenChange(false); onSubmitted()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto overscroll-contain sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Request a profile change</DialogTitle>
          <DialogDescription>Your Flux One Super Admin reviews every change. You will be signed out if your login email changes.</DialogDescription>
        </DialogHeader>
        <form id="pcr-form" onSubmit={submit} noValidate className="space-y-4">
          {hasPending && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">You already have a request waiting for review. Cancel it first to send a new one.</p>}
          {FIELDS.map(([k, label, type]) => {
            const isChanged = changed.some(([c]) => c === k)
            return (
              <div key={k} className="space-y-2">
                <Label htmlFor={`pcr-${k}`} className="font-semibold">{label}</Label>
                <Input id={`pcr-${k}`} type={type} value={values[k] || ''} aria-invalid={!!errors[k]} disabled={busy}
                  onChange={(e) => { setValues({ ...values, [k]: e.target.value }); setErrors({}) }} className="h-11 rounded-lg" />
                {errors[k] && <p role="alert" className="text-xs text-red-600">{errors[k]}</p>}
                {isChanged && (
                  <>
                    <Textarea id={`pcr-${k}-reason`} rows={2} maxLength={500} placeholder={`Why does your ${label.toLowerCase()} need to change?`} value={reasons[k] || ''} aria-invalid={!!errors[`${k}Reason`]} disabled={busy}
                      onChange={(e) => { setReasons({ ...reasons, [k]: e.target.value }); setErrors({}) }} aria-label={`Reason for changing ${label.toLowerCase()}`} />
                    {errors[`${k}Reason`] && <p role="alert" className="text-xs text-red-600">{errors[`${k}Reason`]}</p>}
                  </>
                )}
              </div>
            )
          })}
          <div className="space-y-2">
            <Label htmlFor="pcr-image" className="font-semibold">Profile photo</Label>
            <div className="flex items-center gap-3">
              {preview || current?.image ? <img src={preview || current.image} alt="" className="size-14 rounded-full object-cover outline -outline-offset-1 outline-black/10" /> : <span aria-hidden className="grid size-14 place-items-center rounded-full bg-slate-100 text-xs text-slate-400">None</span>}
              <input ref={fileRef} id="pcr-image" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={pick} disabled={busy} />
              <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => fileRef.current?.click()}>{photo ? 'Choose another' : 'Choose photo'}</Button>
              {photo && <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setPhoto(null)}>Remove</Button>}
            </div>
            {errors.image && <p role="alert" className="text-xs text-red-600">{errors.image}</p>}
            {imageChanged && (
              <>
                <Textarea rows={2} maxLength={500} placeholder="Why does your photo need to change?" aria-label="Reason for changing photo" value={reasons.image || ''} aria-invalid={!!errors.imageReason} disabled={busy}
                  onChange={(e) => { setReasons({ ...reasons, image: e.target.value }); setErrors({}) }} />
                {errors.imageReason && <p role="alert" className="text-xs text-red-600">{errors.imageReason}</p>}
              </>
            )}
          </div>
          {errors.form && <p role="alert" className="text-sm text-red-600">{errors.form}</p>}
          {serverError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{serverError}</p>}
        </form>
        <DialogFooter>
          <DialogCancelButton disabled={busy}>Cancel</DialogCancelButton>
          <Button type="submit" form="pcr-form" disabled={busy || hasPending}>{busy ? <Loader2 className="size-4 animate-spin" /> : 'Send for review'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function MyRequests({ requests, loading, error, onChanged }) {
  const [cancelling, setCancelling] = useState('')
  const [confirmCancelId, setConfirmCancelId] = useState('')
  async function confirmCancel() {
    if (!confirmCancelId) return
    const id = confirmCancelId
    setCancelling(id)
    const r = await apiClient.delete(`${PATH}/${id}`)
    setCancelling('')
    setConfirmCancelId('')
    if (!r.success) return toastError(r.error)
    toastSuccess('Request cancelled.')
    onChanged()
  }
  return (
    <section className="w-full" aria-labelledby="my-requests-h">
      <h2 id="my-requests-h" className="mb-2 text-sm font-semibold text-slate-700">Your change requests</h2>
      {loading ? <Loader2 className="size-5 animate-spin text-slate-400" aria-label="Loading requests" />
        : error ? <p role="alert" className="text-sm text-red-600">{error}</p>
        : !requests.length ? <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No requests yet.</p>
        : (
          <ul className="space-y-2">
            {requests.map((r) => (
              <li key={r.id} className="rounded-xl border border-border bg-white p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{Object.keys(r.fields).map((k) => LABEL[k]).join(', ')}</span>
                  <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold capitalize ${STATUS[r.status]}`}>{r.status}</span>
                </div>
                <p className="mt-1 text-xs text-slate-500">{new Date(r.submittedAt).toLocaleString()}</p>
                {r.rejectReason && <p className="mt-2 rounded-lg bg-red-50 p-2 text-xs text-red-800"><b>Reason:</b> {r.rejectReason}</p>}
                {r.status === 'pending' && (
                  <Button type="button" variant="outline" size="sm" className="mt-2" disabled={cancelling === r.id} onClick={() => setConfirmCancelId(r.id)}>
                    {cancelling === r.id ? <Loader2 className="size-4 animate-spin" /> : 'Cancel request'}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      <ConfirmDialog
        open={!!confirmCancelId}
        onOpenChange={(open) => { if (!open && !cancelling) setConfirmCancelId('') }}
        title="Cancel change request?"
        description="Are you sure you want to cancel this request? This action cannot be undone."
        confirmLabel="Confirm"
        cancelLabel="Keep request"
        onConfirm={confirmCancel}
        loading={!!cancelling}
        variant="destructive"
      />
    </section>
  )
}
