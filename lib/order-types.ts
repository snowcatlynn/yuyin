export type OrderStatus = "pending" | "completed" | "cancelled"

export interface OrderType {
  id: string
  code: string
  name: string
  is_system: boolean
  enabled: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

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
  status: OrderStatus
  created_at: string
  completed_at?: string
  completed_by?: string
  notes?: string
}

export interface CreateOrderInput {
  order_no: string
  date: string
  type: string
  boss: string
  players: string[]
  amount: number
  guarantee?: number
  split_amount: number[]
  notes?: string
}

export interface CreateInternalOrderInput extends CreateOrderInput {
  created_by: string
  confirm_ack: boolean
}
