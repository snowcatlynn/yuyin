"use client"

import { useEffect, useRef, useState, useMemo } from "react"
import { ArrowLeft, Wallet, CalendarDays, ListOrdered } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatDateTimeInAppTimeZone, formatDateKeyInAppTimeZone } from "@/lib/datetime"
import { getPlayerSettlementSummary, searchPlayers, type PlayerSettlementSummary, type PlayerSettlementOrder } from "@/lib/store"

interface PlayerSettlementPanelProps {
  onBack: () => void
}

type TabType = "pending" | "weekly" | "date"

export function PlayerSettlementPanel({ onBack }: PlayerSettlementPanelProps) {
  const [playerQuery, setPlayerQuery] = useState("")
  const [playerSuggestions, setPlayerSuggestions] = useState<string[]>([])
  const [activeTab, setActiveTab] = useState<TabType>("pending")
  const [isLoading, setIsLoading] = useState(false)
  const lookupTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Settlement states for the three tabs
  const [pendingSettlement, setPendingSettlement] = useState<PlayerSettlementSummary | null>(null)
  const [weeklySettlement, setWeeklySettlement] = useState<PlayerSettlementSummary | null>(null)
  const [dateSettlement, setDateSettlement] = useState<PlayerSettlementSummary | null>(null)

  // States for date querying
  const [historyDate, setHistoryDate] = useState(() => {
    const d = new Date()
    const offset = d.getTimezoneOffset()
    const localDate = new Date(d.getTime() - offset * 60 * 1000)
    return localDate.toISOString().slice(0, 10)
  })
  const [isLoadingDate, setIsLoadingDate] = useState(false)

  const handleInputChange = (value: string) => {
    setPlayerQuery(value)
    setPendingSettlement(null)
    setWeeklySettlement(null)
    setDateSettlement(null)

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

  const fetchDateSettlement = async (playerName: string, dateStr: string) => {
    setIsLoadingDate(true)
    try {
      const summary = await getPlayerSettlementSummary(playerName, dateStr, "date")
      setDateSettlement(summary)
    } finally {
      setIsLoadingDate(false)
    }
  }

  const selectPlayer = async (name: string) => {
    setPlayerQuery(name)
    setPlayerSuggestions([])
    setIsLoading(true)
    try {
      const [pendingRes, weeklyRes, dateRes] = await Promise.all([
        getPlayerSettlementSummary(name, undefined, "pending_settlement"),
        getPlayerSettlementSummary(name, undefined, "weekly"),
        getPlayerSettlementSummary(name, historyDate, "date")
      ])
      setPendingSettlement(pendingRes)
      setWeeklySettlement(weeklyRes)
      setDateSettlement(dateRes)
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

  const displayedOrders = useMemo(() => {
    if (activeTab === "pending") {
      return pendingSettlement?.orders || []
    } else if (activeTab === "weekly") {
      return weeklySettlement?.orders || []
    } else {
      return dateSettlement?.orders || []
    }
  }, [activeTab, pendingSettlement, weeklySettlement, dateSettlement])

  const renderOrderStatusBadge = (order: PlayerSettlementOrder) => {
    if (order.status === "completed") {
      if (order.settled_at) {
        return (
          <span className="text-emerald-600 font-medium bg-emerald-500/5 px-2 py-0.5 rounded-full border border-emerald-500/10">
            已结算 (账单日期: {formatDateKeyInAppTimeZone(order.settled_at)})
          </span>
        )
      } else {
        return (
          <span className="text-amber-600 font-medium bg-amber-500/5 px-2 py-0.5 rounded-full border border-amber-500/10">
            未结算
          </span>
        )
      }
    } else if (order.status === "cancelled") {
      return (
        <span className="text-muted-foreground font-medium bg-muted px-2 py-0.5 rounded-full border border-border">
          已取消
        </span>
      )
    } else {
      return (
        <span className="text-blue-600 font-medium bg-blue-500/5 px-2 py-0.5 rounded-full border border-blue-500/10 animate-pulse">
          进行中
        </span>
      )
    }
  }

  return (
    <div className="min-h-dvh flex flex-col bg-linear-to-b from-muted/50 to-background">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-xl border-b border-border px-4 py-3 flex items-center gap-3">
        <button
          onClick={onBack}
          className="p-2 -ml-2 hover:bg-muted rounded-xl transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-lg font-semibold">打手查询</h1>
          <p className="text-xs text-muted-foreground">查看待结算订单、本周明细或按日期查询账单明细</p>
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

          {!isLoading && pendingSettlement && (
            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-amber-600/80 text-xs font-medium mb-2">
                    <Wallet className="w-4 h-4" />
                    待结算
                  </div>
                  <div className="text-2xl font-bold text-amber-600">¥{pendingSettlement.total_amount}</div>
                  <div className="text-xs text-amber-600/70">实际应付: ¥{pendingSettlement.actual_income} ({pendingSettlement.orders.length}单)</div>
                </div>

                <div className="rounded-2xl border border-blue-500/20 bg-blue-500/5 p-4 space-y-1">
                  <div className="flex items-center gap-1.5 text-blue-600/80 text-xs font-medium mb-2">
                    <CalendarDays className="w-4 h-4" />
                    本周已完成
                  </div>
                  <div className="text-2xl font-bold text-blue-600">¥{weeklySettlement?.total_amount || 0}</div>
                  <div className="text-xs text-blue-600/70">实际应付: ¥{weeklySettlement?.actual_income || 0}</div>
                </div>
              </div>

              <div className="rounded-xl bg-muted/50 p-1 flex">
                <button
                  onClick={() => setActiveTab("pending")}
                  className={`flex-1 py-2 text-xs font-medium rounded-lg transition-colors truncate px-1 ${
                    activeTab === "pending" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  待结算订单 ({pendingSettlement.orders.length})
                </button>
                <button
                  onClick={() => setActiveTab("weekly")}
                  className={`flex-1 py-2 text-xs font-medium rounded-lg transition-colors truncate px-1 ${
                    activeTab === "weekly" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  本周明细 ({weeklySettlement?.orders.length || 0})
                </button>
                <button
                  onClick={() => {
                    setActiveTab("date")
                    if (playerQuery.trim() && !dateSettlement && !isLoadingDate) {
                      fetchDateSettlement(playerQuery.trim(), historyDate).then(r => r)
                    }
                  }}
                  className={`flex-1 py-2 text-xs font-medium rounded-lg transition-colors truncate px-1 ${
                    activeTab === "date" ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  按日期查询
                </button>
              </div>

              {activeTab === "date" && (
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
                          await fetchDateSettlement(playerQuery.trim(), newDate)
                        }
                      }}
                      className="w-full h-11 px-3 rounded-xl border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                    />
                  </div>

                  {dateSettlement && !isLoadingDate && (
                    <div className="bg-primary/5 rounded-xl border border-primary/10 p-4 space-y-1">
                      <div className="text-xs text-primary/80 font-medium">当日账单总分成 ({historyDate})</div>
                      <div className="text-2xl font-bold text-primary">¥{dateSettlement.total_amount}</div>
                      <div className="text-xs text-muted-foreground">实际应付 (扣除3%平台费): ¥{dateSettlement.actual_income}</div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === "date" && isLoadingDate && (
                <div className="text-sm text-center text-muted-foreground py-8">正在加载历史账单...</div>
              )}

              {!(activeTab === "date" && isLoadingDate) && displayedOrders.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border p-8 text-center text-muted-foreground">
                  <ListOrdered className="w-8 h-8 mx-auto mb-3 opacity-50" />
                  {activeTab === "pending" 
                    ? "暂无待结算的订单" 
                    : activeTab === "weekly" 
                      ? "本周暂无订单明细" 
                      : "该日期暂无完成订单"}
                </div>
              ) : !(activeTab === "date" && isLoadingDate) && (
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
                        <div className="text-right shrink-0">
                          <div className="text-sm font-bold text-primary">¥{order.split_amount}</div>
                          <div className="text-[10px] text-muted-foreground mt-1">
                            分账金额
                          </div>
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-border/40 flex justify-between items-center text-[10px] text-muted-foreground">
                        <div>
                          {order.status === "completed" ? (
                            <>
                              <span className="font-medium">完成:</span>{" "}
                              {order.completed_at ? formatDateTimeInAppTimeZone(order.completed_at) : "-"}
                            </>
                          ) : (
                            <>
                              <span className="font-medium">状态:</span>{" "}
                              {order.status === "cancelled" ? "已取消" : "进行中"}
                            </>
                          )}
                        </div>
                        <div>
                          {renderOrderStatusBadge(order)}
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
