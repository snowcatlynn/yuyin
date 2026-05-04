"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { ArrowLeft, Calendar, Package, RefreshCw, Users, DollarSign } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getCompletedOrdersByDate, type Order } from "@/lib/store"
import { formatDateInAppTimeZone, formatDateTimeInAppTimeZone, formatDateKeyInAppTimeZone } from "@/lib/datetime"

interface DailyOrdersPanelProps {
  onBack: () => void
}

export function DailyOrdersPanel({ onBack }: DailyOrdersPanelProps) {
  const [orders, setOrders] = useState<Order[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")
  const dateKey = useMemo(() => formatDateKeyInAppTimeZone(new Date()), [])

  const loadOrders = useCallback(async () => {
    setIsLoading(true)
    setError("")
    try {
      const data = await getCompletedOrdersByDate(dateKey)
      setOrders(data)
    } catch {
      setError("加载失败，请稍后再试")
    } finally {
      setIsLoading(false)
    }
  }, [dateKey])

  useEffect(() => {
    loadOrders()
  }, [loadOrders])

  const totalAmount = orders.reduce((sum, order) => sum + (order.amount || 0), 0)
  const totalPlayers = orders.reduce((sum, order) => sum + (order.players?.length || 0), 0)

  return (
    <div className="min-h-dvh flex flex-col bg-gradient-to-b from-muted/50 to-background">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-xl border-b border-border px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-2 -ml-2 hover:bg-muted rounded-xl transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-lg font-semibold">当日已结单</h1>
            <p className="text-xs text-muted-foreground">
              {formatDateInAppTimeZone(new Date())}
            </p>
          </div>
        </div>
        <Button variant="outline" size="icon" onClick={loadOrders} aria-label="刷新">
          <RefreshCw className="w-4 h-4" />
        </Button>
      </header>

      <div className="flex-1 flex flex-col items-center p-6">
        <div className="w-full max-w-md space-y-6">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center gap-2 text-muted-foreground text-sm">
                <Package className="w-4 h-4" />
                订单数
              </div>
              <div className="text-2xl font-semibold mt-2">{orders.length}</div>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4">
              <div className="flex items-center gap-2 text-muted-foreground text-sm">
                <DollarSign className="w-4 h-4" />
                总金额
              </div>
              <div className="text-2xl font-semibold mt-2">¥{totalAmount.toFixed(2)}</div>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-sm">
              <Users className="w-4 h-4" />
              打手参与数
            </div>
            <div className="text-xl font-semibold mt-2">{totalPlayers}</div>
            <div className="text-xs text-muted-foreground mt-1">统计已结单中的陪玩人数</div>
          </div>

          {isLoading && (
            <div className="text-sm text-muted-foreground">正在加载当日订单...</div>
          )}

          {!isLoading && error && (
            <div className="text-sm text-destructive">{error}</div>
          )}

          {!isLoading && !error && orders.length === 0 && (
            <div className="rounded-2xl border border-dashed border-border p-6 text-center text-muted-foreground">
              <Calendar className="w-8 h-8 mx-auto mb-2" />
              今日暂无已结单订单
            </div>
          )}

          {!isLoading && !error && orders.length > 0 && (
            <div className="space-y-3">
              {orders.map((order) => (
                <div key={order.order_no} className="rounded-2xl border border-border bg-card p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold">{order.order_no}</div>
                      <div className="text-xs text-muted-foreground">{order.type} · {order.boss}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-semibold">¥{order.amount}</div>
                      <div className="text-xs text-muted-foreground">
                        {order.completed_at ? formatDateTimeInAppTimeZone(order.completed_at) : "-"}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 text-xs text-muted-foreground">
                    打手：{order.players.join("、")}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

