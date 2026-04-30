'use client'

import { useState, useRef, useEffect } from 'react'
import type { Merchant, Category, Transaction } from '@/lib/types'

interface Props {
  transaction: Transaction
  merchants: Merchant[]
  categories: Category[]
  onSave: (txId: string, merchantId: string | null, categoryId: string | null, applyToAll: boolean) => Promise<void>
}

export function MerchantBadge({ transaction, merchants, categories, onSave }: Props) {
  const [open, setOpen] = useState(false)
  const [merchantId, setMerchantId] = useState<string | null>(transaction.merchant_id ?? null)
  const [categoryId, setCategoryId] = useState<string | null>(
    transaction.categories?.[0]?.category?.id ?? null
  )
  const [saving, setSaving] = useState(false)
  const [newMerchant, setNewMerchant] = useState('')
  const ref = useRef<HTMLDivElement>(null)

  const merchant = merchants.find(m => m.id === merchantId)
  const category = categories.find(c => c.id === categoryId) ??
    categories.find(c => c.id === transaction.categories?.[0]?.category?.id)

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const handleSave = async (applyToAll: boolean) => {
    setSaving(true)
    await onSave(transaction.id, merchantId, categoryId, applyToAll)
    setSaving(false)
    setOpen(false)
  }

  const handleCreateMerchant = async () => {
    if (!newMerchant.trim()) return
    const res = await fetch('/api/merchants', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ canonical_name: newMerchant.trim() }),
    })
    const data = await res.json()
    if (data.merchant) {
      setMerchantId(data.merchant.id)
      setNewMerchant('')
      merchants.push(data.merchant)
    }
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-1.5 text-xs rounded-full px-2.5 py-1 border border-gray-200 hover:border-gray-400 transition-colors bg-white"
      >
        {category && (
          <span style={{ color: category.color ?? undefined }}>{category.icon}</span>
        )}
        <span className="text-gray-700 font-medium">
          {merchant?.canonical_name ?? '+ Label'}
        </span>
        {category && <span className="text-gray-400">{category.name}</span>}
      </button>

      {open && (
        <div className="absolute left-0 top-8 z-50 w-72 bg-white rounded-xl shadow-xl border border-gray-200 p-3 space-y-3">
          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Merchant</label>
            <select
              value={merchantId ?? ''}
              onChange={e => setMerchantId(e.target.value || null)}
              className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">— none —</option>
              {merchants.map(m => (
                <option key={m.id} value={m.id}>{m.canonical_name}</option>
              ))}
            </select>
            <div className="mt-1.5 flex gap-1">
              <input
                value={newMerchant}
                onChange={e => setNewMerchant(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleCreateMerchant()}
                placeholder="New merchant…"
                className="flex-1 text-xs border border-gray-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-400"
              />
              <button
                onClick={handleCreateMerchant}
                className="text-xs px-2 py-1 bg-gray-100 hover:bg-gray-200 rounded-lg"
              >
                Add
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Category</label>
            <select
              value={categoryId ?? ''}
              onChange={e => setCategoryId(e.target.value || null)}
              className="mt-1 w-full text-sm border border-gray-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">— none —</option>
              {categories.map(c => (
                <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
              ))}
            </select>
          </div>

          <div className="flex gap-2 pt-1">
            <button
              onClick={() => handleSave(false)}
              disabled={saving}
              className="flex-1 text-xs py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium disabled:opacity-50"
            >
              Save
            </button>
            <button
              onClick={() => handleSave(true)}
              disabled={saving}
              className="flex-1 text-xs py-1.5 bg-gray-800 hover:bg-gray-900 text-white rounded-lg font-medium disabled:opacity-50"
              title="Apply this merchant + category to all transactions with a similar description"
            >
              Apply to all
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
