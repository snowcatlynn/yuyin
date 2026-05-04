"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowLeft, Wallet, Users } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatDateInAppTimeZone, formatDateTimeInAppTimeZone } from "@/lib/datetime"
import { getPlayerSettlementSummary, searchPlayers, type PlayerSettlementSummary } from "@/lib/store"

interface PlayerSettlementPanelProps {
  onBack: () => void
}

export function PlayerSettlementPanel({ onBack }: PlayerSettlementPanelProps) {
  const [playerQuery, setPlayerQuery] = useState("")
  const [playerSuggestions, setPlayerSuggestions] = useState<string[]>([])
  const [playerSettlement, setPlayerSettlement] = useState<PlayerSettlementSummary | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const lookupTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const handleInputChange = (value: string) => {
    setPlayerQuery(value)
    setPlayerSettlement(null)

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

  const selectPlayer = async (name: string) => {
    setPlayerQuery(name)
    setPlayerSuggestions([])
    setIsLoading(true)
    try {
      const summary = await getPlayerSettlementSummary(name)
      setPlayerSettlement(summary)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    return () => {
      if (lookupTimer.current) {
        clearTimeout(lookupTimer.current)
      }
    }
  }, [])

  return (
    <div className="min-h-dvh flex flex-col bg-gradient-to-b from-muted/50 to-background">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-xl border-b border-border px-4 py-3 flex items-center gap-3">
        <button
          onClick={onBack}
          className="p-2 -ml-2 hover:bg-muted rounded-xl transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-lg font-semibold">结算周期查询</h1>
          <p className="text-xs text-muted-foreground">仅查看当前周期已结单明细</p>
        </div>
      </header>

      <div className="flex-1 flex flex-col items-center p-6">
        <div className="w-full max-w-md space-y-6">
          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <Label className="text-muted-foreground">打手名称</Label>
            <div className="relative">
              <Input
                placeholder="输入打手名称"
                value={playerQuery}
                onChange={(e) => handleInputChange(e.target.value)}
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
            <p className="text-xs text-muted-foreground">仅展示，不支持修改</p>
          </div>

          {isLoading && (
            <div className="text-sm text-muted-foreground">正在加载结算明细...</div>
          )}

          {!isLoading && playerSettlement && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
                <div className="flex items-center gap-2 text-muted-foreground text-sm">
                  <Wallet className="w-4 h-4" />
                  本周期汇总
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">总额</span>
                  <span className="font-medium">¥{playerSettlement.total_amount}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">实际收入 (97%)</span>
                  <span className="font-medium text-emerald-600">¥{playerSettlement.actual_income}</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  {playerSettlement.cycle_start
                    ? `周期开始: ${formatDateTimeInAppTimeZone(playerSettlement.cycle_start)}`
                    : "周期开始: 初始"}
                </div>
              </div>

              {playerSettlement.orders.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border p-6 text-center text-muted-foreground">
                  <Users className="w-8 h-8 mx-auto mb-2" />
                  当前周期暂无已完成订单
                </div>
              ) : (
                <div className="space-y-3">
                  {playerSettlement.orders.map((order) => (
                    <div key={order.order_no} className="rounded-2xl border border-border bg-card p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-semibold">{order.order_no}</div>
                          <div className="text-xs text-muted-foreground">{order.type} · {order.boss}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-semibold">¥{order.split_amount}</div>
                          <div className="text-xs text-muted-foreground">
                            完成: {order.completed_at ? formatDateInAppTimeZone(order.completed_at) : "-"}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

