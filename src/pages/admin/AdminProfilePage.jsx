import { useMemo, useState } from 'react'
import { ProfileCard } from '@/components/feature/profile/ProfileCard'
import { ChangeRequestDialog, MyRequests, useProfileRequests } from '@/components/feature/profile/ProfileChangeRequests'
import { MotionHeader, MotionReveal } from '@/components/shared/MotionReveal'
import { useAuthSession } from '@/hooks/shared/useAuthSession'
import { formatLoginExpires, getTokenExpiryDate } from '@/lib/authToken'

// Company Admin details are changed through a change request the Super Admin reviews (password lives in Settings).
export function AdminProfilePage() {
  const { user, expiresAt } = useAuthSession()
  const [editOpen, setEditOpen] = useState(false)
  const { loading, error, current, requests, reload } = useProfileRequests()
  const loginExpires = useMemo(() => formatLoginExpires(getTokenExpiryDate()), [expiresAt])
  const hasPending = requests.some((r) => r.status === 'pending')

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col items-center gap-4 px-0 pb-8 pt-4 sm:gap-6 sm:pb-12 sm:pt-6">
      <MotionHeader className="w-full text-center">
        <p className="text-sm text-slate-400">Signed-in admin details. Changes are sent to the Super Admin for review.</p>
      </MotionHeader>

      <MotionReveal className="flex w-full justify-center px-0">
        <ProfileCard
          name={current?.name || user?.name || 'Admin'}
          loginId={current?.email || user?.email || user?.id || ''}
          role="b2b_admin"
          loginExpires={loginExpires}
          onEdit={() => setEditOpen(true)}
          imageUrl={user?.imageUrl || null}
        />
      </MotionReveal>

      <MyRequests requests={requests} loading={loading} error={error} onChanged={reload} />

      <ChangeRequestDialog open={editOpen} onOpenChange={setEditOpen} current={current} hasPending={hasPending} onSubmitted={reload} />
    </div>
  )
}

export default AdminProfilePage
