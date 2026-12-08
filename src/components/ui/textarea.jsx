import { cn } from '@/lib/utils'
import { removeArabicScript } from '@/lib/validation/formValidators'
function Textarea({ className, onChange, ...props }) {
  function handleChange(event) {
    const field = event.target
    const filtered = removeArabicScript(field.value)
    if (filtered !== field.value) field.value = filtered
    onChange?.(event)
  }
  return (
    <textarea
      className={cn(
        'flex min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
      onChange={handleChange}
    />
  )
}

export { Textarea }
