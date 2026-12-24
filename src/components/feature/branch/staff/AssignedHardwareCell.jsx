import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown, Monitor, MonitorOff, Phone, Printer, ScanBarcode, X } from 'lucide-react'
import { displayHardwareRef, displayStaffRef } from '@/lib/formatDisplayId'
import { formatClockTime } from '@/lib/formatDateTime'

const deviceTypes = {
  Computers: { label: 'Computer', Icon: Monitor },
  Printers: { label: 'Printer', Icon: Printer },
  Scanners: { label: 'Scanner', Icon: ScanBarcode },
  Telephone: { label: 'Telephone', Icon: Phone },
}

function HardwareDetails({ row, assignments }) {
  const id = useId()
  const triggerRef = useRef(null)
  const popoverRef = useRef(null)
  const [open, setOpen] = useState(false)
  function positionPopover() {
    const popover = popoverRef.current
    const anchor = triggerRef.current?.getBoundingClientRect()
    if (!popover || !anchor) return

    const gap = 8
    const { clientWidth, clientHeight } = document.documentElement
    const width = Math.min(400, clientWidth - gap * 2)
    const below = clientHeight - anchor.bottom - gap * 2
    const above = anchor.top - gap * 2
    const placeBelow = below >= 170 || below >= above
    popover.style.width = `${width}px`
    popover.style.left = `${Math.max(gap, Math.min(anchor.left, clientWidth - width - gap))}px`
    popover.style.top = placeBelow ? `${anchor.bottom + gap}px` : 'auto'
    popover.style.bottom = placeBelow ? 'auto' : `${clientHeight - anchor.top + gap}px`
    popover.style.maxHeight = `${Math.max(0, placeBelow ? below : above)}px`
  }

  useEffect(() => {
    if (!open) return
    positionPopover()
    window.addEventListener('resize', positionPopover)
    window.addEventListener('scroll', positionPopover, true)
    return () => {
      window.removeEventListener('resize', positionPopover)
      window.removeEventListener('scroll', positionPopover, true)
    }
  }, [open])

  return (
    <div className="flex flex-wrap items-start gap-1.5 text-xs">
      <div className="flex min-w-0 flex-col gap-1">
        {assignments.slice(0, 2).map((assignment) => {
          const type = deviceTypes[assignment.hardwareType]
          const Icon = type?.Icon || Monitor
          return (
            <span key={assignment.hardwareDeviceId} className="inline-flex items-center gap-1 text-foreground">
              <Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
              {type?.label || assignment.hardwareType || 'Hardware'}
            </span>
          )
        })}
      </div>
      <button
        ref={triggerRef}
        type="button"
        popoverTarget={id}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`View assigned hardware for ${row.fullName || 'employee'}`}
        onClick={positionPopover}
        className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 font-medium text-foreground hover:bg-accent aria-expanded:bg-primary/10 dark:bg-muted"
      >
        {assignments.length} {assignments.length === 1 ? 'device' : 'devices'}
        <ChevronDown className="size-3" aria-hidden="true" />
      </button>
      <div
        id={id}
        ref={popoverRef}
        popover="auto"
        role="dialog"
        aria-labelledby={`${id}-title`}
        onToggle={(event) => setOpen(event.newState === 'open')}
        className="fixed m-0 overflow-auto rounded-xl border border-border bg-card p-3.5 text-card-foreground shadow-lg"
      >
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <h3 id={`${id}-title`} className="text-sm font-semibold">Assigned Hardware Details</h3>
            <p className="text-xs text-muted-foreground">{row.fullName} · <span className="text-primary">{displayStaffRef(row)}</span></p>
          </div>
          <button
            type="button"
            popoverTarget={id}
            popoverTargetAction="hide"
            aria-label="Close hardware details"
            className="cursor-pointer rounded p-1 text-muted-foreground hover:bg-muted"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border text-muted-foreground">
            <tr>
              <th scope="col" className="pb-1.5 pr-2 font-medium">Device</th>
              <th scope="col" className="pb-1.5 pr-2 font-medium">Type</th>
              <th scope="col" className="pb-1.5 font-medium">Time slot</th>
            </tr>
          </thead>
          <tbody>
            {assignments.map((assignment) => {
              const start = formatClockTime(assignment.allocationStart)
              const end = formatClockTime(assignment.allocationEnd)
              const slot = start && end ? `${start} – ${end}` : assignment.hardwareAllocatedSlot
              const deviceId = displayHardwareRef(assignment)
              return (
                <tr key={assignment.hardwareDeviceId} className="align-top">
                  <td className="break-words py-2 pr-2 font-medium">
                    {assignment.hardwareName || assignment.hardwareCode || 'Hardware'}
                    {deviceId !== '—' && <span className="block font-normal text-primary">{deviceId}</span>}
                  </td>
                  <td className="py-2 pr-2">{deviceTypes[assignment.hardwareType]?.label || assignment.hardwareType || '—'}</td>
                  <td className="py-2">{slot || '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function AssignedHardwareCell({ row }) {
  const assignments = row.hardwareAssignments ?? (
    row.hardwareDeviceId || row.hardwareName || row.hardwareCode ? [{
      ...row,
      allocationStart: row.hardwareAllocationStart,
      allocationEnd: row.hardwareAllocationEnd,
    }] : []
  )
  if (!assignments.length) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        <MonitorOff className="size-3.5" aria-hidden="true" /> Not assigned
      </span>
    )
  }

  return <HardwareDetails row={row} assignments={assignments} />
}
