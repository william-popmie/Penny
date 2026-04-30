import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { parseStatement } from '@/lib/ai/parse-statement'

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData()
    const file = form.get('file') as File | null

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }

    const supabase = await createServerSupabaseClient()
    const fileBuffer = Buffer.from(await file.arrayBuffer())
    const mimeType = file.type || 'application/pdf'

    // 1. Upload raw file to Supabase Storage
    const storageKey = `statements/${Date.now()}-${file.name}`
    const { error: storageError } = await supabase.storage
      .from('statements')
      .upload(storageKey, fileBuffer, { contentType: mimeType })

    const fileUrl = storageError
      ? null
      : supabase.storage.from('statements').getPublicUrl(storageKey).data.publicUrl

    // 2. Create import batch record (status: processing)
    const { data: batch, error: batchError } = await supabase
      .from('import_batches')
      .insert({ filename: file.name, file_url: fileUrl, status: 'processing' })
      .select()
      .single()

    if (batchError) throw batchError

    try {
      // 3. Parse with Claude
      const parsed = await parseStatement(fileBuffer, mimeType, file.name)

      // 4. Upsert account by IBAN (or insert if no IBAN)
      let account
      if (parsed.account.iban) {
        const { data, error } = await supabase
          .from('accounts')
          .upsert(
            {
              iban: parsed.account.iban,
              bic: parsed.account.bic,
              bank_name: parsed.account.bank_name,
              currency: parsed.account.currency,
              account_type: parsed.account.account_type,
              name: `${parsed.account.bank_name} (${parsed.account.iban.slice(-4)})`,
            },
            { onConflict: 'iban' }
          )
          .select()
          .single()
        if (error) throw error
        account = data
      } else {
        const { data, error } = await supabase
          .from('accounts')
          .insert({
            iban: null,
            bic: parsed.account.bic,
            bank_name: parsed.account.bank_name,
            currency: parsed.account.currency,
            account_type: parsed.account.account_type,
            name: parsed.account.bank_name,
          })
          .select()
          .single()
        if (error) throw error
        account = data
      }

      if (!account) throw new Error('Failed to upsert account')

      // 5. Update batch with account + statement metadata
      await supabase.from('import_batches').update({
        account_id: account.id,
        statement_number: parsed.account.statement_number,
        statement_from: parsed.account.statement_from,
        statement_to: parsed.account.statement_to,
        opening_balance: parsed.account.opening_balance,
        closing_balance: parsed.account.closing_balance,
        status: 'done',
        parse_metadata: { transaction_count: parsed.transactions.length },
      }).eq('id', batch.id)

      return await insertTransactions(supabase, account.id, batch.id, parsed)

    } catch (parseError) {
      await supabase.from('import_batches').update({
        status: 'error',
        error_message: String(parseError),
      }).eq('id', batch.id)

      throw parseError
    }

  } catch (err) {
    console.error('Upload error:', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

type SupabaseClient = Awaited<ReturnType<typeof createServerSupabaseClient>>

async function insertTransactions(
  supabase: SupabaseClient,
  accountId: string,
  batchId: string,
  parsed: Awaited<ReturnType<typeof parseStatement>>
) {
  const { data: categoriesData } = await supabase.from('categories').select('id, name')
  const categoryByName = Object.fromEntries((categoriesData ?? []).map(c => [c.name, c.id]))

  let inserted = 0
  let skipped = 0

  for (const tx of parsed.transactions) {
    // Upsert merchant + alias + category link
    let merchantId: string | null = null
    if (tx.merchant_canonical) {
      const { data: merchant } = await supabase
        .from('merchants')
        .upsert({ canonical_name: tx.merchant_canonical }, { onConflict: 'canonical_name' })
        .select()
        .single()

      if (merchant) {
        merchantId = merchant.id

        // Upsert alias (first identifying line of description)
        const pattern = extractPattern(tx.description_raw, tx.merchant_canonical)
        if (pattern) {
          await supabase.from('merchant_aliases').upsert(
            { merchant_id: merchant.id, pattern },
            { onConflict: 'pattern', ignoreDuplicates: true }
          )
        }

        // Link merchant → category
        if (tx.merchant_category) {
          const catId = categoryByName[tx.merchant_category]
          if (catId) {
            await supabase.from('merchant_categories').upsert(
              { merchant_id: merchant.id, category_id: catId },
              { onConflict: 'merchant_id,category_id', ignoreDuplicates: true }
            )
          }
        }
      }
    }

    // Insert transaction — skip silently on duplicate bank_reference
    const { data: savedTx, error: txError } = await supabase
      .from('transactions')
      .insert({
        account_id: accountId,
        import_batch_id: batchId,
        date: tx.date,
        value_date: tx.value_date,
        sequence_number: tx.sequence_number,
        transaction_type_raw: tx.transaction_type_raw,
        description_raw: tx.description_raw,
        description_clean: tx.description_clean,
        communication: tx.communication,
        bank_reference: tx.bank_reference,
        amount: tx.amount,
        currency: 'EUR',
        payment_method: tx.payment_method,
        card_number_masked: tx.card_number_masked,
        counterparty_iban: tx.counterparty_iban,
        counterparty_bic: tx.counterparty_bic,
        counterparty_name: tx.counterparty_name,
        counterparty_address: tx.counterparty_address,
        transaction_type: tx.transaction_type,
        merchant_id: merchantId,
        is_transfer: tx.transaction_type === 'wire_transfer' || tx.transaction_type === 'instant_transfer',
      })
      .select('id')
      .single()

    if (txError) {
      if (txError.code === '23505') { skipped++; continue } // duplicate
      console.error('Transaction insert error:', txError)
      continue
    }

    inserted++

    // Link transaction → category
    if (savedTx && tx.merchant_category) {
      const catId = categoryByName[tx.merchant_category]
      if (catId) {
        await supabase.from('transaction_categories').upsert(
          { transaction_id: savedTx.id, category_id: catId, is_auto: true, confidence: 0.8 },
          { onConflict: 'transaction_id,category_id', ignoreDuplicates: true }
        )
      }
    }
  }

  return NextResponse.json({
    batch_id: batchId,
    account_id: accountId,
    inserted,
    skipped,
    total: parsed.transactions.length,
  })
}

function extractPattern(descriptionRaw: string, merchantCanonical: string): string | null {
  const lines = descriptionRaw.split('\n').map(l => l.trim()).filter(Boolean)
  const merchantUpper = merchantCanonical.toUpperCase()
  const matchingLine = lines.find(l => l.toUpperCase().includes(merchantUpper.split(' ')[0]))
  return matchingLine ?? lines[0] ?? null
}
