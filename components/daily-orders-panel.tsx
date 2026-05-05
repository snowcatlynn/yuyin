"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ArrowLeft, Calendar, Package, RefreshCw, DollarSign, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { getCompletedOrdersByDate, searchPlayers, type Order } from "@/lib/store"
import { formatDateInAppTimeZone, formatDateTimeInAppTimeZone, formatDateKeyInAppTimeZone } from "@/lib/datetime"

interface DailyOrdersPanelProps {
  onBack: () => void
}

export function DailyOrdersPanel({ onBack }: DailyOrdersPanelProps) {
  const [orders, setOrders] = useState<Order[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")
  const [playerQuery, setPlayerQuery] = useState("")
  const [playerSuggestions, setPlayerSuggestions] = useState<string[]>([])
  const [selectedPlayer, setSelectedPlayer] = useState("")
  const lookupTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dateKey = useMemo(() => formatDateKeyInAppTimeZone(new Date()), [])

  const loadOrders = useCallback(async () => {
    if (!selectedPlayer.trim()) {
      setOrders([])
      setIsLoading(false)
      return
    }
    setIsLoading(true)
    setError("")
    try {
      const data = await getCompletedOrdersByDate(dateKey, selectedPlayer)
      setOrders(data)
    } catch {
      setError("加载失败，请稍后再试")
    } finally {
      setIsLoading(false)
    }
  }, [dateKey, selectedPlayer])

  useEffect(() => {
    loadOrders()
  }, [loadOrders])

  const handlePlayerInput = (value: string) => {
    setPlayerQuery(value)
    setSelectedPlayer("")
    setOrders([])

    if (lookupTimer.current) {
      clearTimeout(lookupTimer.current)
    }

    if (!value.trim()) {
      setPlayerSuggestions([])
      return
    }

    lookupTimer.current = setTimeout(async () => {
      const suggestions = await searchPlayers(value)
      setPlayerSuggestions(suggestions)
    }, 300)
  }

  const selectPlayer = (name: string) => {
    setPlayerQuery(name)
    setSelectedPlayer(name)
    setPlayerSuggestions([])
  }

  useEffect(() => {
    return () => {
      if (lookupTimer.current) {
        clearTimeout(lookupTimer.current)
      }
    }
  }, [])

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
          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <Label className="text-muted-foreground">打手名称</Label>
            <div className="relative">
              <Input
                placeholder="输入打手名称"
                value={playerQuery}
                onChange={(e) => handlePlayerInput(e.target.value)}
                onFocus={async () => {
                  if (playerQuery.trim()) {
                    const suggestions = await searchPlayers(playerQuery)
                    setPlayerSuggestions(suggestions)
                  }
                }}
                onBlur={() => setTimeout(() => setPlayerSuggestions([]), 200)}
                className="h-12 text-base"
              />
              {playerSuggestions.length > 0 && (
                <div className="absolute z-20 top-full left-0 right-0 mt-1 bg-card border border-border rounded-xl shadow-lg overflow-hidden">
                  {playerSuggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      onClick={() => selectPlayer(suggestion)}
                      className="w-full px-4 py-3 text-left hover:bg-muted transition-colors text-foreground"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <p className="text-xs text-muted-foreground">仅展示本人当日已结单数据</p>
          </div>
          {/*<div className="grid grid-cols-2 gap-3">*/}
          {/*  <div className="rounded-2xl border border-border bg-card p-4">*/}
          {/*    <div className="flex items-center gap-2 text-muted-foreground text-sm">*/}
          {/*      <Package className="w-4 h-4" />*/}
          {/*      订单数*/}
          {/*    </div>*/}
          {/*    <div className="text-2xl font-semibold mt-2">{orders.length}</div>*/}
          {/*  </div>*/}
          {/*  <div className="rounded-2xl border border-border bg-card p-4">*/}
          {/*    <div className="flex items-center gap-2 text-muted-foreground text-sm">*/}
          {/*      <DollarSign className="w-4 h-4" />*/}
          {/*      总金额*/}
          {/*    </div>*/}
          {/*    <div className="text-2xl font-semibold mt-2">¥{totalAmount.toFixed(2)}</div>*/}
          {/*  </div>*/}
          {/*</div>*/}

          <div className="rounded-2xl border border-border bg-card p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-sm">
              <Users className="w-4 h-4" />
              参与人数
            </div>
            <div className="text-xl font-semibold mt-2">{totalPlayers}</div>
            <div className="text-xs text-muted-foreground mt-1">统计该打手相关订单的陪玩人数</div>
          </div>

          {isLoading && (
            <div className="text-sm text-muted-foreground">正在加载当日订单...</div>
          )}

          {!isLoading && error && (
            <div className="text-sm text-destructive">{error}</div>
          )}

          {!isLoading && !error && !selectedPlayer.trim() && (
            <div className="rounded-2xl border border-dashed border-border p-6 text-center text-muted-foreground">
              <Calendar className="w-8 h-8 mx-auto mb-2" />
              请输入并选择打手名称
            </div>
          )}

          {!isLoading && !error && selectedPlayer.trim() && orders.length === 0 && (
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

