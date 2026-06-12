import type { Order } from "@/lib/order-types"
import { formatDateKeyInAppTimeZone } from "@/lib/datetime"
import type { Order as PrismaOrder } from "@/src/generated/prisma/client"

export function toOrderDTO(order: PrismaOrder): Order {
  return {
    id: order.id,
    order_no: order.orderNo,
    date: formatDateKeyInAppTimeZone(order.date),
    type: order.type,
    boss: order.boss,
    created_by: order.createdBy ?? undefined,
    players: order.players,
    amount: Number(order.amount),
    guarantee: order.guarantee == null ? undefined : Number(order.guarantee),
    split_amount: order.splitAmount.map((value) => Number(value)),
    status: order.status as Order["status"],
    created_at: order.createdAt.toISOString(),
    completed_at: order.completedAt?.toISOString(),
    completed_by: order.completedBy ?? undefined,
    settled_at: order.settledAt?.toISOString(),
    settled_by: order.settledBy ?? undefined,
    notes: order.notes ?? undefined,
    completion_code: order.completionCode,
    is_deleted: order.isDeleted,
  }
}

export function parseDateOnly(input: string): Date {
  return new Date(`${input}T00:00:00.000Z`)
}
