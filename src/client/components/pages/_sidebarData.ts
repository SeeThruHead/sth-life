import type { AccountView } from "../../types"

export const sidebarAccounts: AccountView[] = [
  {
    id: "acc-1",
    name: "Main Checking",
    type: "checking",
    closed: false,
    sortOrder: 0,
    note: null,
    balance: 4285.63,
    clearedBalance: 3935.63,
    unclearedBalance: 350.0
  },
  {
    id: "acc-2",
    name: "Savings",
    type: "savings",
    closed: false,
    sortOrder: 1,
    note: null,
    balance: 10000,
    clearedBalance: 10000,
    unclearedBalance: 0
  },
  {
    id: "acc-3",
    name: "Visa",
    type: "credit_card",
    closed: false,
    sortOrder: 2,
    note: null,
    balance: -1200,
    clearedBalance: -1000,
    unclearedBalance: -200
  }
]
