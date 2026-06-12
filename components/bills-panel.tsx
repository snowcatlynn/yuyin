"use client"

import { useState, useEffect, useCallback, useMemo } from "react"
import { ArrowLeft, Calendar, Download, RefreshCw, Filter } from "lucide-react"
import { getSettlements, getSettlementOrders, type Settlement, type Order } from "@/lib/store"
import { formatDateTimeInAppTimeZone } from "@/lib/datetime"
import * as XLSX from "xlsx"
import { Button } from "@/components/ui/button"

interface BillsPanelProps {
  onBack: () => void
}

export function BillsPanel({ onBack }: BillsPanelProps) {
  const [settlements, setSettlements] = useState<Settlement[]>([])
  const [selectedSettlementId, setSelectedSettlementId] = useState<string>("")
  const [settleAtFilter, setSettleAtFilter] = useState<string>("")
  const [selectedOrderDate, setSelectedOrderDate] = useState<string>("all")
  
  const [isCustomIdMode, setIsCustomIdMode] = useState(false)
  const [customSettlementIdInput, setCustomSettlementIdInput] = useState("")
  const [weekAgoThreshold] = useState(() => Date.now() - 7 * 24 * 60 * 60 * 1000)

  const [orders, setOrders] = useState<Order[]>([])
  const [isLoadingOrders, setIsLoadingOrders] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isExporting, setIsExporting] = useState(false)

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
      // created_at is ISO string, e.g. "2026-06-11T12:00:00.000Z"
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
          setSelectedOrderDate("all") // Reset date filter inside settlement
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

  // Get unique daily billing dates for orders inside this settlement
  const uniqueOrderDates = useMemo(() => {
    if (!orders || orders.length === 0) return []
    const dates = new Set(orders.map((o) => o.date))
    return Array.from(dates).sort()
  }, [orders])

  // Calculate stats dynamically based on the date filter
  const displaySummary = useMemo(() => {
    if (!selectedSettlement) return null
    if (selectedOrderDate === "all") {
      return {
        totalAmount: selectedSettlement.total_amount,
        totalPlayerIncome: selectedSettlement.total_player_income,
        platformIncome: selectedSettlement.platform_income,
        orderCount: selectedSettlement.order_count,
      }
    }

    const filtered = orders.filter((o) => o.date === selectedOrderDate)
    const totalAmount = filtered.reduce((sum, o) => sum + o.amount, 0)
    const totalPlayerIncome = filtered.reduce(
      (sum, o) => sum + o.split_amount.reduce((s, val) => s + val, 0),
      0
    )
    const platformIncome = totalAmount - totalPlayerIncome

    return {
      totalAmount,
      totalPlayerIncome,
      platformIncome,
      orderCount: filtered.length,
    }
  }, [selectedSettlement, selectedOrderDate, orders])

  const handleExport = async () => {
    if (!selectedSettlement) return
    setIsExporting(true)
    try {
      const exportOrdersList = selectedOrderDate === "all"
        ? orders
        : orders.filter((o) => o.date === selectedOrderDate)

      if (!exportOrdersList || exportOrdersList.length === 0) {
        alert("没有找到账单的订单数据")
        return
      }

      const orderDetails = exportOrdersList.map((o) => ({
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
      exportOrdersList.forEach((o) => {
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

      const playerSummaryMap = new Map<string, { count: number; total: number }>()
      exportOrdersList.forEach((o) => {
        o.players.forEach((player: string, i: number) => {
          const existing = playerSummaryMap.get(player) || { count: 0, total: 0 }
          playerSummaryMap.set(player, {
            count: existing.count + 1,
            total: existing.total + o.split_amount[i],
          })
        })
      })

      const playerSummary = Array.from(playerSummaryMap.entries())
        .map(([name, data]) => {
          const gross = data.total
          const actual = Number((gross * 0.97).toFixed(2))
          // Only apply margin deductions if exporting the entire settlement
          const marginDeduction = selectedOrderDate === "all"
            ? (selectedSettlement.margin_deductions?.[name] ?? 0)
            : 0
          const finalPayout = Number((actual - marginDeduction).toFixed(2))

          return {
            打手: name,
            接单数: data.count,
            总收入: gross,
            实际收入: actual,
            押金欠款: marginDeduction,
            实际应付: finalPayout,
          }
        })
        .sort((a, b) => b.总收入 - a.总收入)

      const totalActualIncome = playerSummary.reduce((sum, p) => sum + p.实际收入, 0)
      const totalMarginDeduction = playerSummary.reduce((sum, p) => sum + p.押金欠款, 0)
      const totalFinalPayout = playerSummary.reduce((sum, p) => sum + p.实际应付, 0)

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
          总收入: selectedOrderDate === "all"
            ? selectedSettlement.total_player_income
            : playerSummary.reduce((sum, p) => sum + p.总收入, 0),
          实际收入: totalActualIncome,
          押金欠款: totalMarginDeduction,
          实际应付: totalFinalPayout,
        },
      ]
      const ws3 = XLSX.utils.json_to_sheet(summaryWithTotal)
      ws3["!cols"] = [{ wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }]
      XLSX.utils.book_append_sheet(wb, ws3, "打手汇总")

      let filename = ""
      if (selectedOrderDate === "all") {
        const d = new Date(selectedSettlement.end_completed_at).toISOString().slice(0, 10)
        const yy = d.slice(2, 4)
        const mm = d.slice(5, 7)
        const dd = d.slice(8, 10)
        filename = `清算账单_ID_${selectedSettlement.id.slice(0, 8)}_${yy}${mm}${dd}.xlsx`
      } else {
        const yy = selectedOrderDate.slice(2, 4)
        const mm = selectedOrderDate.slice(5, 7)
        const dd = selectedOrderDate.slice(8, 10)
        filename = `每日账单_ID_${selectedSettlement.id.slice(0, 8)}_${yy}${mm}${dd}.xlsx`
      }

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
                筛选账单与导出日期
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

                {/* 3. Daily Order Date Dropdown */}
                {selectedSettlement && (
                  <div className="space-y-1.5 animate-in fade-in duration-200">
                    <label className="text-xs text-muted-foreground font-medium block">
                      选择要导出的具体日期
                    </label>
                    <select
                      value={selectedOrderDate}
                      onChange={(e) => setSelectedOrderDate(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-50"
                      disabled={isLoadingOrders}
                    >
                      <option value="all">所有日期 (合并导出整笔账单)</option>
                      {uniqueOrderDates.map((d) => (
                        <option key={d} value={d}>
                          {d} (单日账单)
                        </option>
                      ))}
                    </select>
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
                    {selectedOrderDate === "all" ? "账单合并明细" : `${selectedOrderDate} 账单明细`}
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
                      <span className="text-lg font-semibold text-blue-600">¥{displaySummary.platformIncome}</span>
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
                      {selectedOrderDate === "all" ? "导出清算账单明细" : `导出 ${selectedOrderDate} 日账单`}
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
