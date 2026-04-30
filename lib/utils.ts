import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatAmount(amount: number, currency = 'EUR') {
  return new Intl.NumberFormat('en-BE', {
    style: 'currency',
    currency,
    signDisplay: 'always',
  }).format(amount)
}

export function formatDate(date: string) {
  return new Date(date).toLocaleDateString('en-BE', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}
