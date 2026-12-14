import { Label } from '@/components/ui/label'
import { NativeSelect } from '@/components/ui/select'
import { FieldError } from '@/components/shared/FieldError'
import { HARDWARE_TYPE_OPTIONS } from '@/lib/validation/branchForms'
import { getDisplayId } from '@/lib/formatDisplayId'
import { fieldErrorClass } from '@/lib/validation/fieldErrors'
import { formatSlotLabel, parseSlotKey } from '@/lib/validation/hardwareSlots'
import {
  HARDWARE_MODES,
  hardwareModeForRole,
  hardwareModeHint,
} from '@/lib/validation/hardwarePolicy'
import { HardwareAvailabilityBoard } from '@/components/feature/branch/staff/HardwareAvailabilityBoard'

// Role-aware hardware UI: board + slots (IM/Cashier) or simple optional dropdown (phase-2).
export function StaffHardwareAssignFields({
  role,
  hardwareType,
  hardwareAssignments = [],
  hardwareOptions = [],
  hardwareLoading = false,
  scheduleReady = false,
  workingDays = null,
  scheduleStart = '',
  scheduleEnd = '',
  hardwareSearch = '',
  fieldErrors = {},
  onTypeChange,
  onSearchChange,
  onSelectDevice,
  onSelectSlot,
  onRemoveAssignment,
  onUnavailable,
  ids = {
    hardwareType: 'staff-hardware-type',
    hardwareDeviceId: 'staff-hardware',
  },
}) {
  const mode = hardwareModeForRole(role)
  const hint = hardwareModeHint(role)
  const useAvailabilityBoard =
    mode === HARDWARE_MODES.EXCLUSIVE || mode === HARDWARE_MODES.SHARED

  return (
    <>

      <div className="space-y-1.5 sm:col-span-2">
        <p className="text-xs text-slate-500">{hint}</p>

        {mode === HARDWARE_MODES.EXCLUSIVE ? (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 ring-1 ring-slate-100">
            Once assigned to an Inventory Manager, this device cannot be used by other staff.
          </p>
        ) : null}

        {mode === HARDWARE_MODES.SHARED ? (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600 ring-1 ring-slate-100">
            Choose an available time slot for each device during the staff member's shift.
          </p>
        ) : null}
      </div>


      {useAvailabilityBoard ? (
        <>
          <HardwareAvailabilityBoard
            role={role}
            devices={hardwareOptions}
            loading={hardwareLoading}
            scheduleReady={scheduleReady}
            workingDays={workingDays}
            scheduleStart={scheduleStart}
            scheduleEnd={scheduleEnd}
            search={hardwareSearch}
            hardwareType={hardwareType}
            hardwareAssignments={hardwareAssignments}
            onSearchChange={onSearchChange}
            onTypeChange={onTypeChange}
            onSelectDevice={onSelectDevice}
            onSelectSlot={onSelectSlot}
            onRemoveAssignment={onRemoveAssignment}
            onUnavailable={onUnavailable}
          />
          <FieldError message={fieldErrors.hardwareDeviceId} />
          <FieldError message={fieldErrors.hardwareSlotKey} />
        </>
      ) : (
        <>
          <div className="space-y-1.5">
            <Label htmlFor={ids.hardwareType}>Hardware type</Label>
            <NativeSelect
              id={ids.hardwareType}
              value={hardwareType || ''}
              disabled={!scheduleReady}
              onChange={(e) => onTypeChange?.(e.target.value)}
            >
              <option value="">All types</option>
              {HARDWARE_TYPE_OPTIONS.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={ids.hardwareDeviceId}>Hardware</Label>
            <NativeSelect
              id={ids.hardwareDeviceId}
              value=""
              onChange={(e) => {
                const device = hardwareOptions.find((item) => item.id === e.target.value)
                if (device) onSelectDevice?.(device)
              }}
              disabled={hardwareLoading || !scheduleReady}
              aria-invalid={Boolean(fieldErrors.hardwareDeviceId)}
              className={fieldErrorClass(fieldErrors.hardwareDeviceId)}
            >
              <option value="">Add a device</option>
              {hardwareOptions.filter((hw) =>
                !hardwareAssignments.some((item) => item.hardwareDeviceId === hw.id)
              ).map((hw) => (
                <option key={hw.id} value={hw.id}>
                  {hw.name}
                  {getDisplayId(hw) ? ` (${getDisplayId(hw)})` : ''}
                </option>
              ))}
            </NativeSelect>
            <FieldError message={fieldErrors.hardwareDeviceId} />
          </div>
        </>
      )}
      {hardwareAssignments.length > 0 && (
        <div className="space-y-2 sm:col-span-2">
          <p className="text-sm font-medium">Selected hardware</p>
          <ul className="flex flex-wrap gap-2">
            {hardwareAssignments.map((assignment) => {
              const { start, end } = parseSlotKey(assignment.slotKey)
              const slot = mode === HARDWARE_MODES.SHARED ? formatSlotLabel(start, end) : ''
              return (
                <li key={assignment.hardwareDeviceId} className="flex items-center gap-2 rounded-md border px-2 py-1 text-xs">
                  <span>{assignment.hardwareName || 'Hardware'}</span>
                  {slot && <span>{slot}</span>}
                  <button
                    type="button"
                    className="cursor-pointer text-muted-foreground underline hover:text-foreground"
                    aria-label={`Remove ${assignment.hardwareName || 'hardware'}`}
                    onClick={() => onRemoveAssignment?.(assignment.hardwareDeviceId)}
                  >
                    Remove
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </>
  )
}
