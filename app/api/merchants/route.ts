import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = await createServerSupabaseClient()
  const { data, error } = await supabase
    .from('merchants')
    .select('*')
    .order('canonical_name')

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ merchants: data })
}

export async function POST(req: NextRequest) {
  const supabase = await createServerSupabaseClient()
  const body = await req.json()
  const { canonical_name, display_name } = body

  if (!canonical_name) {
    return NextResponse.json({ error: 'canonical_name required' }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('merchants')
    .upsert({ canonical_name, display_name }, { onConflict: 'canonical_name' })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ merchant: data })
}
