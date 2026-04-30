import Anthropic from '@anthropic-ai/sdk'
import type { BetaContentBlockParam } from '@anthropic-ai/sdk/resources/beta/messages/messages'
import type { ParsedStatement } from '@/lib/types'

const client = new Anthropic()

const SYSTEM_PROMPT = `You are a financial data extraction specialist. Extract all transactions from the bank statement provided and return them as structured JSON.

The statement may be in any language (Dutch, French, English, Swedish, etc.) and from any bank.

Rules:
- Preserve description_raw exactly as it appears in the document
- description_clean should be a concise one-line English summary (e.g. "Carrefour grocery purchase", "Transfer to KBC account")
- amount must be a signed number: NEGATIVE for money going out (debit/withdrawal), POSITIVE for money coming in (credit/deposit)
- Dates must be in YYYY-MM-DD format. The year comes from the statement period, not the raw text (which may show only DD-MM)
- iban fields: strip all spaces, e.g. "BE28 0019 0579 9820" → "BE28001905799820"
- merchant_canonical: clean canonical merchant name only (no city, no suffix). E.g. "CARREFOUR LEUVEN" → "Carrefour", "APPLE.COM BILL" → "Apple"
- merchant_category must exactly match one of: Groceries, Restaurant, Cafe & Drinks, Transport, Shopping, Subscriptions, Utilities, Entertainment, Health, Transfers, Income, Other
- If you cannot determine a merchant or category, use null
- For balance-forward rows, skip them (do not include as transactions)

Return ONLY valid JSON matching this exact structure, no markdown, no explanation:`

const RESPONSE_SCHEMA = `{
  "account": {
    "bank_name": "string",
    "iban": "string | null",
    "bic": "string | null",
    "currency": "string",
    "account_type": "string | null",
    "statement_number": "string | null",
    "statement_from": "YYYY-MM-DD",
    "statement_to": "YYYY-MM-DD",
    "opening_balance": "number",
    "closing_balance": "number"
  },
  "transactions": [{
    "date": "YYYY-MM-DD",
    "value_date": "YYYY-MM-DD or null",
    "sequence_number": "string or null",
    "transaction_type_raw": "string",
    "description_raw": "string",
    "description_clean": "string",
    "communication": "string or null",
    "bank_reference": "string or null",
    "amount": "number (negative = out, positive = in)",
    "payment_method": "string or null",
    "card_number_masked": "string or null",
    "counterparty_iban": "string or null",
    "counterparty_bic": "string or null",
    "counterparty_name": "string or null",
    "counterparty_address": "string or null",
    "transaction_type": "card_payment | wire_transfer | instant_transfer | other",
    "merchant_canonical": "string or null",
    "merchant_category": "string or null"
  }]
}`

export async function parseStatement(
  fileBuffer: Buffer,
  mimeType: string,
  filename: string,
): Promise<ParsedStatement> {
  // Upload the file to Anthropic Files API
  // Convert Node Buffer to ArrayBuffer to satisfy Web API types
  const arrayBuffer = fileBuffer.buffer.slice(
    fileBuffer.byteOffset,
    fileBuffer.byteOffset + fileBuffer.byteLength
  ) as ArrayBuffer
  const blob = new Blob([arrayBuffer], { type: mimeType })
  const file = new File([blob], filename, { type: mimeType })
  const uploadedFile = await client.beta.files.upload({ file })

  const content: BetaContentBlockParam[] = [
    {
      type: 'document',
      source: {
        type: 'file',
        file_id: uploadedFile.id,
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any,
    {
      type: 'text',
      text: 'Extract all transactions from this bank statement and return the JSON.',
    },
  ]

  const message = await client.beta.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 8096,
    system: `${SYSTEM_PROMPT}\n\n${RESPONSE_SCHEMA}`,
    messages: [{ role: 'user', content }],
    betas: ['files-api-2025-04-14'],
  })

  // Clean up the uploaded file from Anthropic
  await client.beta.files.delete(uploadedFile.id).catch(() => {})

  const first = message.content[0]
  if (first.type !== 'text') {
    throw new Error('Unexpected response type from Claude')
  }

  const text = first.text.trim()
  // Strip markdown code fences if present
  const json = text.startsWith('```') ? text.replace(/```[a-z]*\n?/g, '').trim() : text

  try {
    return JSON.parse(json) as ParsedStatement
  } catch {
    throw new Error(`Claude returned invalid JSON: ${json.slice(0, 200)}`)
  }
}
