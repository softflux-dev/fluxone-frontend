import { PageHeader } from '@/components/shared/PageHeader'
import { SurfaceCard } from '@/components/shared/SurfaceCard'
import { UserAvatar } from '@/components/shared/UserAvatar'
import { Button } from '@/components/ui/button'
import { apiClient } from '@/api/api'
import { endpoints } from '@/api/endpoints'
import { PerformanceSummaryCards } from '@/components/feature/branch/performance/PerformanceSummaryCards'
import { PerformanceHistoryTimeline } from '@/components/feature/branch/performance/PerformanceHistoryTimeline'
import { PerformanceTrendChart } from '@/components/feature/branch/performance/PerformanceTrendChart'
import { useEffect, useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { ProfileCard } from '@/components/feature/profile/ProfileCard'
import { ProfileEditDialog } from '@/components/feature/profile/ProfileEditDialog'
import { MotionHeader, MotionReveal } from '@/components/shared/MotionReveal'
import { useAuthSession } from '@/hooks/shared/useAuthSession'
import { formatLoginExpires, getTokenExpiryDate } from '@/lib/authToken'
import { roleDisplayName } from '@/lib/nav'
import { homePathForRole, INVENTORY_ROLES, BRANCH_ROLES, PHASE2_ROLES, PATHS } from '@/router/paths'
import { useAppDispatch } from '@/rtk/hooks'
import { updateProfile } from '@/rtk/features/auth/authSlice'
import { toastError, toastSuccess } from '@/lib/toast'

//
// Shared profile page for Branch Manager and Inventory Manager.
// Matches the signed-in details card layout (no email row).
//
export function ProfilePage() {
  const dispatch = useAppDispatch()
  const { user, role, expiresAt, isAuthenticated } = useAuthSession()
  const [editOpen, setEditOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const imageUrl = user?.imageUrl || null
  const isInventory = INVENTORY_ROLES.includes(role)
  const tabbedProfile = isInventory || BRANCH_ROLES.includes(role)
  const allowed =
    tabbedProfile ||
    PHASE2_ROLES.includes(role)

  const loginExpires = useMemo(() => {
    return formatLoginExpires(getTokenExpiryDate())
  }, [expiresAt])

  if (!isAuthenticated) {
    return <Navigate to={PATHS.login} replace />
  }

  if (!allowed) {
    return <Navigate to={homePathForRole(role)} replace />
  }

  const name = user?.name || user?.fullName || 'User'
  const loginId = user?.email || ''
  const roleLabel = roleDisplayName(role).toLowerCase()

  async function handleSave(fields) {
    setSaving(true)
    try {
      const result = await dispatch(updateProfile(fields))
      if (updateProfile.fulfilled.match(result)) {
        toastSuccess(
          result.payload?.passwordUpdated
            ? 'Profile updated. New password saved — use it next time you sign in.'
            : 'Profile updated',
        )
        return { success: true, data: result.payload }
      }
      const error = result.payload || result.error?.message || 'Update failed'
      toastError(error)
      return {
        success: false,
        error,
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      {tabbedProfile ? (
        <ManagerProfile
          key={role + user?.id}
          showPerformance={isInventory}
          name={name}
          email={loginId}
          imageUrl={imageUrl}
          role={roleDisplayName(role)}
          loginExpires={loginExpires}
          onSave={handleSave}
          saving={saving}
        />
      ) : (
        <div className="mx-auto flex w-full max-w-lg flex-col items-center gap-4 px-0 pb-8 pt-1 sm:gap-6 sm:pb-10 sm:pt-4">
          <MotionHeader className="w-full text-left">
            <p className="text-sm text-slate-400">Signed-in {roleLabel} details.</p>
          </MotionHeader>
          <MotionReveal className="flex w-full justify-center px-0">
            <ProfileCard
              name={name}
              loginId={loginId}
              role={role}
              loginExpires={loginExpires}
              onEdit={() => setEditOpen(true)}
              imageUrl={imageUrl}
            />
          </MotionReveal>
        </div>
      )}
      {!tabbedProfile && (
        <ProfileEditDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          initialName={name}
          initialLoginId={loginId}
          initialImageUrl={imageUrl}
          loading={saving}
          onSubmit={handleSave}
        />
      )}
    </>
  )
}

function ManagerProfile({ name, email, imageUrl, role, loginExpires, onSave, saving, showPerformance }) {
  const tabs = showPerformance ? ['Profile Info', 'Security', 'Performance'] : ['Personal Info', 'Security']
  const [editing, setEditing] = useState(false)
  const [activeTab, setActiveTab] = useState(0)

  function handleTabKey(event) {
    const next = { ArrowRight: (activeTab + 1) % tabs.length, ArrowLeft: (activeTab + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    event.currentTarget.children[next].focus()
    setActiveTab(next)
  }

  return (
    <div className="space-y-6 pb-8">
      <MotionHeader>
        <PageHeader eyebrow="Account" title="Profile" description={showPerformance ? "Profile information, account security and performance" : "Personal information and account security"} />
      </MotionHeader>

      <MotionReveal>
        <SurfaceCard bodyClassName="space-y-5">
          <div className="flex items-center gap-4">
            <UserAvatar name={name} loginId={email} imageUrl={imageUrl} className="size-16 shrink-0" fallbackClassName="text-xl" />
            <div className="min-w-0">
              <h2 className="break-words text-xl font-bold">{name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{role}</p>
            </div>
          </div>

          <div role="tablist" aria-label="Profile" onKeyDown={handleTabKey} className="flex gap-1 overflow-x-auto border-b border-border">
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
                className="-mb-px shrink-0 cursor-pointer border-b-2 border-transparent px-1.5 py-2.5 text-xs sm:text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-selected:border-primary aria-selected:text-foreground sm:px-3.5"
              >
                {label}
              </button>
            ))}
          </div>

          <section role="tabpanel" id="profile-panel-0" aria-labelledby="profile-tab-0" hidden={activeTab !== 0} tabIndex={0}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">{tabs[0]}</h2>
                <p className="mt-1 text-sm text-muted-foreground">Manage your photo, name and login email.</p>
              </div>
              {!editing && (
                <Button type="button" onClick={() => setEditing(true)}>Edit profile</Button>
              )}
            </div>
            {editing && (
              <div className="mt-4">
                <ProfileEditDialog
                  open
                  section="profile"
                  initialName={name}
                  initialLoginId={email}
                  initialImageUrl={imageUrl}
                  onOpenChange={setEditing}
                  onSubmit={onSave}
                  loading={saving}
                />
              </div>
            )}
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              {[...(!editing ? [['Name', name], ['Email', email]] : []), ['Role', role], ['Login expires', loginExpires]].map(([label, value]) => (
                <div key={label} className="min-w-0">
                  <dt className="mb-2 text-sm font-semibold">{label}</dt>
                  <dd className="rounded-lg border border-border bg-muted/50 px-3 py-2.5 text-sm wrap-anywhere">{value || '\u2014'}</dd>
                </div>
              ))}
            </dl>
          </section>

          <div role="tabpanel" id="profile-panel-1" aria-labelledby="profile-tab-1" hidden={activeTab !== 1} tabIndex={0}>
            <h2 className="text-lg font-semibold">Security</h2>
            <p className="mb-5 mt-1 text-sm text-muted-foreground">Use your current password to set a new one.</p>
            {activeTab === 1 && (
              <ProfileEditDialog open section="security" loading={saving} onSubmit={onSave} />
            )}
          </div>

          {showPerformance && (
            <div role="tabpanel" id="profile-panel-2" aria-labelledby="profile-tab-2" hidden={activeTab !== 2} tabIndex={0}>
              <h2 className="text-lg font-semibold">Performance</h2>
              {activeTab === 2 && <MyPerformance />}
            </div>
          )}
        </SurfaceCard>
      </MotionReveal>

    </div>
  )
}

function MyPerformance() {
  const [result, setResult] = useState(null)
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(5)
  const [expanded, setExpanded] = useState(null)
  const [highlight, setHighlight] = useState(null)

  useEffect(() => {
    let active = true
    apiClient.get(endpoints.dashboard.myPerformance, { page, limit })
      .then(response => { if (active) setResult(response) })
      .catch(() => { if (active) setResult({ success: false }) })
    return () => { active = false }
  }, [page, limit])

  function showPage(next, size = limit) {
    if (next !== page || size !== limit) setResult(null)
    setPage(next)
    setLimit(size)
    setExpanded(null)
    setHighlight(null)
  }

  if (!result) return <p role="status" className="mt-3 text-sm text-muted-foreground">Loading performance...</p>
  if (!result.success) return <p role="alert" className="mt-3 text-sm text-destructive">Could not load your performance. Reopen this tab to retry.</p>
  const record = result.data
  if (record?.score == null) return (
    <div className="mt-4 rounded-xl border border-dashed border-border bg-muted/40 px-4 py-10 text-center">
      <p className="font-semibold">Not scored yet</p>
      <p className="mt-1 text-sm text-muted-foreground">Your results will appear here after your first evaluation.</p>
    </div>
  )
  const { summary, chart, timeline } = record
  if (!summary) return <p className="mt-3">Current score: {record.score}% ({record.ratingLabel})</p>

  function selectPoint(id) {
    const index = chart.points.findIndex(point => point.evaluationId === id)
    if (index < 0) return
    showPage(Math.floor((chart.points.length - index - 1) / limit) + 1)
    setHighlight(id)
  }

  return (
    <div className="mt-4 min-w-0 space-y-4">
      <PerformanceSummaryCards summary={summary} />
      <PerformanceTrendChart chart={chart} onPointClick={selectPoint} />
      <PerformanceHistoryTimeline
        timeline={timeline}
        pageSize={limit}
        expandedId={expanded}
        highlightId={highlight}
        onToggleExpand={(id) => {
          setExpanded(id === (highlight ?? expanded) ? null : id)
          setHighlight(null)
        }}
        onPageChange={next => showPage(next)}
        onPageSizeChange={size => showPage(1, size)}
      />
    </div>
  )
}
