import { useMemo, useState } from 'react'
import { PageHeader } from '@/components/shared/PageHeader'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { UserAvatar } from '@/components/shared/UserAvatar'
import { Button } from '@/components/ui/button'
import { roleDisplayName } from '@/lib/nav'
import { ChangeRequestDialog, MyRequests, useProfileRequests } from '@/components/feature/profile/ProfileChangeRequests'
import { MotionHeader, MotionReveal } from '@/components/shared/MotionReveal'
import { useAuthSession } from '@/hooks/shared/useAuthSession'
import { formatLoginExpires, getTokenExpiryDate } from '@/lib/authToken'

const tabs = ['Personal Info', 'Change Requests']

// Company Admin details are changed through a change request the Super Admin reviews (password lives in Settings).
export function AdminProfilePage() {
  const { user, expiresAt } = useAuthSession()
  const [editOpen, setEditOpen] = useState(false)
  const { loading, error, current, requests, reload } = useProfileRequests()
  const loginExpires = useMemo(() => formatLoginExpires(getTokenExpiryDate()), [expiresAt])
  const hasPending = requests.some((r) => r.status === 'pending')

  const [activeTab, setActiveTab] = useState(0)
  const name = current?.name || user?.name || 'Admin'
  const email = current?.email || user?.email || user?.id || ''
  const role = roleDisplayName('b2b_admin')

  function handleTabKey(event) {
    const next = { ArrowRight: 1 - activeTab, ArrowLeft: 1 - activeTab, Home: 0, End: 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    event.currentTarget.children[next].focus()
    setActiveTab(next)
  }

  return (
    <div className="space-y-6 pb-8">
      <MotionHeader>
        <PageHeader eyebrow="Account" title="Profile" description="Personal information and profile change requests" />
      </MotionHeader>

      <MotionReveal>
        <SurfaceCard bodyClassName="space-y-5">
          <div className="flex items-center gap-4">
            <UserAvatar name={name} loginId={email} imageUrl={user?.imageUrl || null} className="size-16 shrink-0" fallbackClassName="text-xl" />
            <div className="min-w-0">
              <h2 className="break-words text-xl font-bold">{name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{role}</p>
            </div>
          </div>

          <div role="tablist" aria-label="Profile" onKeyDown={handleTabKey} className="flex gap-1 border-b border-border">
            {tabs.map((label, index) => (
              <button
                key={label}
                type="button"
                role="tab"
                id={`profile-tab-${index}`}
                aria-selected={activeTab === index}
                aria-controls={`profile-panel-${index}`}
                tabIndex={activeTab === index ? 0 : -1}
                onClick={() => setActiveTab(index)}
                className="-mb-px cursor-pointer border-b-2 border-transparent px-2 py-2.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-selected:border-primary aria-selected:text-foreground sm:px-3.5"
              >
                {label}
              </button>
            ))}
          </div>

          <section role="tabpanel" id="profile-panel-0" aria-labelledby="profile-tab-0" hidden={activeTab !== 0} tabIndex={0}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">Personal Info</h2>
                <p className="mt-1 text-sm text-muted-foreground">Changes are sent to the Super Admin for review.</p>
              </div>
              <Button type="button" onClick={() => setEditOpen(true)}>
                Request changes
              </Button>
            </div>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              {[['Name', name], ['Email', email], ['Role', role], ['Login expires', loginExpires]].map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="mb-2 text-sm font-semibold">{label}</dt>
                  <dd className="rounded-lg border border-border bg-muted/50 px-3 py-2.5 text-sm wrap-anywhere">{value || '\u2014'}</dd>
                </div>
              ))}
            </dl>
          </section>

          <div role="tabpanel" id="profile-panel-1" aria-labelledby="profile-tab-1" hidden={activeTab !== 1} tabIndex={0}>
            <MyRequests requests={requests} loading={loading} error={error} onChanged={reload} />
          </div>
        </SurfaceCard>
      </MotionReveal>

      <ChangeRequestDialog open={editOpen} onOpenChange={setEditOpen} current={current} hasPending={hasPending} onSubmitted={reload} />
    </div>
  )
}
