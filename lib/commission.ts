export const PLATFORM_COMMISSION_RATE = 0.08
export const PLAYER_PAYOUT_RATE = 1 - PLATFORM_COMMISSION_RATE
export const PLATFORM_SHAREHOLDER_COUNT = 4

export function calculatePlayerPayout(totalAmount: number) {
  return Number((totalAmount * PLAYER_PAYOUT_RATE).toFixed(2))
}

export function calculatePlatformIncome(totalAmount: number) {
  return Number((totalAmount * PLATFORM_COMMISSION_RATE).toFixed(2))
}

export function calculateShareholderPayout(platformIncome: number, shareholderCount = PLATFORM_SHAREHOLDER_COUNT) {
  if (shareholderCount <= 0) return 0
  return Number((platformIncome / shareholderCount).toFixed(2))
}

export function calculateSplitAmounts(totalAmount: number, playerCount: number) {
  if (playerCount <= 0) return []

  const payoutCents = Math.round(totalAmount * PLAYER_PAYOUT_RATE * 100)
  const baseCents = Math.floor(payoutCents / playerCount)
  const remainder = payoutCents % playerCount

  return Array.from({ length: playerCount }, (_, index) => {
    const cents = baseCents + (index < remainder ? 1 : 0)
    return cents / 100
  })
}
