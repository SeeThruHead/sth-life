export interface TransactionView {
  id: string
  accountId: string
  date: string
  amount: number
  memo: string | null
  payeeId: string | null
  payeeName: string | null
  category: string | null
  subCategory: string | null
  status: string
  flag: string
  transferTransactionId: string | null
  transferAccountId: string | null
  approved: boolean
}
