'use client'

import { useState, useEffect, useCallback } from 'react'
import type { Transaction, Merchant, Category } from '@/lib/types'
import { formatAmount, formatDate } from '@/lib/utils'
import { MerchantBadge } from './MerchantBadge'

export function TransactionTable() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [merchants, setMerchants] = useState<Merchant[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)

  // Filters
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [typeFilter, setTypeFilter] = useState('')

  const fetchData = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ page: String(page), limit: '50' })
    if (from) params.set('from', from)
    if (to) params.set('to', to)
    if (typeFilter) params.set('type', typeFilter)

    const [txRes, mRes, cRes] = await Promise.all([
      fetch(`/api/transactions?${params}`).then(r => r.json()),
      fetch('/api/merchants').then(r => r.json()),
      fetch('/api/categories').then(r => r.json()),
    ])

    setTransactions(txRes.transactions ?? [])
    setTotal(txRes.total ?? 0)
    setMerchants(mRes.merchants ?? [])
    setCategories(cRes.categories ?? [])
    setLoading(false)
  }, [page, from, to, typeFilter])

  useEffect(() => { fetchData() }, [fetchData])

  const handleSave = async (txId: string, merchantId: string | null, categoryId: string | null, applyToAll: boolean) => {
    await fetch(`/api/transactions/${txId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ merchant_id: merchantId, category_id: categoryId, apply_to_pattern: applyToAll }),
    })
    fetchData()
  }

  const totalPages = Math.ceil(total / 50)

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-end">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-gray-500 font-medium">From</label>
          <input type="date" value={from} onChange={e => { setFrom(e.target.value); setPage(1) }}
            className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-gray-500 font-medium">To</label>
          <input type="date" value={to} onChange={e => { setTo(e.target.value); setPage(1) }}
            className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-gray-500 font-medium">Type</label>
          <select value={typeFilter} onChange={e => { setTypeFilter(e.target.value); setPage(1) }}
            className="text-sm border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500">
            <option value="">All</option>
            <option value="card_payment">Card payment</option>
            <option value="wire_transfer">Wire transfer</option>
            <option value="instant_transfer">Instant transfer</option>
            <option value="other">Other</option>
          </select>
        </div>
        <button onClick={() => { setFrom(''); setTo(''); setTypeFilter(''); setPage(1) }}
          className="text-xs text-gray-500 hover:text-gray-700 px-3 py-1.5 rounded-lg border border-gray-200 hover:border-gray-400">
          Clear
        </button>
        <span className="ml-auto text-sm text-gray-400">{total} transactions</span>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Date</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Description</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Counterparty</th>
              <th className="text-left px-4 py-3 font-medium text-gray-600">Label</th>
              <th className="text-right px-4 py-3 font-medium text-gray-600">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr><td colSpan={5} className="text-center py-12 text-gray-400">Loading…</td></tr>
            ) : transactions.length === 0 ? (
              <tr><td colSpan={5} className="text-center py-12 text-gray-400">No transactions. <a href="/upload" className="text-blue-600 hover:underline">Upload a statement</a></td></tr>
            ) : transactions.map(tx => (
              <tr key={tx.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{formatDate(tx.date)}</td>
                <td className="px-4 py-3 max-w-xs">
                  <p className="font-medium text-gray-900 truncate" title={tx.description_raw}>
                    {tx.description_clean ?? tx.description_raw}
                  </p>
                  {tx.payment_method && (
                    <p className="text-xs text-gray-400">{tx.payment_method}</p>
                  )}
                </td>
                <td className="px-4 py-3 text-gray-500 text-xs max-w-[160px]">
                  {tx.counterparty_name && (
                    <p className="font-medium text-gray-700 truncate">{tx.counterparty_name}</p>
                  )}
                  {tx.counterparty_iban && (
                    <p className="text-gray-400 font-mono truncate">{tx.counterparty_iban}</p>
                  )}
                </td>
                <td className="px-4 py-3">
                  <MerchantBadge
                    transaction={tx}
                    merchants={merchants}
                    categories={categories}
                    onSave={handleSave}
                  />
                </td>
                <td className={`px-4 py-3 text-right font-mono font-semibold whitespace-nowrap ${
                  tx.amount > 0 ? 'text-green-600' : 'text-gray-900'
                }`}>
                  {formatAmount(tx.amount, tx.currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
            className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50">
            ← Prev
          </button>
          <span className="text-sm text-gray-500">Page {page} of {totalPages}</span>
          <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
            className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg disabled:opacity-40 hover:bg-gray-50">
            Next →
          </button>
        </div>
      )}
    </div>
  )
}
