import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase/server'

export async function GET(req: NextRequest) {
  const supabase = await createServerSupabaseClient()
  const { searchParams } = new URL(req.url)

  const from = searchParams.get('from')
  const to = searchParams.get('to')
  const type = searchParams.get('type')
  const accountId = searchParams.get('account_id')
  const page = parseInt(searchParams.get('page') ?? '1')
  const limit = parseInt(searchParams.get('limit') ?? '50')
  const offset = (page - 1) * limit

  let query = supabase
    .from('transactions')
    .select(`
      *,
      merchant:merchants(id, canonical_name, display_name),
      categories:transaction_categories(
        is_auto,
        confidence,
        category:categories(id, name, color, icon)
      )
    `, { count: 'exact' })
    .order('date', { ascending: false })
    .range(offset, offset + limit - 1)

  if (from) query = query.gte('date', from)
  if (to) query = query.lte('date', to)
  if (type) query = query.eq('transaction_type', type)
  if (accountId) query = query.eq('account_id', accountId)

  const { data, error, count } = await query

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ transactions: data, total: count, page, limit })
}
