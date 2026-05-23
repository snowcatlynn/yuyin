import type { Player as PrismaPlayer } from "@/src/generated/prisma/client"
import type { Player } from "@/lib/order-types"

export function toPlayerDTO(player: PrismaPlayer): Player {
  return {
    id: player.id,
    name: player.name,
    created_at: player.createdAt.toISOString(),
    margin_paid: player.marginPaid,
    margin_owed: Number(player.marginOwed),
    is_active: player.isActive,
    rating: player.rating,
    status: player.status,
    free_of_margin: player.freeOfMargin,
  }
}
