import { TransactionTable } from '@/components/TransactionTable'

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Transactions</h1>
        <p className="text-sm text-gray-500 mt-1">All imported transactions. Click a label to edit merchant or category.</p>
      </div>
      <TransactionTable />
    </div>
  )
}
