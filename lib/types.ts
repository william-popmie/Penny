export interface Account {
  id: string
  name: string
  bank_name: string | null
  iban: string | null
  bic: string | null
  currency: string
  account_type: string | null
  created_at: string
}

export interface ImportBatch {
  id: string
  account_id: string
  filename: string
  file_url: string | null
  statement_number: string | null
  statement_from: string | null
  statement_to: string | null
  opening_balance: number | null
  closing_balance: number | null
  imported_at: string
  status: 'pending' | 'processing' | 'done' | 'error'
  error_message: string | null
  parse_metadata: Record<string, unknown> | null
  account?: Account
}

export interface Merchant {
  id: string
  canonical_name: string
  display_name: string | null
  created_at: string
}

export interface Category {
  id: string
  name: string
  parent_id: string | null
  color: string | null
  icon: string | null
}

export interface Transaction {
  id: string
  account_id: string
  import_batch_id: string | null
  date: string
  value_date: string | null
  sequence_number: string | null
  transaction_type_raw: string | null
  description_raw: string
  description_clean: string | null
  communication: string | null
  bank_reference: string | null
  amount: number
  currency: string
  payment_method: string | null
  card_number_masked: string | null
  counterparty_iban: string | null
  counterparty_bic: string | null
  counterparty_name: string | null
  counterparty_address: string | null
  transaction_type: string | null
  merchant_id: string | null
  is_transfer: boolean
  transfer_pair_id: string | null
  metadata: Record<string, unknown> | null
  created_at: string
  // joined (Supabase shape from transaction_categories relation)
  merchant?: Merchant | null
  categories?: { is_auto: boolean; confidence: number | null; category: Category }[]
  account?: Account
}

// What Claude returns per transaction during parsing
export interface ParsedTransaction {
  date: string
  value_date: string | null
  sequence_number: string | null
  transaction_type_raw: string
  description_raw: string
  description_clean: string
  communication: string | null
  bank_reference: string | null
  amount: number
  payment_method: string | null
  card_number_masked: string | null
  counterparty_iban: string | null
  counterparty_bic: string | null
  counterparty_name: string | null
  counterparty_address: string | null
  transaction_type: 'card_payment' | 'wire_transfer' | 'instant_transfer' | 'other'
  merchant_canonical: string | null
  merchant_category: string | null
}

export interface ParsedStatement {
  account: {
    bank_name: string
    iban: string | null
    bic: string | null
    currency: string
    account_type: string | null
    statement_number: string | null
    statement_from: string
    statement_to: string
    opening_balance: number
    closing_balance: number
  }
  transactions: ParsedTransaction[]
}
