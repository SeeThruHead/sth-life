import type { AccountView } from "../../types"

export const groupAccounts = (accounts: AccountView[]) => {
  const cash: AccountView[] = []
  const tracking: AccountView[] = []
  const closed: AccountView[] = []

  for (const a of accounts) {
    if (a.closed) closed.push(a)
    else cash.push(a)
  }

  return { cash, tracking, closed }
}

export const groupTotal = (accts: AccountView[]) => accts.reduce((sum, a) => sum + a.balance, 0)
