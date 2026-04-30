import { UploadDropzone } from '@/components/UploadDropzone'

export default function UploadPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Upload Statement</h1>
        <p className="text-sm text-gray-500 mt-1">
          Upload a bank statement in PDF or CSV format. Claude will parse and normalize all transactions automatically.
        </p>
      </div>
      <UploadDropzone />
      <div className="max-w-xl mx-auto text-xs text-gray-400 space-y-1">
        <p>✓ Works with any bank format — BNP Paribas, KBC, ING, Belfius, etc.</p>
        <p>✓ Duplicate transactions are automatically skipped (same bank reference)</p>
        <p>✓ Merchants and categories are auto-detected by Claude</p>
      </div>
    </div>
  )
}
