"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { ArrowLeft, Calendar, Download, RefreshCw, Filter } from "lucide-react"
import { getSettlements, getSettlementOrders, type Settlement, type Order } from "@/lib/store"
import { formatDateTimeInAppTimeZone } from "@/lib/datetime"
import { calculatePlayerPayout, calculatePlatformIncome, calculateShareholderPayout, PLATFORM_SHAREHOLDER_COUNT } from "@/lib/commission"
import * as XLSX from "xlsx"
import { Button } from "@/components/ui/button"

function formatAmount(value: number | string | null | undefined) {
  const numericValue = typeof value === "number" ? value : Number(value ?? 0)
  if (!Number.isFinite(numericValue)) {
    return String(value ?? 0)
  }

  return Number.isInteger(numericValue)
    ? String(numericValue)
    : numericValue.toFixed(2).replace(/\.0+$/, "").replace(/(\.\d*[1-9])0+$/, "$1")
}

interface BillsPanelProps {
  onBack: () => void
}

export function BillsPanel({ onBack }: BillsPanelProps) {
  const [settlements, setSettlements] = useState<Settlement[]>([])
  const [selectedSettlementId, setSelectedSettlementId] = useState<string>("")
  const [settleAtFilter, setSettleAtFilter] = useState<string>("")
  
  const [isCustomIdMode, setIsCustomIdMode] = useState(false)
  const [customSettlementIdInput, setCustomSettlementIdInput] = useState("")
  const [weekAgoThreshold] = useState(() => Date.now() - 7 * 24 * 60 * 60 * 1000)

  const [orders, setOrders] = useState<Order[]>([])
  const [isLoadingOrders, setIsLoadingOrders] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isExporting, setIsExporting] = useState(false)
  
  // Preview states
  const [previewTab, setPreviewTab] = useState<"players" | "orders">("players")

  const loadData = useCallback(async () => {
    setIsLoading(true)
    try {
      const allSettlements = await getSettlements()
      setSettlements(allSettlements)
      
      const initialRecent = allSettlements.filter(s => new Date(s.created_at).getTime() >= weekAgoThreshold)
      if (initialRecent && initialRecent.length > 0) {
        setSelectedSettlementId(initialRecent[0].id)
        setIsCustomIdMode(false)
      } else if (allSettlements && allSettlements.length > 0) {
        setSelectedSettlementId(allSettlements[0].id)
        setCustomSettlementIdInput(allSettlements[0].id)
        setIsCustomIdMode(true)
      } else {
        setSelectedSettlementId("")
        setIsCustomIdMode(false)
      }
    } finally {
      setIsLoading(false)
    }
  }, [weekAgoThreshold])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Filter settlements based on settle_at date (creation date)
  const filteredSettlements = useMemo(() => {
    if (!settleAtFilter) return settlements
    return settlements.filter((s) => {
      const settleDateStr = s.created_at.slice(0, 10)
      return settleDateStr === settleAtFilter
    })
  }, [settlements, settleAtFilter])

  // Only display recent week's settlements in dropdown
  const recentSettlements = useMemo(() => {
    return filteredSettlements.filter((s) => new Date(s.created_at).getTime() >= weekAgoThreshold)
  }, [filteredSettlements, weekAgoThreshold])

  // Automatically adjust selected settlement when filtered settlements change
  useEffect(() => {
    if (isCustomIdMode) {
      return
    }
    if (recentSettlements.length > 0) {
      const exists = recentSettlements.some((s) => s.id === selectedSettlementId)
      if (!exists) {
        setSelectedSettlementId(recentSettlements[0].id)
      }
    } else {
      setIsCustomIdMode(true)
      setSelectedSettlementId(customSettlementIdInput)
    }
  }, [recentSettlements, selectedSettlementId, isCustomIdMode, customSettlementIdInput])

  // Fetch orders for the selected settlement
  useEffect(() => {
    if (!selectedSettlementId) {
      setOrders([])
      return
    }

    let active = true
    async function fetchOrders() {
      setIsLoadingOrders(true)
      try {
        const data = await getSettlementOrders(selectedSettlementId)
        if (active) {
          setOrders(data)
        }
      } catch (err) {
        console.error("Failed to fetch settlement orders:", err)
      } finally {
        if (active) {
          setIsLoadingOrders(false)
        }
      }
    }
    fetchOrders()

    return () => {
      active = false
    }
  }, [selectedSettlementId])

  const selectedSettlement = useMemo(() => {
    return settlements.find((s) => s.id === selectedSettlementId) || null
  }, [settlements, selectedSettlementId])

  // Precalculated player summary list for preview and export
  const playerSummaryList = useMemo(() => {
    if (!orders || !selectedSettlement) return []

    const playerSummaryMap = new Map<string, { count: number; total: number }>()
    orders.forEach((o) => {
      o.players.forEach((player: string, i: number) => {
        const existing = playerSummaryMap.get(player) || { count: 0, total: 0 }
        playerSummaryMap.set(player, {
          count: existing.count + 1,
          total: existing.total + o.split_amount[i],
        })
      })
    })

    return Array.from(playerSummaryMap.entries())
      .map(([name, data]) => {
        const gross = data.total
        const actual = calculatePlayerPayout(gross)
        const marginDeduction = selectedSettlement.margin_deductions?.[name] ?? 0
        const finalPayout = Number((actual - marginDeduction).toFixed(2))

        return {
          name,
          count: data.count,
          gross,
          actual,
          marginDeduction,
          finalPayout,
        }
      })
      .sort((a, b) => b.gross - a.gross)
  }, [orders, selectedSettlement])

  // Calculate stats dynamically for the settlement
  const displaySummary = useMemo(() => {
    if (!selectedSettlement) return null
    const platformIncome = calculatePlatformIncome(selectedSettlement.total_amount)
    const totalPlayerIncome = calculatePlayerPayout(selectedSettlement.total_amount)
    const avgCommissionPerPerson = calculateShareholderPayout(platformIncome, PLATFORM_SHAREHOLDER_COUNT)

    return {
      totalAmount: selectedSettlement.total_amount,
      totalPlayerIncome,
      platformIncome,
      participantCount: PLATFORM_SHAREHOLDER_COUNT,
      avgCommissionPerPerson,
      orderCount: selectedSettlement.order_count,
    }
  }, [selectedSettlement])

  const handleExport = async () => {
    if (!selectedSettlement) return
    setIsExporting(true)
    try {
      if (!orders || orders.length === 0) {
        alert("没有找到账单的订单数据")
        return
      }

      const orderDetails = orders.map((o) => ({
        单号: o.order_no,
        日期: o.date,
        类型: o.type,
        老板: o.boss,
        下单人: o.created_by || "",
        金额: o.amount,
        保底: o.guarantee == null ? "" : o.guarantee,
        陪玩: o.players.join(", "),
        状态: "已完成",
      }))

      const playerDetails: { 单号: string; 日期: string; 类型: string; 打手: string; 分账金额: number }[] = []
      orders.forEach((o) => {
        o.players.forEach((player: string, i: number) => {
          playerDetails.push({
            单号: o.order_no,
            日期: o.date,
            类型: o.type,
            打手: player,
            分账金额: o.split_amount[i],
          })
        })
      })

      const playerSummary = playerSummaryList.map((p) => ({
        打手: p.name,
        接单数: p.count,
        总收入: p.gross,
        实际收入: p.actual,
        押金欠款: p.marginDeduction,
        实际应付: p.finalPayout,
      }))

      const totalActualIncome = playerSummaryList.reduce((sum, p) => sum + p.actual, 0)
      const totalMarginDeduction = playerSummaryList.reduce((sum, p) => sum + p.marginDeduction, 0)
      const totalFinalPayout = playerSummaryList.reduce((sum, p) => sum + p.finalPayout, 0)

      const wb = XLSX.utils.book_new()

      const ws1 = XLSX.utils.json_to_sheet(orderDetails)
      ws1["!cols"] = [{ wch: 18 }, { wch: 12 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 20 }, { wch: 8 }]
      XLSX.utils.book_append_sheet(wb, ws1, "订单明细")

      const ws2 = XLSX.utils.json_to_sheet(playerDetails)
      ws2["!cols"] = [{ wch: 18 }, { wch: 12 }, { wch: 14 }, { wch: 12 }, { wch: 12 }]
      XLSX.utils.book_append_sheet(wb, ws2, "打手明细")

      const summaryWithTotal = [
        ...playerSummary,
        { 打手: "---", 接单数: "---", 总收入: "---", 实际收入: "---", 押金欠款: "---", 实际应付: "---" } as unknown as (typeof playerSummary)[0],
        {
          打手: "合计",
          接单数: playerSummary.reduce((s, p) => s + p.接单数, 0),
          总收入: selectedSettlement.total_player_income,
          实际收入: totalActualIncome,
          押金欠款: totalMarginDeduction,
          实际应付: totalFinalPayout,
        },
      ]
      const ws3 = XLSX.utils.json_to_sheet(summaryWithTotal)
      ws3["!cols"] = [{ wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }]
      XLSX.utils.book_append_sheet(wb, ws3, "打手汇总")

      const d = new Date(selectedSettlement.end_completed_at).toISOString().slice(0, 10)
      const yy = d.slice(2, 4)
      const mm = d.slice(5, 7)
      const dd = d.slice(8, 10)
      const filename = `清算账单_ID_${selectedSettlement.id.slice(0, 8)}_${yy}${mm}${dd}.xlsx`

      XLSX.writeFile(wb, filename)
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="min-h-dvh flex flex-col bg-muted/30">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-card border-b border-border px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-1 -ml-1 hover:bg-muted rounded-lg transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-semibold">账单记录</h1>
        </div>
        <button
          onClick={loadData}
          disabled={isLoading}
          className="p-2 -mr-1 hover:bg-muted rounded-lg transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-5 h-5 ${isLoading ? "animate-spin text-primary" : "text-muted-foreground"}`} />
        </button>
      </header>

      <div className="flex-1 p-4 md:p-6 max-w-lg mx-auto w-full">
        {isLoading ? (
          <div className="flex items-center justify-center h-40">
            <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
          </div>
        ) : settlements.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 mx-auto rounded-full bg-muted flex items-center justify-center mb-4">
              <Calendar className="w-8 h-8 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground">暂无账单记录</p>
          </div>
        ) : (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Filter Section */}
            <div className="bg-card rounded-2xl border border-border p-5 space-y-4 shadow-sm">
              <h3 className="font-semibold text-foreground text-sm flex items-center gap-2">
                <Filter className="w-4 h-4 text-primary" />
                筛选账单
              </h3>

              <div className="space-y-4">
                {/* 1. Settle At Date Filter */}
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground font-medium block">
                    按清算日期筛选 (settle_at)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="date"
                      value={settleAtFilter}
                      onChange={(e) => setSettleAtFilter(e.target.value)}
                      className="flex-1 h-10 px-3 rounded-lg border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                    {settleAtFilter && (
                      <Button
                        variant="outline"
                        onClick={() => setSettleAtFilter("")}
                        className="h-10 text-xs px-3"
                      >
                        重置
                      </Button>
                    )}
                  </div>
                </div>

                {/* 2. Settlement Dropdown */}
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground font-medium block">
                    选择账单 ID (只显示最近一周)
                  </label>
                  <select
                    value={isCustomIdMode ? "custom" : selectedSettlementId}
                    onChange={(e) => {
                      const val = e.target.value
                      if (val === "custom") {
                        setIsCustomIdMode(true)
                        setSelectedSettlementId(customSettlementIdInput)
                      } else {
                        setIsCustomIdMode(false)
                        setSelectedSettlementId(val)
                      }
                    }}
                    className="w-full h-10 px-3 rounded-lg border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                  >
                    {recentSettlements.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.id.slice(0, 8)}... ({s.created_at.slice(0, 10)} · {s.order_count}单 · ¥{s.total_amount})
                      </option>
                    ))}
                    <option value="custom">手动输入自定义 ID</option>
                  </select>
                </div>

                {/* Custom ID Input */}
                {isCustomIdMode && (
                  <div className="space-y-1.5 animate-in fade-in duration-200">
                    <label className="text-xs text-muted-foreground font-medium block">
                      手动输入账单 ID
                    </label>
                    <input
                      type="text"
                      placeholder="输入完整的 settlement_id"
                      value={customSettlementIdInput}
                      onChange={(e) => {
                        const val = e.target.value.trim()
                        setCustomSettlementIdInput(val)
                        setSelectedSettlementId(val)
                      }}
                      className="w-full h-10 px-3 rounded-lg border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Display Stats */}
            {selectedSettlement && displaySummary && (
              <div className="bg-gradient-to-br from-primary/10 to-primary/5 rounded-2xl border border-primary/20 p-6 shadow-sm">
                <div className="flex items-center gap-2 mb-6">
                  <Calendar className="w-5 h-5 text-primary" />
                  <h2 className="text-lg font-semibold text-foreground">
                    账单明细
                  </h2>
                </div>

                <div className="space-y-4">
                  <div className="flex justify-between items-end">
                    <span className="text-sm text-muted-foreground">总流水</span>
                    <span className="text-3xl font-bold text-foreground">¥{displaySummary.totalAmount}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-4 border-t border-primary/10">
                    <div>
                      <span className="text-xs text-muted-foreground block mb-1">打手分成</span>
                      <span className="text-lg font-semibold text-emerald-600">¥{displaySummary.totalPlayerIncome}</span>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground block mb-1">平台利润</span>
                      <span className="text-lg font-semibold text-blue-600">
                        ¥{formatAmount(displaySummary.platformIncome)}
                        ({displaySummary.participantCount}人各{formatAmount(displaySummary.avgCommissionPerPerson)})
                      </span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-primary/10 flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">结单数量</span>
                    <span className="font-medium text-foreground">{displaySummary.orderCount} 单</span>
                  </div>
                </div>
              </div>
            )}

            {/* Details and Actions */}
            {selectedSettlement && (
              <>
                <div className="bg-card rounded-2xl border border-border p-5 space-y-4 shadow-sm">
                  <h3 className="font-medium text-foreground">清算基本信息</h3>
                  <div className="space-y-3">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-muted-foreground">账单 ID</span>
                      <span className="font-mono text-xs">{selectedSettlement.id}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-muted-foreground">起始订单</span>
                      <span className="font-mono text-xs">{formatDateTimeInAppTimeZone(selectedSettlement.start_completed_at)}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-muted-foreground">截止订单</span>
                      <span className="font-mono text-xs">{formatDateTimeInAppTimeZone(selectedSettlement.end_completed_at)}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm pt-2 border-t border-border">
                      <span className="text-muted-foreground">清算时间 (settle_at)</span>
                      <span className="text-xs">{formatDateTimeInAppTimeZone(selectedSettlement.created_at)}</span>
                    </div>
                  </div>
                </div>

                {/* Settlement Interactive Preview */}
                {!isLoadingOrders && orders.length > 0 && (
                  <div className="bg-card rounded-2xl border border-border p-5 space-y-4 shadow-sm animate-in fade-in duration-200">
                    <div className="flex items-center justify-between border-b border-border pb-3">
                      <h3 className="font-semibold text-sm text-foreground">数据预览</h3>
                      <div className="flex bg-muted p-0.5 rounded-lg text-xs">
                        <button
                          onClick={() => setPreviewTab("players")}
                          className={`px-3 py-1.5 rounded-md transition-colors ${previewTab === "players" ? "bg-background font-medium text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                        >
                          打手汇总
                        </button>
                        <button
                          onClick={() => setPreviewTab("orders")}
                          className={`px-3 py-1.5 rounded-md transition-colors ${previewTab === "orders" ? "bg-background font-medium text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                        >
                          订单明细
                        </button>
                      </div>
                    </div>

                    {previewTab === "players" ? (
                      <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                        {playerSummaryList.map((p) => (
                          <div key={p.name} className="flex items-center justify-between p-3 rounded-xl bg-muted/40 border border-border/50 text-xs">
                            <div>
                              <div className="font-semibold text-foreground text-sm">{p.name}</div>
                              <div className="text-muted-foreground mt-0.5">{p.count} 单</div>
                            </div>
                            <div className="text-right">
                              <div className="font-bold text-foreground">¥{p.finalPayout} <span className="text-[10px] text-muted-foreground font-normal">(应付)</span></div>
                              <div className="text-[10px] text-muted-foreground mt-0.5">
                                总 ¥{p.gross} · 实际 ¥{p.actual} {p.marginDeduction > 0 && `· 扣压金 ¥${p.marginDeduction}`}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                        {orders.map((o) => (
                          <div key={o.order_no} className="p-3 rounded-xl bg-muted/40 border border-border/50 text-xs space-y-2">
                            <div className="flex justify-between items-start">
                              <div>
                                <span className="font-semibold text-foreground">{o.order_no}</span>
                                <span className="text-muted-foreground ml-2">({o.date})</span>
                              </div>
                              <span className="font-bold text-primary">¥{o.amount}</span>
                            </div>
                            <div className="flex justify-between items-center text-muted-foreground text-[10px]">
                              <div>类型: {o.type} · 老板: {o.boss}</div>
                              <div>分成: ¥{o.split_amount.reduce((s, v) => s + v, 0)}</div>
                            </div>
                            <div className="text-[10px] text-muted-foreground border-t border-border/40 pt-1.5 flex justify-between">
                              <span>陪玩: {o.players.join(", ")}</span>
                              {o.created_by && <span>下单人: {o.created_by}</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <Button
                  onClick={handleExport}
                  disabled={isExporting || isLoadingOrders}
                  className="w-full h-14 text-base rounded-xl shadow-md"
                >
                  {isExporting ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                      正在导出...
                    </>
                  ) : (
                    <>
                      <Download className="w-5 h-5 mr-2" />
                      导出清算账单明细
                    </>
                  )}
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
