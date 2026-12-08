import TransactionRow from './TransactionRow.jsx'

export default function TransactionTable({ transactions, onDelete }) {
  return (
    <table className="w-full border-collapse text-left">
      <caption className="sr-only">Transactions</caption>
      <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
        <tr>
          <th scope="col" className="px-3 py-2 font-medium">
            Date
          </th>
          <th scope="col" className="px-3 py-2 font-medium">
            Description
          </th>
          <th scope="col" className="px-3 py-2 font-medium">
            Category
          </th>
          <th scope="col" className="px-3 py-2 text-right font-medium">
            Amount
          </th>
          <th scope="col">
            <span className="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {transactions.map((transaction) => (
          <TransactionRow key={transaction.id} transaction={transaction} onDelete={onDelete} />
        ))}
      </tbody>
    </table>
  )
}
