import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase/server'

export async function DELETE() {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ error: 'Not available in production' }, { status: 403 })
  }

  const supabase = await createServerSupabaseClient()
  const nil = '00000000-0000-0000-0000-000000000000'

  // Order matters — respect foreign key constraints
  await supabase.from('transaction_categories').delete().neq('transaction_id', nil)
  await supabase.from('transactions').delete().neq('id', nil)
  await supabase.from('merchant_aliases').delete().neq('id', nil)
  await supabase.from('merchant_categories').delete().neq('merchant_id', nil)
  await supabase.from('merchants').delete().neq('id', nil)
  await supabase.from('import_batches').delete().neq('id', nil)
  await supabase.from('accounts').delete().neq('id', nil)

  return NextResponse.json({ ok: true, message: 'All data cleared (categories preserved)' })
}

export async function GET() {
  const supabase = await createServerSupabaseClient()

  const [batches, transactions, merchants] = await Promise.all([
    supabase.from('import_batches').select('*, account:accounts(name, bank_name, iban)').order('imported_at', { ascending: false }),
    supabase.from('transactions').select('id', { count: 'exact', head: true }),
    supabase.from('merchants').select('id', { count: 'exact', head: true }),
  ])

  return NextResponse.json({
    batches: batches.data ?? [],
    transaction_count: transactions.count ?? 0,
    merchant_count: merchants.count ?? 0,
  })
}
