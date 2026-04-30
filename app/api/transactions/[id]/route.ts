import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase/server'

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = await createServerSupabaseClient()
  const body = await req.json()

  const { merchant_id, category_id, apply_to_pattern } = body

  // Update merchant on the transaction
  if (merchant_id !== undefined) {
    const { error } = await supabase
      .from('transactions')
      .update({ merchant_id })
      .eq('id', id)

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Replace category assignment
  if (category_id !== undefined) {
    await supabase.from('transaction_categories').delete().eq('transaction_id', id)

    if (category_id !== null) {
      await supabase.from('transaction_categories').insert({
        transaction_id: id,
        category_id,
        is_auto: false,
      })
    }
  }

  // Apply merchant + category to all transactions matching the same pattern
  if (apply_to_pattern && merchant_id) {
    const { data: tx } = await supabase
      .from('transactions')
      .select('description_raw')
      .eq('id', id)
      .single()

    if (tx) {
      const pattern = tx.description_raw.split('\n')[0].trim()
      if (pattern) {
        const { data: matches } = await supabase
          .from('transactions')
          .select('id')
          .like('description_raw', `${pattern}%`)
          .neq('id', id)

        if (matches && matches.length > 0) {
          const ids = matches.map(m => m.id)
          await supabase.from('transactions').update({ merchant_id }).in('id', ids)

          if (category_id) {
            for (const matchId of ids) {
              await supabase.from('transaction_categories').upsert(
                { transaction_id: matchId, category_id, is_auto: false },
                { onConflict: 'transaction_id,category_id', ignoreDuplicates: true }
              )
            }
          }
        }
      }
    }
  }

  return NextResponse.json({ ok: true })
}
