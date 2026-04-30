'use client'

import { useCallback, useState } from 'react'
import { useRouter } from 'next/navigation'

export function UploadDropzone() {
  const router = useRouter()
  const [dragging, setDragging] = useState(false)
  const [status, setStatus] = useState<'idle' | 'uploading' | 'done' | 'error'>('idle')
  const [message, setMessage] = useState('')

  const upload = useCallback(async (file: File) => {
    setStatus('uploading')
    setMessage(`Parsing "${file.name}" with Claude…`)

    const form = new FormData()
    form.append('file', file)

    try {
      const res = await fetch('/api/statements/upload', { method: 'POST', body: form })
      const data = await res.json()

      if (!res.ok) throw new Error(data.error ?? 'Upload failed')

      setStatus('done')
      setMessage(`Done — ${data.inserted} transactions imported, ${data.skipped} duplicates skipped.`)
      setTimeout(() => router.push('/'), 1500)
    } catch (err) {
      setStatus('error')
      setMessage(String(err))
    }
  }, [router])

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) upload(file)
  }, [upload])

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) upload(file)
  }

  return (
    <div className="w-full max-w-xl mx-auto">
      <label
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`flex flex-col items-center justify-center gap-3 p-12 rounded-2xl border-2 border-dashed cursor-pointer transition-colors ${
          dragging
            ? 'border-blue-500 bg-blue-50'
            : status === 'error'
            ? 'border-red-400 bg-red-50'
            : status === 'done'
            ? 'border-green-500 bg-green-50'
            : 'border-gray-300 hover:border-gray-400 bg-gray-50'
        }`}
      >
        <input
          type="file"
          accept=".pdf,.csv,.xlsx"
          className="hidden"
          onChange={onFileChange}
          disabled={status === 'uploading'}
        />

        {status === 'idle' && (
          <>
            <div className="text-4xl">📄</div>
            <p className="text-base font-medium text-gray-700">
              Drop your bank statement here
            </p>
            <p className="text-sm text-gray-500">PDF · CSV · XLSX — any bank</p>
          </>
        )}

        {status === 'uploading' && (
          <>
            <div className="h-8 w-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-blue-700">{message}</p>
          </>
        )}

        {status === 'done' && (
          <>
            <div className="text-4xl">✅</div>
            <p className="text-sm text-green-700">{message}</p>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="text-4xl">❌</div>
            <p className="text-sm text-red-700">{message}</p>
            <button
              onClick={(e) => { e.preventDefault(); setStatus('idle'); setMessage('') }}
              className="text-xs text-red-600 underline"
            >
              Try again
            </button>
          </>
        )}
      </label>
    </div>
  )
}
