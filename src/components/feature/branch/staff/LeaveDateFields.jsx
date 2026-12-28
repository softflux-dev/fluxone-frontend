import { FieldError } from '@/components/shared/FieldError'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { fieldErrorClass } from '@/lib/validation/fieldErrors'

function LeaveDateInput({ id, label, min, value, onChange, error }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="date"
        min={min}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        className={fieldErrorClass(error)}
      />
      <FieldError message={error} />
    </div>
  )
}

export function LeaveDateFields({
  ids, startDate, endDate, startMin, endMin,
  setStartDate, setEndDate, fieldErrors, clearField,
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <LeaveDateInput
        id={ids.startDate}
        label="Start Date"
        min={startMin}
        value={startDate}
        onChange={(value) => {
          setStartDate(value)
          clearField('startDate')
        }}
        error={fieldErrors.startDate}
      />
      <LeaveDateInput
        id={ids.endDate}
        label="End Date"
        min={endMin}
        value={endDate}
        onChange={(value) => {
          setEndDate(value)
          clearField('endDate')
        }}
        error={fieldErrors.endDate}
      />
    </div>
  )
}
