"use client"

import { useState, useEffect, useCallback } from "react"
import { ArrowLeft, Calendar, FileSpreadsheet, Download, RefreshCw } from "lucide-react"
import { getSettlements, getSettlementOrders, type Settlement, type Order } from "@/lib/store"
import { formatDateInAppTimeZone, formatDateTimeInAppTimeZone } from "@/lib/datetime"
import * as XLSX from "xlsx"
import { Button } from "@/components/ui/button"

interface BillsPanelProps {
  onBack: () => void
}

export function BillsPanel({ onBack }: BillsPanelProps) {
  const [latestSettlement, setLatestSettlement] = useState<Settlement | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isExporting, setIsExporting] = useState(false)

  const loadData = useCallback(async () => {
    setIsLoading(true)
    try {
      const settlements = await getSettlements()
      if (settlements && settlements.length > 0) {
        setLatestSettlement(settlements[0])
      } else {
        setLatestSettlement(null)
      }
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleExport = async () => {
    if (!latestSettlement) return
    setIsExporting(true)
    try {
      const orders = await getSettlementOrders(latestSettlement.id)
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
        保底: o.guarantee || "",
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
      const playerSummary = Array.from(playerSummaryMap.entries())
        .map(([name, data]) => {
          const gross = data.total
          const actual = Number((gross * 0.97).toFixed(2))
          const marginDeduction = latestSettlement.margin_deductions?.[name] ?? 0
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
          总收入: latestSettlement.total_player_income,
          实际收入: totalActualIncome,
          押金欠款: totalMarginDeduction,
          实际应付: totalFinalPayout,
        },
      ]
      const ws3 = XLSX.utils.json_to_sheet(summaryWithTotal)
      ws3["!cols"] = [{ wch: 12 }, { wch: 10 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }]
      XLSX.utils.book_append_sheet(wb, ws3, "打手汇总")

      const d = new Date(latestSettlement.end_completed_at).toISOString().slice(0, 10)
      const yy = d.slice(2, 4)
      const mm = d.slice(5, 7)
      const dd = d.slice(8, 10)
      XLSX.writeFile(wb, `清算账单_${yy}${mm}${dd}.xlsx`)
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
        ) : !latestSettlement ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 mx-auto rounded-full bg-muted flex items-center justify-center mb-4">
              <Calendar className="w-8 h-8 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground">暂无账单记录</p>
          </div>
        ) : (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="bg-gradient-to-br from-primary/10 to-primary/5 rounded-2xl border border-primary/20 p-6">
              <div className="flex items-center gap-2 mb-6">
                <Calendar className="w-5 h-5 text-primary" />
                <h2 className="text-lg font-semibold text-foreground">前一日账单</h2>
              </div>
              
              <div className="space-y-4">
                <div className="flex justify-between items-end">
                  <span className="text-sm text-muted-foreground">总流水</span>
                  <span className="text-3xl font-bold text-foreground">¥{latestSettlement.total_amount}</span>
                </div>
                
                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-primary/10">
                  <div>
                    <span className="text-xs text-muted-foreground block mb-1">打手分成</span>
                    <span className="text-lg font-semibold text-emerald-600">¥{latestSettlement.total_player_income}</span>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground block mb-1">平台利润</span>
                    <span className="text-lg font-semibold text-blue-600">¥{latestSettlement.platform_income}</span>
                  </div>
                </div>

                <div className="pt-4 border-t border-primary/10 flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">结单数量</span>
                  <span className="font-medium text-foreground">{latestSettlement.order_count} 单</span>
                </div>
              </div>
            </div>

            <div className="bg-card rounded-2xl border border-border p-5 space-y-4 shadow-sm">
              <h3 className="font-medium text-foreground">账单周期</h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">起始订单</span>
                  <span className="font-mono">{formatDateTimeInAppTimeZone(latestSettlement.start_completed_at)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">截止订单</span>
                  <span className="font-mono">{formatDateTimeInAppTimeZone(latestSettlement.end_completed_at)}</span>
                </div>
                <div className="flex justify-between items-center text-sm pt-2 border-t border-border">
                  <span className="text-muted-foreground">生成时间</span>
                  <span>{formatDateTimeInAppTimeZone(latestSettlement.created_at)}</span>
                </div>
              </div>
            </div>

            <Button
              onClick={handleExport}
              disabled={isExporting}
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
                  导出账单明细
                </>
              )}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
