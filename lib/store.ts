import type { OrderType } from "@/lib/order-types"

export interface Order {
  id: string
  order_no: string
  date: string
  type: string
  boss: string
  created_by?: string
  players: string[]
  amount: number
  guarantee?: number
  split_amount: number[]
  status: "pending" | "completed" | "cancelled"
  created_at: string
  completed_at?: string
  completed_by?: string
  notes?: string
}

// 套餐配置
export interface Package {
  name: string
  price: number
  guarantee?: number
}

const nowIso = new Date().toISOString()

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
    id: "fallback-confidential-normal",
    code: "confidential-normal",
    name: "机密正常单",
    is_system: true,
    enabled: true,
    sort_order: 2,
    created_at: nowIso,
    updated_at: nowIso,
  },
  {
    id: "fallback-top-secret-experience",
    code: "top-secret-experience",
    name: "绝密体验单",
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
    id: "fallback-custom",
    code: "custom",
    name: "自定义",
    is_system: true,
    enabled: true,
    sort_order: 6,
    created_at: nowIso,
    updated_at: nowIso,
  },
]

export const ORDER_TYPE_PACKAGES_BY_CODE: Record<string, Package[]> = {
  "confidential-experience": [
    { name: "标准", price: 38, guarantee: 799 },
    { name: "进阶", price: 58, guarantee: 999 },
  ],
  "confidential-normal": [
    { name: "1小时", price: 45 },
    { name: "2小时", price: 80 },
    { name: "包天", price: 188 },
  ],
  "top-secret-experience": [
    { name: "标准", price: 48, guarantee: 688 },
    { name: "进阶", price: 68, guarantee: 888 },
  ],
  "top-secret-normal": [
    { name: "1小时", price: 58 },
    { name: "2小时", price: 100 },
    { name: "包天", price: 228 },
  ],
  "companion": [
    { name: "1小时", price: 30 },
    { name: "2小时", price: 55 },
    { name: "包天", price: 120 },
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
    const response = await fetch(`/api/order-types/${id}`, {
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

// 获取所有订单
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

// 根据单号查询订单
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

// 创建订单
export async function addOrder(order: {
  order_no: string
  date: string
  type: string
  boss: string
  players: string[]
  amount: number
  guarantee?: number
  split_amount: number[]
  notes?: string
}): Promise<Order | null> {
  try {
    const response = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(order),
    })

    if (!response.ok) return null

    return (await response.json()) as Order
  } catch (error) {
    console.error("Failed to create order:", error)
    return null
  }
}

// 完成订单
export async function completeOrder(orderNo: string, completedBy: string): Promise<Order | null> {
  try {
    const response = await fetch(`/api/orders/${orderNo}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "completed", completed_by: completedBy }),
    })

    if (!response.ok) return null

    return (await response.json()) as Order
  } catch (error) {
    console.error("Failed to complete order:", error)
    return null
  }
}

// 更新订单状态
export async function updateOrderStatus(
  orderNo: string,
  status: Order["status"]
): Promise<Order | null> {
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

// 生成下一个单号
export async function generateOrderNo(): Promise<string> {
  try {
    const response = await fetch("/api/orders/generate-no", { cache: "no-store" })
    if (!response.ok) throw new Error("Failed to generate order number")

    const data = (await response.json()) as { orderNo: string }
    return data.orderNo
  } catch (error) {
    console.error("Failed to generate order number:", error)
    const today = new Date()
    const dateStr = today.toISOString().slice(0, 10).replace(/-/g, "")
    return `${dateStr}001`
  }
}

// 搜索陪玩历史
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

// 搜索老板历史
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

// 获取所有陪玩历史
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

// 按日期获取已完成订单（用于导出）
export async function getCompletedOrdersByDate(date: string): Promise<Order[]> {
  try {
    const response = await fetch(`/api/orders/completed?date=${date}`, {
      cache: "no-store",
    })
    if (!response.ok) return []

    return (await response.json()) as Order[]
  } catch (error) {
    console.error("Failed to fetch completed orders:", error)
    return []
  }
}

export type { OrderType }
