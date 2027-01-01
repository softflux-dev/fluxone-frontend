import { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogCancelButton,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ImageUploadField } from '@/components/shared/ImageUploadField'
import { FieldError } from '@/components/shared/FieldError'
import { fieldErrorClass } from '@/lib/validation/fieldErrors'
import { useFieldErrors } from '@/hooks/shared/useFieldErrors'
import { useFormBaseline } from '@/hooks/shared/useFormBaseline'
import { Eye, EyeOff } from 'lucide-react'
import { cn } from '@/lib/utils'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
function PasswordInput({ id, value, onChange, placeholder, autoComplete, invalid, className }) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <Input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        aria-invalid={invalid}
        allowSpecial
        className={cn('pr-10', className)}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? 'Hide password' : 'Show password'}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-500 hover:text-slate-700"
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  )
}


const PROFILE_FIELD_IDS = {
  name: 'profile-name',
  loginId: 'profile-login-id',
  currentPassword: 'profile-current-password',
  password: 'profile-password',
  confirmPassword: 'profile-confirm-password',
}

const PROFILE_FIELD_ORDER = [
  'name',
  'loginId',
  'currentPassword',
  'password',
  'confirmPassword',
]

const PROFILE_TABS = [
  { key: 'profile', label: 'Profile details' },
  { key: 'security', label: 'Security' },
]
const SECURITY_FIELDS = ['currentPassword', 'password', 'confirmPassword']

// Shared edit profile modal (Admin / BM / IM / etc.).
// View card never shows password — only this dialog does.
// Fields: Photo, Name, User ID or Email, Current Password (when changing), Password, Confirm.
export function ProfileEditDialog({
  open,
  onOpenChange,
  section,
  initialName = '',
  initialLoginId = '',
  initialImageUrl = null,
  onSubmit,
  loading = false,
}) 
{
  const [name, setName] = useState('')
  const [activeTab, setActiveTab] = useState('profile')
  const [loginId, setLoginId] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [image, setImage] = useState(null)
  const { fieldErrors, formError, setFormError, resetErrors, clearField, applyErrors } =
    useFieldErrors()
  const { captureBaseline, isDirty } = useFormBaseline(open)

  useEffect(() => {
    if (!open) return
    const snapshot = {
      name: initialName || '',
      loginId: initialLoginId || '',
      currentPassword: '',
      password: '',
      confirmPassword: '',
      image: null,
    }
    setActiveTab('profile')
    setName(snapshot.name)
    setLoginId(snapshot.loginId)
    setCurrentPassword('')
    setPassword('')
    setConfirmPassword('')
    setImage(null)
    resetErrors()
    captureBaseline(snapshot)
  }, [open, section, initialName, initialLoginId, captureBaseline, resetErrors])

  const securityOnly = section === 'security'
  const profileOnly = section === 'profile'

  function validateProfileForm() {
    const errors = {}
    const nextName = name.trim()
    const nextId = loginId.trim()
    const nextCurrent = currentPassword
    const nextPassword = password
    const nextConfirm = confirmPassword

    if (!securityOnly) {
      if (!nextName) errors.name = 'Name is required'
      if (!nextId) errors.loginId = 'Email is required'
      else if (!EMAIL_REGEX.test(nextId)) errors.loginId = 'Enter a valid email address'
    }

    const changingPassword = securityOnly || (!profileOnly && Boolean(nextPassword || nextConfirm || nextCurrent))
    if (changingPassword) {
      if (!nextCurrent) {
        errors.currentPassword = 'Current password is required to set a new password'
      }
      if (!nextPassword || nextPassword.length < 8) {
        errors.password = 'Password must be at least 8 characters'
      } else if (nextPassword.length > 72) {
        errors.password = 'Password must be at most 72 characters'
      } else if (nextCurrent && nextPassword === nextCurrent) {
        errors.password = 'New password must be different from current password'
      } else if (nextPassword !== nextConfirm) {
        errors.confirmPassword = 'Password and Confirm Password do not match'
      }
    }

    return {
      errors,
      nextName,
      nextId,
      nextCurrent,
      nextPassword,
      changingPassword,
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const { errors, nextName, nextId, nextCurrent, nextPassword, changingPassword } =
      validateProfileForm()
   if (Object.keys(errors).length) {
  const firstKey = PROFILE_FIELD_ORDER.find((k) => errors[k])
  setActiveTab(SECURITY_FIELDS.includes(firstKey) ? 'security' : 'profile')
  applyErrors(errors, PROFILE_FIELD_IDS, PROFILE_FIELD_ORDER)
  return
}
    resetErrors()

    const payload = securityOnly ? {} : { name: nextName, id: nextId }
    if (changingPassword) {
      payload.password = nextPassword
      payload.currentPassword = nextCurrent
    }
    if (!securityOnly && image instanceof File && image.size > 0) payload.image = image

    const result = await onSubmit?.(payload)
    if (result && result.success === false) {
      setFormError(result.error || 'Update failed')
      return
    }
    if (securityOnly) {
      setCurrentPassword('')
      setPassword('')
      setConfirmPassword('')
      return
    }
    onOpenChange?.(false)
  }
  const dirty = isDirty({ name, loginId, currentPassword, password, confirmPassword, image })

  const Footer = section ? 'div' : DialogFooter
  const form = (
    <>
      {formError ? (
        <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-100">
          {formError}
        </p>
      ) : null}

      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        {!securityOnly && (
          <div className={profileOnly ? 'grid gap-4 sm:grid-cols-2' : 'space-y-4'} hidden={!section && activeTab !== 'profile'}>
            <div className={profileOnly ? 'sm:col-span-2 sm:order-last' : undefined}>
              <ImageUploadField
                id="profile-image"
                label="Profile photo"
                optionalLabel="(optional)"
                value={image}
                existingImageUrl={initialImageUrl}
                onChange={setImage}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="profile-name">Name</Label>
              <Input
                id="profile-name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                  clearField('name')
                }}
                placeholder="Full name"
                autoComplete="name"
                aria-invalid={Boolean(fieldErrors.name)}
                className={fieldErrorClass(fieldErrors.name)}
              />
              <FieldError message={fieldErrors.name} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-login-id">Email</Label>
              <Input
                id="profile-login-id"
                type="email"
                value={loginId}
                onChange={(e) => {
                  setLoginId(e.target.value)
                  clearField('loginId')
                }}
                placeholder="name@example.com"
                autoComplete="email"
                aria-invalid={Boolean(fieldErrors.loginId)}
                className={fieldErrorClass(fieldErrors.loginId)}
              />
              <p className="text-xs text-slate-500">Used with your password at login.</p>
              <FieldError message={fieldErrors.loginId} />
            </div>
          </div>
        )}
        {!profileOnly && (
          <div className={securityOnly ? 'grid gap-4 lg:grid-cols-3' : 'space-y-4'} hidden={!section && activeTab !== 'security'}>
            <div className="space-y-1.5">
              <Label htmlFor="profile-current-password">Current Password</Label>
              <PasswordInput
                id="profile-current-password"
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value)
                  clearField('currentPassword')
                }}
                placeholder={securityOnly ? 'Current password' : 'Required only when setting a new password'}
                autoComplete="new-password"  // "new-password" stops Chrome/Google from autofilling the saved password in this field
                invalid={Boolean(fieldErrors.currentPassword)}
                className={fieldErrorClass(fieldErrors.currentPassword)}
              />
              <FieldError message={fieldErrors.currentPassword} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-password">New Password</Label>
              <PasswordInput
                id="profile-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  clearField('password')
                  clearField('confirmPassword')
                }}
                placeholder={securityOnly ? '8 to 72 characters' : 'Leave blank to keep current'}
                autoComplete="new-password"
                invalid={Boolean(fieldErrors.password)}
                className={fieldErrorClass(fieldErrors.password)}
              />
              <FieldError message={fieldErrors.password} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-confirm-password">Confirm New Password</Label>
              <PasswordInput
                id="profile-confirm-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value)
                  clearField('confirmPassword')
                }}
                placeholder="Repeat new password"
                autoComplete="new-password"
                invalid={Boolean(fieldErrors.confirmPassword)}
                className={fieldErrorClass(fieldErrors.confirmPassword)}
              />
              <p className="text-xs text-slate-500">
                After a temporary password from email, set your own password here.
              </p>
              <FieldError message={fieldErrors.confirmPassword} />
            </div>
          </div>
        )}

        <Footer className={section ? 'flex flex-wrap justify-end gap-2' : undefined}>
          {profileOnly && (
            <Button type="button" variant="outline" disabled={loading} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
          )}
          {!section && <DialogCancelButton disabled={loading} className="w-full sm:w-auto" />}
          <Button
            type="submit"
            loading={loading}
            variant="brand"
            className="w-full sm:w-auto"
          >
            {securityOnly ? 'Change password' : 'Save changes'}
          </Button>
        </Footer>
      </form>
    </>
  )

  if (section) return form

  return (
    <Dialog open={open} onOpenChange={onOpenChange} dirty={dirty}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>
            {profileOnly
                ? 'Update your photo, name and email.'
                : 'Update your photo, display name, and login ID. To change password, enter your current password plus a new one (leave blank to keep the current password). Role cannot be changed here.'}
          </DialogDescription>
        </DialogHeader>

        {!section && (
          <div role="tablist" className="flex gap-1 border-b">
            {PROFILE_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  '-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors',
                  activeTab === tab.key
                    ? 'border-purple-700 text-purple-800'
                    : 'border-transparent text-slate-600 hover:text-slate-900',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {form}
      </DialogContent>
    </Dialog>
  )
}