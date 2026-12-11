export type TargetType = "weekly" | "monthly" | "yearly" | "custom"

export type NextPeriodBehavior = "set_aside" | "refill"

export type CustomBehavior = "set_aside" | "refill" | "balance"

export type TargetData =
  | { type: "weekly"; amount: number; dayOfWeek: number; nextPeriodBehavior: NextPeriodBehavior }
  | { type: "monthly"; amount: number; dayOfMonth: number; nextPeriodBehavior: NextPeriodBehavior }
  | { type: "yearly"; amount: number; targetDate: Date; nextPeriodBehavior: NextPeriodBehavior }
  | { type: "custom"; amount: number; customBehavior: CustomBehavior }
