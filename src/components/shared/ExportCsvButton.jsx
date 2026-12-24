import { Download, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function ExportCsvButton({
  onClick,
  disabled = false,
  loading = false,
  label = 'Export',
  title,
  format = 'csv',
  size = 'sm',
  className,
}) {
  const isPdf = format === 'pdf'
  const Icon = isPdf ? FileText : Download
  const resolvedTitle =
    title ||
    (isPdf ? 'Export data to PDF' : 'Export data to Excel / CSV')

  return (
    <Button
      type="button"
      variant="outline"
      size={size}
      onClick={onClick}
      disabled={disabled}
      loading={loading}
      title={resolvedTitle}
      className={cn(
        'min-w-20 gap-1.5 rounded-md bg-transparent text-xs font-medium',
        size === 'sm' && 'h-8',
        'border-slate-200 text-slate-900 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800 dark:hover:text-white',
        'disabled:opacity-50',
        className,
      )}
    >
      {!loading && <Icon aria-hidden="true" className="size-3.5 shrink-0" />}
      {label}
    </Button>
  )
}

export default ExportCsvButton
