import { ExportCsvButton } from '@/components/shared/ExportCsvButton'

// Child: export selected rows — Parent: AdminLogsPage
export function AdminLogsExportBar({
  selectedCount = 0,
  disabled = true,
  loading = false,
  onExport,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-xs text-slate-500">
        {loading
          ? 'Preparing export…'
          : selectedCount > 0
            ? `${selectedCount} row${selectedCount === 1 ? '' : 's'} selected`
            : 'Select rows to export (header selects all matching filters)'}
      </p>
      <ExportCsvButton
        loading={loading}
        disabled={disabled || selectedCount === 0}
        onClick={onExport}
        label="Export Selected"
      />
    </div>
  )
}

export default AdminLogsExportBar
