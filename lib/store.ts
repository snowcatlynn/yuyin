import type { CreateInternalOrderInput, CreateOrderInput, DailyBill, Order, OrderStatus, OrderType, Settlement, Player } from "@/lib/order-types"

const nowIso = new Date().toISOString()

export interface Package {
    name: string
    price: number
    guarantee?: number
}

export const DEFAULT_ORDER_TYPES: OrderType[] = [
    {
        id: "fallback-confidential-experience",
        code: "confidential-experience",
        name: "机密体验单",
        is_system: true,
        enabled: true,
        sort_order: 1,
        created_at: nowIso,
        updated_at: nowIso,
    },
    {
        id: "fallback-top-secret-experience",
        code: "top-secret-experience",
        name: "绝密体验单",
        is_system: true,
        enabled: true,
        sort_order: 2,
        created_at: nowIso,
        updated_at: nowIso,
    },
    {
        id: "fallback-confidential-normal",
        code: "confidential-normal",
        name: "机密正常单",
        is_system: true,
        enabled: true,
        sort_order: 3,
        created_at: nowIso,
        updated_at: nowIso,
    },
    {
        id: "fallback-top-secret-normal",
        code: "top-secret-normal",
        name: "绝密正常单",
        is_system: true,
        enabled: true,
        sort_order: 4,
        created_at: nowIso,
        updated_at: nowIso,
    },
    {
        id: "fallback-companion",
        code: "companion",
        name: "陪玩单",
        is_system: true,
        enabled: true,
        sort_order: 5,
        created_at: nowIso,
        updated_at: nowIso,
    },
    {
        id: "fallback-loot-run",
        code: "loot-run",
        name: "跑刀单",
        is_system: true,
        enabled: true,
        sort_order: 6,
        created_at: nowIso,
        updated_at: nowIso,
    },
    {
        id: "fallback-custom",
        code: "custom",
        name: "自定义",
        is_system: true,
        enabled: true,
        sort_order: 7,
        created_at: nowIso,
        updated_at: nowIso,
    },
]

export const ORDER_TYPE_PACKAGES_BY_CODE: Record<string, Package[]> = {
    "confidential-experience": [
        { name: "航天 38R", price: 38, guarantee: 688 },
        { name: "大坝 38R", price: 38, guarantee: 688 },
    ],
    "top-secret-experience": [
        { name: "航天 78R", price: 78, guarantee: 968 },
        // { name: "巴克什 88R", price: 88, guarantee: 968 },
    ],
    "confidential-normal": [
        { name: "航天 48R", price: 48, guarantee: 588 },
        { name: "航天 138R", price: 138, guarantee: 2088 },
        { name: "大坝 48R", price: 48, guarantee: 666 },
        { name: "大坝 138R", price: 138, guarantee: 2288 },
    ],
    "top-secret-normal": [
        { name: "航天 98R", price: 98, guarantee: 888 },
        { name: "航天 138R", price: 228, guarantee: 2088 },
    ],
    companion: [
        { name: "单陪 1小时", price: 45 },
        { name: "双陪 1小时", price: 80 },
    ],
    "loot-run": [
        { name: "2X2保险", price: 155, guarantee: 2000 },
        { name: "2X3保险", price: 125, guarantee: 2000 },
        { name: "3X3保险", price: 105, guarantee: 2000 },
    ],
    custom: [],
}

export const ORDER_TYPES = DEFAULT_ORDER_TYPES

export async function getOrderTypes(): Promise<OrderType[]> {
  try {
    const response = await fetch("/api/order-types", { cache: "no-store" })
    if (!response.ok) return DEFAULT_ORDER_TYPES

    const data = (await response.json()) as OrderType[]
    return Array.isArray(data) ? data : DEFAULT_ORDER_TYPES
  } catch (error) {
    console.error("Failed to fetch order types:", error)
    return DEFAULT_ORDER_TYPES
  }
}

export async function createOrderType(name: string): Promise<OrderType | null> {
  try {
    const response = await fetch("/api/order-types", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    })

    if (!response.ok) return null
    return (await response.json()) as OrderType
  } catch (error) {
    console.error("Failed to create order type:", error)
    return null
  }
}

export async function updateOrderType(
  id: string,
  updates: { name?: string; enabled?: boolean }
): Promise<OrderType | null> {
  try {
    const response = await fetch(`/api/order-types/${id}` ,{
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    })

    if (!response.ok) return null
    return (await response.json()) as OrderType
  } catch (error) {
    console.error("Failed to update order type:", error)
    return null
  }
}

export async function deleteOrderType(id: string): Promise<boolean> {
  try {
    const response = await fetch(`/api/order-types/${id}`, { method: "DELETE" })
    return response.ok
  } catch (error) {
    console.error("Failed to delete order type:", error)
    return false
  }
}

export async function getOrders(): Promise<Order[]> {
  try {
    const response = await fetch("/api/orders", { cache: "no-store" })
    if (!response.ok) return []

    return (await response.json()) as Order[]
  } catch (error) {
    console.error("Failed to fetch orders:", error)
    return []
  }
}

export async function getOrderByNo(orderNo: string): Promise<Order | null> {
  try {
    const response = await fetch(`/api/orders/${orderNo}`, { cache: "no-store" })
    if (!response.ok) return null

    return (await response.json()) as Order
  } catch (error) {
    console.error("Failed to fetch order:", error)
    return null
  }
}

export async function addOrder(order: CreateOrderInput): Promise<Order> {
  const response = await fetch("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(order),
  })

  const data = await response.json()
  if (!response.ok) {
    throw new Error(data.error || "派单失败，请稍后重试")
  }
  return data as Order
}

export async function addInternalOrder(order: CreateInternalOrderInput): Promise<Order> {
  const response = await fetch("/api/orders/internal", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(order),
  })

  const data = await response.json()
  if (!response.ok) {
    throw new Error(data.error || "内部下单失败，请稍后重试")
  }
  return data as Order
}

export async function getOrderByCode(code: string): Promise<Order | null> {
  try {
    const res = await fetch(`/api/orders/by-code/${code}`, { cache: "no-store" })
    if (res.status === 429) {
      throw new Error("请求过于频繁，请3分钟后再试")
    }
    if (!res.ok) return null
    return res.json()
  } catch (err) {
    console.error(err)
    throw err
  }
}

export async function completeOrder(orderNo: string, playerName: string, completionCode: string): Promise<Order | null> {
  try {
    const response = await fetch(`/api/orders/${orderNo}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "complete", completedBy: playerName, completionCode }),
    })

    if (!response.ok) return null
    return (await response.json()) as Order
  } catch (error) {
    console.error("Failed to complete order:", error)
    return null
  }
}

export async function updateOrderStatus(orderNo: string, status: OrderStatus): Promise<Order | null> {
  try {
    const response = await fetch(`/api/orders/${orderNo}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    })

    if (!response.ok) return null
    return (await response.json()) as Order
  } catch (error) {
    console.error("Failed to update order status:", error)
    return null
  }
}

export async function generateOrderNo(): Promise<string> {
  try {
    const response = await fetch("/api/orders/generate-no", { cache: "no-store" })
    if (!response.ok) throw new Error("Failed to generate order number")

    const data = (await response.json()) as { orderNo: string }
    return data.orderNo
  } catch (error) {
    console.error("Failed to generate order number:", error)
    const lower = "abcdefghijklmnopqrstuvwxyz"
    const upper = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    const digits = "0123456789"
    const all = `${lower}${upper}${digits}`
    const length = 6 + Math.floor(Math.random() * 2)
    const chars = [
      lower[Math.floor(Math.random() * lower.length)],
      upper[Math.floor(Math.random() * upper.length)],
      digits[Math.floor(Math.random() * digits.length)],
    ]

    while (chars.length < length) {
      chars.push(all[Math.floor(Math.random() * all.length)])
    }

    for (let i = chars.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[chars[i], chars[j]] = [chars[j], chars[i]]
    }

    return chars.join("")
  }
}

export async function searchPlayers(query: string): Promise<string[]> {
  if (!query.trim()) return []

  try {
    const response = await fetch(`/api/players?q=${encodeURIComponent(query)}`, {
      cache: "no-store",
    })
    if (!response.ok) return []

    return (await response.json()) as string[]
  } catch (error) {
    console.error("Failed to search players:", error)
    return []
  }
}

export async function searchBosses(query: string): Promise<string[]> {
  if (!query.trim()) return []

  try {
    const response = await fetch(`/api/orders/bosses?q=${encodeURIComponent(query)}`, {
      cache: "no-store",
    })
    if (!response.ok) return []

    return (await response.json()) as string[]
  } catch (error) {
    console.error("Failed to search bosses:", error)
    return []
  }
}

export async function getAllPlayers(): Promise<string[]> {
  try {
    const response = await fetch("/api/players", { cache: "no-store" })
    if (!response.ok) return []

    return (await response.json()) as string[]
  } catch (error) {
    console.error("Failed to fetch players:", error)
    return []
  }
}

export async function getCompletedOrdersByDate(date: string, player?: string): Promise<Order[]> {
  try {
    const query = new URLSearchParams({ date })
    if (player?.trim()) {
      query.set("player", player.trim())
    }
    const response = await fetch(`/api/orders/completed?${query.toString()}`, {
      cache: "no-store",
    })
    if (!response.ok) return []

    return (await response.json()) as Order[]
  } catch (error) {
    console.error("Failed to fetch completed orders:", error)
    return []
  }
}

export async function getDailyBills(): Promise<DailyBill[]> {
  try {
    const response = await fetch("/api/daily-bills", { cache: "no-store" })
    if (!response.ok) return []

    return (await response.json()) as DailyBill[]
  } catch (error) {
    console.error("Failed to fetch daily bills:", error)
    return []
  }
}

export async function addDailyBill(date: string): Promise<DailyBill | null> {
  try {
    const response = await fetch("/api/daily-bills", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date }),
    })

    if (!response.ok) return null
    return (await response.json()) as DailyBill
  } catch (error) {
    console.error("Failed to add daily bill:", error)
    return null
  }
}

export async function settleDailyBills(): Promise<{ created_count: number; dates: string[] } | null> {
  try {
    const response = await fetch("/api/daily-bills/settle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    })

    if (!response.ok) return null
    return (await response.json()) as { created_count: number; dates: string[] }
  } catch (error) {
    console.error("Failed to settle daily bills:", error)
    return null
  }
}

export async function updateOrderAdmin(orderNo: string, updates: {
  date?: string
  type?: string
  boss?: string
  players?: string[]
  amount?: number
  guarantee?: number
  split_amount?: number[]
  notes?: string
}) {
  try {
    const response = await fetch(`/api/orders/${orderNo}/admin`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updates),
    })

    if (!response.ok) return null
    return (await response.json()) as { ok: boolean }
  } catch (error) {
    console.error("Failed to update order:", error)
    return null
  }
}

export async function getSettlements(): Promise<Settlement[]> {
  try {
    const response = await fetch("/api/settlements", { cache: "no-store" })
    if (!response.ok) return []

    return (await response.json()) as Settlement[]
  } catch (error) {
    console.error("Failed to fetch settlements:", error)
    return []
  }
}

export async function createSettlement(input: { from_order_no?: string; from_order_id?: string }): Promise<{ settlement: Settlement; orders: Order[] } | null> {
  try {
    const response = await fetch("/api/settlements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    })

    if (!response.ok) return null
    return (await response.json()) as { settlement: Settlement; orders: Order[] }
  } catch (error) {
    console.error("Failed to create settlement:", error)
    return null
  }
}

export async function getSettlementBackup(fromOrderNo: string): Promise<Order[]> {
  try {
    const response = await fetch(`/api/settlements/backup?from_order_no=${encodeURIComponent(fromOrderNo)}`, {
      cache: "no-store",
    })
    if (!response.ok) return []

    return (await response.json()) as Order[]
  } catch (error) {
    console.error("Failed to fetch settlement backup:", error)
    return []
  }
}

export async function getSettlementOrders(settlementId: string): Promise<Order[]> {
  try {
    const response = await fetch(`/api/settlements/${encodeURIComponent(settlementId)}/orders`, {
      cache: "no-store",
    })
    if (!response.ok) return []

    return (await response.json()) as Order[]
  } catch (error) {
    console.error("Failed to fetch settlement orders:", error)
    return []
  }
}

export type PlayerSettlementOrder = {
  order_no: string
  type: string
  boss: string
  date: string
  completed_at?: string
  settled_at?: string
  amount: number
  split_amount: number
  status: string
}

export type PlayerSettlementSummary = {
  player: string
  cycle_start?: string
  cycle_end?: string
  week_start?: string
  week_end?: string
  date?: string
  total_amount: number
  actual_income: number
  orders: PlayerSettlementOrder[]
}

export async function getPlayerSettlementSummary(name: string, date?: string, mode?: string): Promise<PlayerSettlementSummary | null> {
  try {
    let url = `/api/players/settlement?name=${encodeURIComponent(name)}`
    if (date) {
      url += `&date=${encodeURIComponent(date)}`
    }
    if (mode) {
      url += `&mode=${encodeURIComponent(mode)}`
    }
    const response = await fetch(url, {
      cache: "no-store",
    })
    if (!response.ok) return null

    return (await response.json()) as PlayerSettlementSummary
  } catch (error) {
    console.error("Failed to fetch player settlement summary:", error)
    return null
  }
}

export async function getPlayersAdmin(): Promise<Player[]> {
  try {
    const response = await fetch("/api/players/admin", { cache: "no-store" })
    if (!response.ok) return []

    return (await response.json()) as Player[]
  } catch (error) {
    console.error("Failed to fetch players for admin:", error)
    return []
  }
}

export async function addPlayerAdmin(name: string): Promise<Player | null> {
  try {
    const response = await fetch("/api/players/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    })

    if (!response.ok) return null
    return (await response.json()) as Player
  } catch (error) {
    console.error("Failed to create player:", error)
    return null
  }
}

export async function updatePlayerAdmin(
  id: string,
  updates: Partial<Omit<Player, "id" | "created_at">>
): Promise<Player | null> {
  try {
    const response = await fetch("/api/players/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...updates }),
    })

    if (!response.ok) return null
    return (await response.json()) as Player
  } catch (error) {
    console.error("Failed to update player:", error)
    return null
  }
}

export async function deleteOrder(orderNo: string): Promise<boolean> {
  try {
    const response = await fetch(`/api/orders/${orderNo}/admin`, {
      method: "DELETE",
    })
    return response.ok
  } catch (error) {
    console.error("Failed to delete order:", error)
    return false
  }
}

export async function regenerateCompletionCode(orderNo: string): Promise<string | null> {
  try {
    const response = await fetch(`/api/orders/${orderNo}/admin/regenerate-code`, {
      method: "POST",
    })
    if (!response.ok) return null
    const data = await response.json() as { ok: boolean; completion_code: string }
    return data.completion_code
  } catch (error) {
    console.error("Failed to regenerate completion code:", error)
    return null
  }
}

export type { DailyBill, Order, OrderType, Settlement, Player }
