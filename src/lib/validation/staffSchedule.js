import { formatClockTime } from '@/lib/formatDateTime'
import {
  normalizeWorkingDays,
} from '@/lib/validation/branchForms'

// Parse HH:MM or HH:MM:SS to minutes since midnight; returns null if empty/invalid.
export function parseTimeToMinutes(value) {
  const seconds = parseTimeToSeconds(value)
  return seconds == null ? null : Math.floor(seconds / 60)
}

function parseTimeToSeconds(value) {
  if (value == null || value === '') return null
  const text = String(value).trim()
  const match = text.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/)
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  const seconds = Number(match[3] || 0)
  if (hours > 23 || minutes > 59 || seconds > 59) return null
  return (hours * 60 + minutes) * 60 + seconds
}

function formatMinutesLabel(minutes) {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return formatClockTime(`${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`)
}

function hasValue(value) {
  return value != null && String(value).trim() !== ''
}

function isSubsetOfDays(staffDays, branchDays) {
  const branch = new Set(normalizeWorkingDays(branchDays))
  if (!branch.size) return true
  return normalizeWorkingDays(staffDays).every((d) => branch.has(d))
}

// Soft UI note when admin has not configured branch hours yet.
export function getBranchHoursSoftWarning(branchHours) {
  if (!branchHours) return null
  if (hasValue(branchHours.openingTime) && hasValue(branchHours.closingTime)) return null
  return 'Branch opening hours are not set — shift is not limited to a branch window.'
}

// Validate staff working days ⊆ branch calendar
export function validateStaffWorkingDaysFields(fields, branchHours = null) {
  const errors = {}
  const days = normalizeWorkingDays(fields.workingDays)
  if (!days.length) {
    errors.workingDays = 'Select at least one working day'
    return errors
  }
  const branchDays = normalizeWorkingDays(branchHours?.workingDays)
  if (branchDays.length && !isSubsetOfDays(days, branchDays)) {
    errors.workingDays = `Working days must be within branch days (${branchDays.join(', ')})`
  }
  return errors
}

// Validate staff shift + break window → field map
export function validateStaffScheduleFields(fields, branchHours = null) {
  const errors = {}
  const start = parseTimeToSeconds(fields.scheduleStart)
  const end = parseTimeToSeconds(fields.scheduleEnd)
  const breakStart = parseTimeToSeconds(fields.scheduleBreakStart)
  const breakEnd = parseTimeToSeconds(fields.scheduleBreakEnd)

  const hasStart = fields.scheduleStart != null && String(fields.scheduleStart).trim() !== ''
  const hasEnd = fields.scheduleEnd != null && String(fields.scheduleEnd).trim() !== ''
  const hasBreakStart =
    fields.scheduleBreakStart != null && String(fields.scheduleBreakStart).trim() !== ''
  const hasBreakEnd =
    fields.scheduleBreakEnd != null && String(fields.scheduleBreakEnd).trim() !== ''

  if (hasStart !== hasEnd) {
    errors.scheduleEnd = 'Set both start and end time, or leave both empty'
  } else if (hasStart && hasEnd) {
    if (start == null || end == null) {
      errors.scheduleStart = 'Start and end time must be valid (HH:MM)'
    } else if (start >= end) {
      errors.scheduleEnd = 'End time must be after start time'
    } else if (
      branchHours &&
      hasValue(branchHours.openingTime) &&
      hasValue(branchHours.closingTime)
    ) {
      const open = parseTimeToSeconds(branchHours.openingTime)
      const close = parseTimeToSeconds(branchHours.closingTime)
      if (open != null && close != null && (start < open || end > close)) {
        errors.scheduleEnd = `Shift must be within branch hours (${formatMinutesLabel(Math.floor(open / 60))}–${formatMinutesLabel(Math.floor(close / 60))})`
      }
    }
  }

  if (hasBreakStart !== hasBreakEnd) {
    errors.scheduleBreakEnd = 'Set both break start and break end, or leave break empty'
  } else if (hasBreakStart && hasBreakEnd) {
    if (breakStart == null || breakEnd == null) {
      errors.scheduleBreakStart = 'Break times must be valid (HH:MM)'
    } else if (breakStart >= breakEnd) {
      errors.scheduleBreakEnd = 'Break end must be after break start'
    } else if (!hasStart || !hasEnd) {
      errors.scheduleBreakStart = 'Set shift start and end before adding a break'
    } else if (start < end && breakStart <= start && breakEnd >= end) {
      errors.scheduleBreakEnd = 'This break covers the entire shift. Please request leave instead.'
    } else if (breakStart < start || breakEnd > end) {
      errors.scheduleBreakStart = 'Break must fall within the shift (between start and end time)'
    } else if (breakEnd - breakStart > 2 * 60 * 60) {
      errors.scheduleBreakEnd = 'Breaks cannot exceed 2 hours.'
    }
  }

  return errors
}

export function validateStaffSchedule(fields, branchHours = null) {
  const errors = {
    ...validateStaffWorkingDaysFields(fields, branchHours),
    ...validateStaffScheduleFields(fields, branchHours),
  }
  return Object.values(errors)[0] || null
}

export const STAFF_FIELD_ORDER = [
  'fullName',
  'email',
  'contactEmail',
  'password',
  'role',
  'workingDays',
  'scheduleStart',
  'scheduleEnd',
  'scheduleBreakStart',
  'scheduleBreakEnd',
  'hardwareType',
  'hardwareDeviceId',
  'hardwareSlotKey',
]

// True when working days + shift are complete enough to query hardware availability.
export function isStaffScheduleReadyForHardware(fields) {
  const days = normalizeWorkingDays(fields?.workingDays)
  const hasStart = hasValue(fields?.scheduleStart)
  const hasEnd = hasValue(fields?.scheduleEnd)
  if (!days.length || !hasStart || !hasEnd) return false
  const start = parseTimeToMinutes(fields.scheduleStart)
  const end = parseTimeToMinutes(fields.scheduleEnd)
  return start != null && end != null && start < end
}

// Staff create/edit → field map
export function validateStaffFormFields(fields, { isEdit = false, branchHours = null } = {}) {
  const errors = {}
  const fullName = String(fields.fullName || '').trim()
  const loginId = String(fields.email || '').trim()
  const hasHardware = fields.hardwareAssignments?.length > 0 || Boolean(String(fields.hardwareDeviceId || '').trim())

  if (!fullName) errors.fullName = 'Name is required'
  else if (fullName.length < 2) errors.fullName = 'Name must be at least 2 characters'

 
const isCashier = fields.role === 'cashier'

if (!loginId) {
  errors.email = isCashier
    ? 'ID (login) is required'
    : 'Email is required'
} else if (isCashier) {
  if (loginId.length < 3) {
    errors.email = 'ID (login) must be at least 3 characters'
  } else if (/\s/.test(loginId)) {
    errors.email = 'ID (login) cannot contain spaces'
  }
} else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(loginId)) {
  errors.email = 'Please enter a valid email address'
}


  if (!fields.role) errors.role = 'System role is required'

  // Cashier logs in with the ID above; credentials are mailed to this address
  if (isCashier) {
    const contact = String(fields.contactEmail || '').trim()
    if (!contact && !isEdit) errors.contactEmail = 'Cashier email is required to send login credentials'
    else if (contact && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) errors.contactEmail = 'Please enter a valid email address'
  }

  // Inventory Manager gets a server-generated password by email
  const autoPassword = !isEdit && fields.role === 'inventory_manager'
  if (!isEdit && !autoPassword && (!fields.password || String(fields.password).length < 8)) {
    errors.password = 'Password must be at least 8 characters'
  }
  if (isEdit && fields.password && String(fields.password).length < 8) {
    errors.password = 'Password must be at least 8 characters'
  }

  const scheduleErrors = {
    ...validateStaffWorkingDaysFields(fields, branchHours),
    ...validateStaffScheduleFields(fields, branchHours),
  }

  // Hardware assignment requires a valid schedule first (all roles)
  if (hasHardware && !isStaffScheduleReadyForHardware(fields)) {
    if (!normalizeWorkingDays(fields.workingDays).length) {
      scheduleErrors.workingDays =
        scheduleErrors.workingDays || 'Select working days before assigning hardware'
    }
    if (!hasValue(fields.scheduleStart) || !hasValue(fields.scheduleEnd)) {
      scheduleErrors.scheduleEnd =
        scheduleErrors.scheduleEnd || 'Set shift start and end before assigning hardware'
    }
  }

  return {
    ...errors,
    ...scheduleErrors,
  }
}

export function validateStaffForm(fields, opts = {}) {
  const errors = validateStaffFormFields(fields, opts)
  for (const key of STAFF_FIELD_ORDER) {
    if (errors[key]) return errors[key]
  }
  return Object.values(errors)[0] || null
}

// Default staff days: empty — user picks from branch calendar
export function defaultStaffWorkingDays(_branchWorkingDays) {
  return []
}
