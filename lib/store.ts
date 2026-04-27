import { createClient } from "@/lib/supabase/client"

export interface Order {
  id: string
  order_no: string
  date: string
  type: string
  boss: string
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

export const ORDER_TYPE_PACKAGES: Record<string, Package[]> = {
  "机密体验单": [
    { name: "标准", price: 38, guarantee: 799 },
    { name: "进阶", price: 58, guarantee: 999 },
  ],
  "机密正常单": [
    { name: "1小时", price: 45 },
    { name: "2小时", price: 80 },
    { name: "包天", price: 188 },
  ],
  "绝密体验单": [
    { name: "标准", price: 48, guarantee: 688 },
    { name: "进阶", price: 68, guarantee: 888 },
  ],
  "绝密正常单": [
    { name: "1小时", price: 58 },
    { name: "2小时", price: 100 },
    { name: "包天", price: 228 },
  ],
  "陪玩单": [
    { name: "1小时", price: 30 },
    { name: "2小时", price: 55 },
    { name: "包天", price: 120 },
  ],
  "自定义": [],
}

export const ORDER_TYPES = Object.keys(ORDER_TYPE_PACKAGES)

// 获取所有订单
export async function getOrders(): Promise<Order[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from("orders")
    .select("*")
    .order("created_at", { ascending: false })

  if (error) {
    console.error("Failed to fetch orders:", error)
    return []
  }
  return data || []
}

// 根据单号查询订单
export async function getOrderByNo(orderNo: string): Promise<Order | null> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from("orders")
    .select("*")
    .eq("order_no", orderNo)
    .single()

  if (error) {
    if (error.code === "PGRST116") return null // Not found
    console.error("Failed to fetch order:", error)
    return null
  }
  return data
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
  const supabase = createClient()
  
  const { data, error } = await supabase
    .from("orders")
    .insert({
      order_no: order.order_no,
      date: order.date,
      type: order.type,
      boss: order.boss,
      players: order.players,
      amount: order.amount,
      guarantee: order.guarantee,
      split_amount: order.split_amount,
      notes: order.notes,
      status: "pending",
    })
    .select()
    .single()

  if (error) {
    console.error("Failed to create order:", error)
    return null
  }

  // 添加新陪玩到历史记录
  for (const player of order.players) {
    if (player.trim()) {
      await supabase
        .from("players")
        .upsert({ name: player.trim() }, { onConflict: "name" })
    }
  }

  return data
}

// 完成订单
export async function completeOrder(orderNo: string, completedBy: string): Promise<Order | null> {
  const supabase = createClient()
  
  const { data, error } = await supabase
    .from("orders")
    .update({
      status: "completed",
      completed_at: new Date().toISOString(),
      completed_by: completedBy,
    })
    .eq("order_no", orderNo)
    .select()
    .single()

  if (error) {
    console.error("Failed to complete order:", error)
    return null
  }
  return data
}

// 更新订单状态
export async function updateOrderStatus(
  orderNo: string,
  status: Order["status"]
): Promise<Order | null> {
  const supabase = createClient()
  
  const { data, error } = await supabase
    .from("orders")
    .update({ status })
    .eq("order_no", orderNo)
    .select()
    .single()

  if (error) {
    console.error("Failed to update order status:", error)
    return null
  }
  return data
}

// 生成下一个单号
export async function generateOrderNo(): Promise<string> {
  const supabase = createClient()
  const today = new Date()
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, "")
  
  const { count, error } = await supabase
    .from("orders")
    .select("*", { count: "exact", head: true })
    .like("order_no", `${dateStr}%`)

  if (error) {
    console.error("Failed to count orders:", error)
  }
  
  const nextNum = String((count || 0) + 1).padStart(3, "0")
  return `${dateStr}${nextNum}`
}

// 搜索陪玩历史
export async function searchPlayers(query: string): Promise<string[]> {
  if (!query.trim()) return []
  
  const supabase = createClient()
  const { data, error } = await supabase
    .from("players")
    .select("name")
    .ilike("name", `%${query}%`)
    .limit(10)

  if (error) {
    console.error("Failed to search players:", error)
    return []
  }
  return data?.map((p) => p.name) || []
}

// 获取所有陪玩历史
export async function getAllPlayers(): Promise<string[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from("players")
    .select("name")
    .order("name")

  if (error) {
    console.error("Failed to fetch players:", error)
    return []
  }
  return data?.map((p) => p.name) || []
}

// 按日期获取已完成订单（用于导出）
export async function getCompletedOrdersByDate(date: string): Promise<Order[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from("orders")
    .select("*")
    .eq("date", date)
    .eq("status", "completed")
    .order("created_at", { ascending: true })

  if (error) {
    console.error("Failed to fetch completed orders:", error)
    return []
  }
  return data || []
}
