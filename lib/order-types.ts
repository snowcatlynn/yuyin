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
  settled_at?: string
  settled_by?: string
  notes?: string
  completion_code: string
  is_deleted: boolean
}

export interface DailyBill {
  date: string
  order_count: number
  total_amount: number
  total_player_income: number
  platform_income: number
  added_at?: string
  added_by?: string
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

export interface Settlement {
  id: string
  created_at: string
  created_by: string
  start_completed_at: string
  end_completed_at: string
  order_count: number
  total_amount: number
  total_player_income: number
  platform_income: number
  margin_deductions?: Record<string, number>
}

export interface Player {
  id: string
  name: string
  created_at: string
  margin_paid: boolean
  margin_owed: number
  is_active: boolean
  rating: number
  status: number | null
  free_of_margin: boolean
}

export interface UserPermissions {
  canReadPlayers: boolean
  canWritePlayers: boolean
  canWritePlayerMargin: boolean
  canWritePlayerRating: boolean
  canWritePlayerStatus: boolean
  canReadOrders: boolean
  canWriteOrders: boolean
  canReadBills: boolean
  canWriteBills: boolean
  canReadSettlements: boolean
  canWriteSettlements: boolean
  canReadTypes: boolean
  canWriteTypes: boolean
}

export interface AdminUser {
  username: string
  displayName: string
  permissions: UserPermissions
}
