import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function ControlSecondaryActions({
  onExport,
  exportLoading = false,
  className,
}) {
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <Button
        type="button"
        variant="outline"
        className="cursor-pointer text-black hover:text-black dark:text-slate-100 dark:hover:text-white"
        loading={exportLoading}
        onClick={() => onExport?.()}
      >
        <Download className="size-4" />
        Export
      </Button>
    </div>
  )
}
