export interface AccountView {
  id: string
  name: string
  type: "checking" | "savings" | "credit_card" | "cash" | "other"
  closed: boolean
  sortOrder: number
  note: string | null
  balance: number
  clearedBalance: number
  unclearedBalance: number
}
