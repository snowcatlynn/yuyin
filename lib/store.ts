// 简单的内存存储，实际项目中应该使用数据库
export interface Order {
  id: string
  orderNo: string
  date: string
  type: string
  boss: string
  players: string[]
  amount: string
  splitAmount: number[]
  status: "pending" | "completed" | "cancelled"
  createdAt: string
  completedAt?: string
  completedBy?: string
  notes?: string
}

// 模拟数据存储
let orders: Order[] = [
  {
    id: "1",
    orderNo: "20250427001",
    date: "2025-04-27",
    type: "机密体验单",
    boss: "小朔子",
    players: ["少羽", "无辜"],
    amount: "38/799",
    splitAmount: [19, 19],
    status: "pending",
    createdAt: "2025-04-27T10:30:00",
  },
  {
    id: "2",
    orderNo: "20250427002",
    date: "2025-04-27",
    type: "机密正常单",
    boss: "虫三虫二虫大",
    players: ["温柔"],
    amount: "45/小时",
    splitAmount: [45],
    status: "completed",
    createdAt: "2025-04-27T11:00:00",
    completedAt: "2025-04-27T14:00:00",
    completedBy: "温柔",
  },
  {
    id: "3",
    orderNo: "20250426003",
    date: "2025-04-26",
    type: "绝航体验单",
    boss: "踏天境",
    players: ["花嫁", "疾"],
    amount: "48/688",
    splitAmount: [24, 24],
    status: "pending",
    createdAt: "2025-04-26T15:00:00",
  },
]

export function getOrders(): Order[] {
  return [...orders]
}

export function getOrderByNo(orderNo: string): Order | undefined {
  return orders.find(o => o.orderNo === orderNo)
}

export function addOrder(order: Omit<Order, "id" | "createdAt" | "status">): Order {
  const newOrder: Order = {
    ...order,
    id: String(Date.now()),
    status: "pending",
    createdAt: new Date().toISOString(),
  }
  orders = [newOrder, ...orders]
  return newOrder
}

export function completeOrder(orderNo: string, completedBy: string): Order | null {
  const index = orders.findIndex(o => o.orderNo === orderNo)
  if (index === -1) return null
  
  orders[index] = {
    ...orders[index],
    status: "completed",
    completedAt: new Date().toISOString(),
    completedBy,
  }
  return orders[index]
}

export function updateOrderStatus(orderNo: string, status: Order["status"]): Order | null {
  const index = orders.findIndex(o => o.orderNo === orderNo)
  if (index === -1) return null
  
  orders[index] = {
    ...orders[index],
    status,
  }
  return orders[index]
}

// 生成下一个单号
export function generateOrderNo(): string {
  const today = new Date()
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, "")
  const todayOrders = orders.filter(o => o.orderNo.startsWith(dateStr))
  const nextNum = String(todayOrders.length + 1).padStart(3, "0")
  return `${dateStr}${nextNum}`
}
