import type { OrderType as OrderTypeDTO } from "@/lib/order-types"
import type { OrderType as PrismaOrderType } from "@/src/generated/prisma/client"

export const toOrderTypeDTO = (orderType: PrismaOrderType): OrderTypeDTO => {
  return {
    id: orderType.id,
    code: orderType.code,
    name: orderType.name,
    is_system: orderType.isSystem,
    enabled: orderType.enabled,
    sort_order: orderType.sortOrder,
    created_at: orderType.createdAt.toISOString(),
    updated_at: orderType.updatedAt.toISOString(),
  }
}

