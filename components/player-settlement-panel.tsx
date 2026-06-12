"use client"

import { useEffect, useRef, useState, useMemo } from "react"
import { ArrowLeft, Wallet, CalendarDays, ListOrdered } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatDateTimeInAppTimeZone, formatDateKeyInAppTimeZone } from "@/lib/datetime"
import { getPlayerSettlementSummary, searchPlayers, type PlayerSettlementSummary } from "@/lib/store"

interface PlayerSettlementPanelProps {
  onBack: () => void
}

type TabType = "today" | "cycle" | "history"

export function PlayerSettlementPanel({ onBack }: PlayerSettlementPanelProps) {
  const [playerQuery, setPlayerQuery] = useState("")
  const [playerSuggestions, setPlayerSuggestions] = useState<string[]>([])
  const [playerSettlement, setPlayerSettlement] = useState<PlayerSettlementSummary | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [activeTab, setActiveTab] = useState<TabType>("today")
  const lookupTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // New states for history date querying
  const [historyDate, setHistoryDate] = useState(() => {
    const d = new Date()
    const offset = d.getTimezoneOffset()
    const localDate = new Date(d.getTime() - offset * 60 * 1000)
    return localDate.toISOString().slice(0, 10)
  })
  const [historySettlement, setHistorySettlement] = useState<PlayerSettlementSummary | null>(null)
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)

  const handleInputChange = (value: string) => {
    setPlayerQuery(value)
    setPlayerSettlement(null)
    setHistorySettlement(null)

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

  const fetchHistory = async (playerName: string, dateStr: string) => {
    setIsLoadingHistory(true)
    try {
      const summary = await getPlayerSettlementSummary(playerName, dateStr)
      setHistorySettlement(summary)
    } finally {
      setIsLoadingHistory(false)
    }
  }

  const selectPlayer = async (name: string) => {
    setPlayerQuery(name)
    setPlayerSuggestions([])
    setIsLoading(true)
    try {
      const summary = await getPlayerSettlementSummary(name)
      setPlayerSettlement(summary)
      
      // Also fetch history
      await fetchHistory(name, historyDate)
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

  const todayDateKey = useMemo(() => formatDateKeyInAppTimeZone(new Date()), [])

  const todayOrders = useMemo(() => {
    if (!playerSettlement) return []
    return playerSettlement.orders.filter(order => order.date === todayDateKey)
  }, [playerSettlement, todayDateKey])

  const todayAmount = useMemo(() => {
    return todayOrders.reduce((sum, order) => sum + Number(order.split_amount), 0)
  }, [todayOrders])

  const displayedOrders = activeTab === "today" 
    ? todayOrders 
    : activeTab === "cycle" 
      ? (playerSettlement?.orders || []) 
      : (historySettlement?.orders || [])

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
          <h1 className="text-lg font-semibold">打手查询</h1>
          <p className="text-xs text-muted-foreground">查看当日已结单及本周期结算明细</p>
        </div>
      </header>

      <div className="flex-1 flex flex-col items-center p-4 sm:p-6">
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
          </div>

          {isLoading && (
            <div className="text-sm text-center text-muted-foreground py-8">正在加载数据...</div>
          )}

          {!isLoading && playerSettlement && (
            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-emerald-600/80 text-xs font-medium mb-2">
                    <CalendarDays className="w-4 h-4" />
                    今日 ({todayDateKey})
                  </div>
                  <div className="text-2xl font-bold text-emerald-600">¥{todayAmount}</div>
                  <div className="text-xs text-emerald-600/70">{todayOrders.length} 单已完成</div>
                </div>

                <div className="rounded-2xl border border-blue-500/20 bg-blue-500/5 p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-blue-600/80 text-xs font-medium mb-2">
                    <Wallet className="w-4 h-4" />
                    本周期 (未结算)
                  </div>
                  <div className="text-2xl font-bold text-blue-600">¥{playerSettlement.total_amount}</div>
                  <div className="text-xs text-blue-600/70">实际收入 ¥{playerSettlement.actual_income}</div>
                </div>
              </div>

              <div className="rounded-xl bg-muted/50 p-1 flex">
                <button
                  onClick={() => setActiveTab("today")}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
                    activeTab === "today" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  今日结单 ({todayOrders.length})
                </button>
                <button
                  onClick={() => setActiveTab("cycle")}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
                    activeTab === "cycle" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  本周期明细 ({playerSettlement.orders.length})
                </button>
                <button
                  onClick={() => {
                    setActiveTab("history")
                    if (playerQuery.trim() && !historySettlement && !isLoadingHistory) {
                      fetchHistory(playerQuery.trim(), historyDate)
                    }
                  }}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
                    activeTab === "history" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  按日期查询
                </button>
              </div>

              {activeTab === "history" && (
                <div className="rounded-2xl border border-border bg-card p-5 space-y-4 animate-in fade-in duration-200">
                  <div className="space-y-2">
                    <Label className="text-muted-foreground text-xs font-semibold">选择查询日期</Label>
                    <input
                      type="date"
                      value={historyDate}
                      onChange={async (e) => {
                        const newDate = e.target.value
                        setHistoryDate(newDate)
                        if (playerQuery.trim()) {
                          await fetchHistory(playerQuery.trim(), newDate)
                        }
                      }}
                      className="w-full h-11 px-3 rounded-xl border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                    />
                  </div>

                  {historySettlement && !isLoadingHistory && (
                    <div className="bg-primary/5 rounded-xl border border-primary/10 p-4 space-y-1">
                      <div className="text-xs text-primary/80 font-medium">当日账单总分成 ({historyDate})</div>
                      <div className="text-2xl font-bold text-primary">¥{historySettlement.total_amount}</div>
                      <div className="text-xs text-muted-foreground">实际应付 (扣除3%平台费): ¥{historySettlement.actual_income}</div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === "history" && isLoadingHistory && (
                <div className="text-sm text-center text-muted-foreground py-8">正在加载历史账单...</div>
              )}

              {!(activeTab === "history" && isLoadingHistory) && displayedOrders.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border p-8 text-center text-muted-foreground">
                  <ListOrdered className="w-8 h-8 mx-auto mb-3 opacity-50" />
                  {activeTab === "today" 
                    ? "今日暂无已完成订单" 
                    : activeTab === "cycle" 
                      ? "当前周期暂无已完成订单" 
                      : "该日期暂无完成订单"}
                </div>
              ) : !(activeTab === "history" && isLoadingHistory) && (
                <div className="space-y-3">
                  {displayedOrders.map((order) => (
                    <div key={order.order_no} className="rounded-xl border border-border bg-card p-4 shadow-sm space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{order.order_no}</div>
                          <div className="text-xs text-muted-foreground mt-1 truncate">
                            {order.type} · {order.boss}
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <div className="text-sm font-bold text-primary">¥{order.split_amount}</div>
                          <div className="text-[10px] text-muted-foreground mt-1">
                            分账金额
                          </div>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-border/40 flex justify-between items-center text-[10px] text-muted-foreground">
                        <div>
                          <span className="font-medium">完成:</span>{" "}
                          {order.completed_at ? formatDateTimeInAppTimeZone(order.completed_at) : "-"}
                        </div>
                        <div>
                          {order.settled_at ? (
                            <span className="text-emerald-600 font-medium bg-emerald-500/5 px-2 py-0.5 rounded-full border border-emerald-500/10">
                              已结算 ({formatDateTimeInAppTimeZone(order.settled_at).slice(5, 16)})
                            </span>
                          ) : (
                            <span className="text-amber-600 font-medium bg-amber-500/5 px-2 py-0.5 rounded-full border border-amber-500/10 animate-pulse">
                              待结算
                            </span>
                          )}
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
