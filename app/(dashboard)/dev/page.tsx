'use client'

import { useEffect, useState } from 'react'
import type { ImportBatch } from '@/lib/types'

interface DevStats {
  batches: (ImportBatch & { account: { name: string; bank_name: string; iban: string } | null })[]
  transaction_count: number
  merchant_count: number
}

export default function DevPage() {
  const [stats, setStats] = useState<DevStats | null>(null)
  const [resetting, setResetting] = useState(false)
  const [resetMsg, setResetMsg] = useState('')

  const fetchStats = async () => {
    const res = await fetch('/api/dev/reset')
    const data = await res.json()
    setStats(data)
  }

  useEffect(() => { fetchStats() }, [])

  const handleReset = async () => {
    if (!confirm('Delete ALL transactions, accounts, merchants and import history? Categories are preserved.')) return
    setResetting(true)
    const res = await fetch('/api/dev/reset', { method: 'DELETE' })
    const data = await res.json()
    setResetMsg(data.message ?? 'Done')
    setResetting(false)
    fetchStats()
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dev Tools</h1>
        <p className="text-sm text-gray-500 mt-1">Development utilities — not available in production.</p>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: 'Import Batches', value: stats.batches.length },
            { label: 'Transactions', value: stats.transaction_count },
            { label: 'Merchants', value: stats.merchant_count },
          ].map(s => (
            <div key={s.label} className="bg-white rounded-xl border border-gray-200 p-5">
              <p className="text-3xl font-bold text-gray-900">{s.value}</p>
              <p className="text-sm text-gray-500 mt-1">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Import history */}
      {stats && stats.batches.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-200">
            <h2 className="font-semibold text-gray-900">Import History</h2>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="text-left px-5 py-3 font-medium text-gray-600">File</th>
                <th className="text-left px-5 py-3 font-medium text-gray-600">Account</th>
                <th className="text-left px-5 py-3 font-medium text-gray-600">Period</th>
                <th className="text-left px-5 py-3 font-medium text-gray-600">Balance</th>
                <th className="text-left px-5 py-3 font-medium text-gray-600">Status</th>
                <th className="text-left px-5 py-3 font-medium text-gray-600">Imported</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {stats.batches.map(b => (
                <tr key={b.id} className="hover:bg-gray-50">
                  <td className="px-5 py-3 font-medium text-gray-900">{b.filename}</td>
                  <td className="px-5 py-3 text-gray-500">{b.account?.bank_name ?? '—'}</td>
                  <td className="px-5 py-3 text-gray-500 text-xs">
                    {b.statement_from ?? '?'} → {b.statement_to ?? '?'}
                  </td>
                  <td className="px-5 py-3 text-gray-500 text-xs font-mono">
                    {b.opening_balance != null ? b.opening_balance.toFixed(2) : '?'} →{' '}
                    {b.closing_balance != null ? b.closing_balance.toFixed(2) : '?'}
                  </td>
                  <td className="px-5 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      b.status === 'done' ? 'bg-green-100 text-green-700' :
                      b.status === 'error' ? 'bg-red-100 text-red-700' :
                      'bg-yellow-100 text-yellow-700'
                    }`}>{b.status}</span>
                    {b.error_message && (
                      <p className="text-xs text-red-500 mt-0.5 max-w-xs truncate">{b.error_message}</p>
                    )}
                  </td>
                  <td className="px-5 py-3 text-gray-400 text-xs">
                    {new Date(b.imported_at).toLocaleString('en-BE')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Reset */}
      <div className="bg-white rounded-xl border border-red-200 p-5 space-y-3">
        <h2 className="font-semibold text-gray-900">Reset Database</h2>
        <p className="text-sm text-gray-500">
          Deletes all transactions, accounts, merchants, and import history. Categories are preserved. Cannot be undone.
        </p>
        {resetMsg && <p className="text-sm text-green-700 font-medium">{resetMsg}</p>}
        <button
          onClick={handleReset}
          disabled={resetting}
          className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-sm font-medium rounded-lg disabled:opacity-50"
        >
          {resetting ? 'Resetting…' : 'Reset all data'}
        </button>
      </div>
    </div>
  )
}
