"use client"

import { useState, useEffect, useMemo, useCallback } from "react"
import { ArrowLeft, Search, Filter, CheckCircle, Clock, XCircle, Calendar, Download, RefreshCw } from "lucide-react"
import { Input } from "@/components/ui/input"
import {
    addDailyBill,
    getDailyBills,
    getCompletedOrdersByDate,
    createSettlement,
    getSettlements,
    getOrders,
    settleDailyBills,
    updateOrderAdmin,
    updateOrderStatus,
    deleteOrder,
    regenerateCompletionCode,
    type Order,
    type DailyBill, Settlement,
} from "@/lib/store"
import { getItalyBillingDateFromDate } from "@/lib/billing"
import { formatDateInAppTimeZone, formatDateTimeInAppTimeZone } from "@/lib/datetime"
import * as XLSX from "xlsx"
import { BillsPanel } from "@/components/bills-panel"
import { PlayersPanel } from "@/components/players-panel"
import { calculatePlayerPayout } from "@/lib/commission"

import { type AdminUser } from "@/lib/order-types"

interface AdminPanelProps {
  onBack: () => void
}

type FilterType = "all" | "pending" | "completed" | "cancelled"
type StatsRange = "since_last" | "1" | "3" | "7"
type SettlementInputMode = "order_no" | "order_id"

export function AdminPanel({ onBack }: AdminPanelProps) {
  const [currentUser, setCurrentUser] = useState<AdminUser | null>(null)
  const [isLoadingUser, setIsLoadingUser] = useState(true)
  const [showBills, setShowBills] = useState(false)
  const [showPlayers, setShowPlayers] = useState(false)
  const [orders, setOrders] = useState<Order[]>([])
  const [filter, setFilter] = useState<FilterType>("all")
  const [search, setSearch] = useState("")
  const [showExportModal, setShowExportModal] = useState(false)
  const [exportDate, setExportDate] = useState(() => getItalyBillingDateFromDate(new Date()))
  const [exportOrders, setExportOrders] = useState<Order[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [editingOrder, setEditingOrder] = useState<Order | null>(null)
  const [editError, setEditError] = useState("")
  const [isSavingOrder, setIsSavingOrder] = useState(false)
  const [editForm, setEditForm] = useState({
    date: "",
    type: "",
    boss: "",
    players: "",
    amount: "",
    guarantee: "",
    splitAmount: "",
    notes: "",
  })
  const [dailyBills, setDailyBills] = useState<DailyBill[]>([])
  const [isLoadingDailyBills, setIsLoadingDailyBills] = useState(true)
  const [isSettlingDailyBills, setIsSettlingDailyBills] = useState(false)
  const [statsRange, setStatsRange] = useState<StatsRange>("since_last")
  const [lastSettlementEnd, setLastSettlementEnd] = useState<string | null>(null)
  const [isLoadingSettlements, setIsLoadingSettlements] = useState(true)
  const [showSettlementModal, setShowSettlementModal] = useState(false)
  const [settlementInput, setSettlementInput] = useState("")
  const [settlementInputMode, setSettlementInputMode] = useState<SettlementInputMode>("order_id")
  const [isCreatingSettlement, setIsCreatingSettlement] = useState(false)
  const todayBillingDate = getItalyBillingDateFromDate(new Date())

  // Load user session on mount
  useEffect(() => {
    async function loadSession() {
      try {
        const res = await fetch("/api/auth/admin-session", { cache: "no-store" })
        if (res.ok) {
          const data = await res.json()
          if (data.ok && data.user) {
            setCurrentUser(data.user)
          } else {
            onBack()
          }
        } else {
          onBack()
        }
      } catch (err) {
        console.error("Failed to load session", err)
        onBack()
      } finally {
        setIsLoadingUser(false)
      }
    }
    loadSession()
  }, [onBack])

  const refreshOrders = useCallback(async () => {
    if (currentUser && !currentUser.permissions.canReadOrders) {
      setOrders([])
      setIsLoading(false)
      return
    }
    const data = await getOrders()
    setOrders(data)
    setIsLoading(false)
  }, [currentUser])

  useEffect(() => {
    if (!isLoadingUser) {
      refreshOrders()
    }
  }, [refreshOrders, isLoadingUser])

  const refreshDailyBills = useCallback(async () => {
    if (currentUser && !currentUser.permissions.canReadBills) {
      setDailyBills([])
      setIsLoadingDailyBills(false)
      return
    }
    const data = await getDailyBills()
    setDailyBills(data)
    setIsLoadingDailyBills(false)
  }, [currentUser])

  useEffect(() => {
    if (!isLoadingUser) {
      refreshDailyBills()
    }
  }, [refreshDailyBills, isLoadingUser])

  const refreshSettlements = useCallback(async () => {
    if (currentUser && !currentUser.permissions.canReadSettlements) {
      setLastSettlementEnd(null)
      setIsLoadingSettlements(false)
      return
    }
    const data = await getSettlements()
    setLastSettlementEnd(data[0]?.end_completed_at ?? null)
    setIsLoadingSettlements(false)
  }, [currentUser])

  useEffect(() => {
    if (!isLoadingUser) {
      refreshSettlements()
    }
  }, [refreshSettlements, isLoadingUser])

  // 获取导出日期的订单
  useEffect(() => {
    if (showExportModal && currentUser?.permissions.canReadOrders) {
      getCompletedOrdersByDate(exportDate).then(setExportOrders)
    }
  }, [showExportModal, exportDate, currentUser])

  const handleStatusChange = async (orderNo: string, status: Order["status"]) => {
    await updateOrderStatus(orderNo, status)
    refreshOrders()
  }

  const handleDeleteOrder = async (orderNo: string) => {
    if (!window.confirm(`确定要删除订单 ${orderNo} 吗？`)) {
      return
    }
    const success = await deleteOrder(orderNo)
    if (success) {
      refreshOrders()
    } else {
      alert("删除失败，请稍后重试")
    }
  }

  const handleRegenerateCode = async (orderNo: string) => {
    if (!window.confirm(`确定要为订单 ${orderNo} 重新生成结单码吗？`)) {
      return
    }
    const newCode = await regenerateCompletionCode(orderNo)
    if (newCode) {
      try {
        await navigator.clipboard.writeText(newCode)
        alert(`结单码已成功重新生成并更新为 ${newCode}，已自动复制到剪切板！`)
      } catch (err) {
        console.error("Clipboard copy failed:", err)
        alert(`结单码已成功重新生成并更新为 ${newCode}（自动复制失败，请手动记录）。`)
      }
      refreshOrders()
    } else {
      alert("重新生成结单码失败，请重试")
    }
  }

  const handleEditOrder = (order: Order) => {
    setEditingOrder(order)
    setEditError("")
    setEditForm({
      date: order.date,
      type: order.type,
      boss: order.boss,
      players: order.players.join(","),
      amount: String(order.amount ?? ""),
      guarantee: order.guarantee == null ? "" : String(order.guarantee),
      splitAmount: order.split_amount.join(","),
      notes: order.notes ?? "",
    })
  }

  const handleSaveOrder = async () => {
    if (!editingOrder) return

    const players = editForm.players
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean)
    const splitAmount = editForm.splitAmount
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean)
      .map((value) => Number(value))

    if (!editForm.date || !editForm.type || !editForm.boss || !editForm.amount) {
      setEditError("请填写日期、类型、老板和金额")
      return
    }

    if (players.length === 0 || splitAmount.length === 0) {
      setEditError("陪玩和分账不能为空")
      return
    }

    if (players.length !== splitAmount.length) {
      setEditError("陪玩数量与分账数量不一致")
      return
    }

    const amount = Number(editForm.amount)
    if (!Number.isFinite(amount)) {
      setEditError("金额格式不正确")
      return
    }

    const guarantee = editForm.guarantee.trim() === "" ? undefined : Number(editForm.guarantee)
    if (guarantee !== undefined && !Number.isFinite(guarantee)) {
      setEditError("保底格式不正确")
      return
    }

    setIsSavingOrder(true)
    setEditError("")

    const result = await updateOrderAdmin(editingOrder.order_no, {
      date: editForm.date,
      type: editForm.type,
      boss: editForm.boss,
      players,
      amount,
      guarantee,
      split_amount: splitAmount,
      notes: editForm.notes.trim() || undefined,
    })

    setIsSavingOrder(false)

    if (!result?.ok) {
      setEditError("保存失败，请稍后重试")
      return
    }

    setEditingOrder(null)
    refreshOrders()
  }

  const filteredOrders = orders.filter(order => {
    // 状态筛选
    if (filter !== "all" && order.status !== filter) return false
    
    // 搜索筛选
    if (search) {
      const searchLower = search.toLowerCase()
      return (
        order.order_no.includes(search) ||
        order.type.toLowerCase().includes(searchLower) ||
        order.boss.toLowerCase().includes(searchLower) ||
        order.players.some((p: string) => p.toLowerCase().includes(searchLower))
      )
    }
    
    return true
  }).sort((a, b) => {
    const aCompleted = a.status === "completed" && a.completed_at
    const bCompleted = b.status === "completed" && b.completed_at
    if (aCompleted && bCompleted) {
      return new Date(b.completed_at as string).getTime() - new Date(a.completed_at as string).getTime()
    }
    return 0
  })

  const statsWindowStart = useMemo(() => {
    if (statsRange === "since_last") {
      return lastSettlementEnd ? new Date(lastSettlementEnd) : null
    }

    const days = Number(statsRange)
    if (!Number.isFinite(days) || days <= 0) return null

    const start = new Date()
    start.setHours(0, 0, 0, 0)
    start.setDate(start.getDate() - (days - 1))
    return start
  }, [statsRange, lastSettlementEnd])

  const statsOrders = useMemo(() => {
    if (!statsWindowStart) return orders

    return orders.filter((order) => new Date(order.created_at) >= statsWindowStart)
  }, [orders, statsWindowStart])

  // 统计数据
  const stats = useMemo(() => {
    return {
      total: statsOrders.length,
      pending: statsOrders.filter(o => o.status === "pending").length,
      completed: statsOrders.filter(o => o.status === "completed").length,
      todayAmount: statsOrders
        .filter(o => o.date === todayBillingDate && o.status !== "cancelled")
        .reduce((sum, o) => sum + Number(o.amount), 0),
    }
  }, [statsOrders, todayBillingDate])

  const markDailyBillAdded = async (date: string) => {
    const added = await addDailyBill(date)
    if (!added) {
      alert("加入账单失败，请稍后重试")
      return
    }

    refreshDailyBills()
  }

  const handleSettleDailyBills = async () => {
    setIsSettlingDailyBills(true)
    try {
      const result = await settleDailyBills()
      if (!result) {
        alert("结算失败，请稍后重试")
        return
      }

      if (result.created_count === 0) {
        alert("没有需要加入账单的订单")
        return
      }

      alert(`已加入账单：${result.created_count} 天`)
      refreshDailyBills()
    } finally {
      setIsSettlingDailyBills(false)
    }
  }

  const handleCreateSettlement = async () => {
    const value = settlementInput.trim()
    if (!value) {
      alert("请输入订单号或订单ID")
      return
    }

    setIsCreatingSettlement(true)
    const payload = settlementInputMode === "order_id"
      ? { from_order_id: value }
      : { from_order_no: value }
    const result = await createSettlement(payload)
    setIsCreatingSettlement(false)

    if (!result) {
      alert("清算失败，请检查订单是否已完成")
      return
    }

    exportOrdersToExcel(result.orders, `清算账单_${result.settlement.id}.xlsx`, result.settlement)
    alert(`已清算 ${result.orders.length} 单，生成账单 ${result.settlement.id}`)
    setShowSettlementModal(false)
    setSettlementInput("")
    refreshSettlements()
    refreshOrders()
  }

  // 导出相关数据
  const buildExportData = (sourceOrders: Order[], customSettlement?: Settlement) => {
    const orderDetails = sourceOrders.map(o => ({
      单号: o.order_no,
      日期: o.date,
      类型: o.type,
      老板: o.boss,
      下单人: o.created_by || "",
      金额: o.amount,
      保底: o.guarantee || "",
      陪玩: o.players.join(", "),
      状态: "已完成"
    }))

    const playerDetails: { 单号: string; 日期: string; 类型: string; 打手: string; 分账金额: number }[] = []
    sourceOrders.forEach(o => {
      o.players.forEach((player: string, i: number) => {
        playerDetails.push({
          单号: o.order_no,
          日期: o.date,
          类型: o.type,
          打手: player,
          分账金额: o.split_amount[i]
        })
      })
    })

    const playerSummaryMap = new Map<string, { count: number; total: number }>()
    sourceOrders.forEach(o => {
      o.players.forEach((player: string, i: number) => {
        const existing = playerSummaryMap.get(player) || { count: 0, total: 0 }
        playerSummaryMap.set(player, {
          count: existing.count + 1,
          total: existing.total + o.split_amount[i]
        })
      })
    })
    const playerSummary = Array.from(playerSummaryMap.entries()).map(([name, data]) => {
      const gross = data.total
      const actual = calculatePlayerPayout(gross)
      const marginDeduction = customSettlement?.margin_deductions?.[name] ?? 0
      const finalPayout = Number((actual - marginDeduction).toFixed(2))

      return {
        打手: name,
        接单数: data.count,
        总收入: gross,
        实际收入: actual,
        押金欠款: marginDeduction,
        实际应付: finalPayout,
      }
    }).sort((a, b) => b.总收入 - a.总收入)

    const totalAmount = sourceOrders.reduce((sum, o) => sum + Number(o.amount), 0)
    const totalPlayerIncome = playerSummary.reduce((sum, p) => sum + p.总收入, 0)
    const totalActualIncome = playerSummary.reduce((sum, p) => sum + p.实际收入, 0)
    const totalMarginDeduction = playerSummary.reduce((sum, p) => sum + p.押金欠款, 0)
    const totalFinalPayout = playerSummary.reduce((sum, p) => sum + p.实际应付, 0)

    return {
      orderDetails,
      playerDetails,
      playerSummary,
      stats: {
        orderCount: sourceOrders.length,
        totalAmount,
        totalPlayerIncome,
        totalActualIncome,
        totalMarginDeduction,
        totalFinalPayout,
        platformIncome: totalAmount - totalPlayerIncome
      }
    }
  }

  const exportOrdersToExcel = (sourceOrders: Order[], customFileName?: string, customSettlement?: Settlement) => {
    if (sourceOrders.length === 0) {
      alert("没有可导出的订单")
      return
    }

    const data = buildExportData(sourceOrders, customSettlement)
    const wb = XLSX.utils.book_new()

    const ws1 = XLSX.utils.json_to_sheet(data.orderDetails)
    ws1["!cols"] = [
      { wch: 18 },
      { wch: 12 },
      { wch: 14 },
      { wch: 12 },
      { wch: 12 },
      { wch: 10 },
      { wch: 10 },
      { wch: 20 },
      { wch: 8 },
    ]
    XLSX.utils.book_append_sheet(wb, ws1, "订单明细")

    const ws2 = XLSX.utils.json_to_sheet(data.playerDetails)
    ws2["!cols"] = [
      { wch: 18 },
      { wch: 12 },
      { wch: 14 },
      { wch: 12 },
      { wch: 12 },
    ]
    XLSX.utils.book_append_sheet(wb, ws2, "打手明细")

    const summaryWithTotal = [
      ...data.playerSummary,
      { 打手: "---", 接单数: "---", 总收入: "---", 实际收入: "---", 押金欠款: "---", 实际应付: "---" } as unknown as typeof data.playerSummary[0],
      { 
        打手: "合计", 
        接单数: data.playerSummary.reduce((s, p) => s + p.接单数, 0), 
        总收入: data.stats.totalPlayerIncome, 
        实际收入: data.stats.totalActualIncome,
        押金欠款: data.stats.totalMarginDeduction,
        实际应付: data.stats.totalFinalPayout
      }
    ]
    const ws3 = XLSX.utils.json_to_sheet(summaryWithTotal)
    ws3["!cols"] = [
      { wch: 12 },
      { wch: 10 },
      { wch: 12 },
      { wch: 12 },
    ]
    XLSX.utils.book_append_sheet(wb, ws3, "打手汇总")

    let fileName = customFileName
    if (!fileName) {
      const d = exportDate || new Date().toISOString().slice(0, 10)
      const yy = d.slice(2, 4)
      const mm = d.slice(5, 7)
      const dd = d.slice(8, 10)
      fileName = `清算账单_${yy}${mm}${dd}.xlsx`
    }

    XLSX.writeFile(wb, fileName)
  }

  const exportData = useMemo(() => {
    return buildExportData(exportOrders)
   }, [exportOrders])

  const handleExport = () => {
    exportOrdersToExcel(exportOrders)
     setShowExportModal(false)
   }

  const getStatusIcon = (status: Order["status"]) => {
    switch (status) {
      case "completed":
        return <CheckCircle className="w-4 h-4 text-green-500" />
      case "pending":
        return <Clock className="w-4 h-4 text-blue-500" />
      case "cancelled":
        return <XCircle className="w-4 h-4 text-red-500" />
    }
  }

  const getStatusText = (status: Order["status"]) => {
    switch (status) {
      case "completed":
        return "已完成"
      case "pending":
        return "待处理"
      case "cancelled":
        return "已取消"
    }
  }

  const formatDate = (dateStr: string) => {
    return formatDateInAppTimeZone(dateStr)
  }

  if (isLoading || isLoadingUser) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    )
  }

  if (showPlayers && currentUser?.permissions.canReadPlayers) {
    return <PlayersPanel onBack={() => setShowPlayers(false)} currentUser={currentUser} />
  }

  if (showBills && currentUser?.permissions.canReadBills) {
    return <BillsPanel onBack={() => setShowBills(false)} />
  }

  return (
    <div className="min-h-dvh flex flex-col bg-muted/30">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-card border-b border-border px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-1 -ml-1 hover:bg-muted rounded-lg transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-semibold">管理</h1>
        </div>
        <div className="flex items-center gap-2">
          {currentUser?.permissions.canReadPlayers && (
            <button
              onClick={() => setShowPlayers(true)}
              className="flex items-center gap-2 px-3 py-2 bg-secondary text-secondary-foreground rounded-lg text-sm font-medium hover:bg-secondary/80 transition-colors"
            >
              打手管理
            </button>
          )}
          {currentUser?.permissions.canReadBills && (
            <button
              onClick={() => setShowBills(true)}
              className="flex items-center gap-2 px-3 py-2 bg-secondary text-secondary-foreground rounded-lg text-sm font-medium hover:bg-secondary/80 transition-colors"
            >
              账单记录
            </button>
          )}
          {/*{currentUser?.permissions.canReadSettlements && (*/}
          {/*  <button*/}
          {/*    onClick={() => setShowExportModal(true)}*/}
          {/*    className="flex items-center gap-2 px-3 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"*/}
          {/*  >*/}
          {/*    <FileSpreadsheet className="w-4 h-4" />*/}
          {/*    手动导出*/}
          {/*  </button>*/}
          {/*)}*/}
        </div>
      </header>

      {/* Stats */}
      <div className="px-4 pt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">统计范围</span>
          <div className="flex items-center rounded-lg border border-border overflow-hidden">
            {(["since_last", "1", "3", "7"] as StatsRange[]).map((range) => (
              <button
                key={range}
                onClick={() => setStatsRange(range)}
                className={`px-3 py-1 text-xs font-medium transition-colors ${
                  statsRange === range
                    ? "bg-primary text-primary-foreground"
                    : "bg-card text-foreground hover:bg-muted"
                }`}
              >
                {range === "since_last" ? "自上次清算" : `${range}天`}
              </button>
            ))}
          </div>
        </div>
        <span className="text-xs text-muted-foreground">
          {isLoadingSettlements
            ? "清算记录加载中..."
            : statsRange === "since_last" && !lastSettlementEnd
              ? "未找到清算记录，显示全部"
              : statsWindowStart
                ? `起始: ${formatDateInAppTimeZone(statsWindowStart)}`
                : ""}
        </span>
      </div>
       <div className="p-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-sm text-muted-foreground">总订单</p>
          <p className="text-2xl font-bold">{stats.total}</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-sm text-muted-foreground">待处理</p>
          <p className="text-2xl font-bold text-blue-500">{stats.pending}</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-sm text-muted-foreground">已完成</p>
          <p className="text-2xl font-bold text-green-500">{stats.completed}</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <p className="text-sm text-muted-foreground">今日金额</p>
          <p className="text-2xl font-bold">¥{stats.todayAmount}</p>
        </div>
      </div>



      {/* Search & Filter */}
      <div className="px-4 space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="搜索单号、老板、陪玩..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <Filter className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          {(["all", "pending", "completed", "cancelled"] as FilterType[]).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-full text-sm whitespace-nowrap transition-colors ${
                filter === f
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted hover:bg-muted/80 text-foreground"
              }`}
            >
              {f === "all" ? "全部" : f === "pending" ? "待处理" : f === "completed" ? "已完成" : "已取消"}
            </button>
          ))}
        </div>
      </div>

      {/* Order List */}
      <div className="flex-1 p-4 space-y-3">
        {filteredOrders.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            暂无订单
          </div>
        ) : (
          filteredOrders.map(order => {
             const isCarryOverPending = order.status === "pending" && order.date < todayBillingDate
            const completedAtLabel = order.completed_at
              ? formatDateTimeInAppTimeZone(order.completed_at)
              : "-"

             return (
             <div key={order.id} className="bg-card rounded-xl border border-border overflow-hidden">
               {/* Card Header */}
               <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                 <div className="flex items-center gap-2">
                   {getStatusIcon(order.status)}
                   <span className="text-sm font-medium">{getStatusText(order.status)}</span>
                   {isCarryOverPending && (
                     <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 border border-amber-500/20">
                       跨日待结
                     </span>
                   )}
                 </div>
                <span className="text-sm text-muted-foreground">
                  {order.status === "completed" ? `完成: ${completedAtLabel}` : order.date}
                </span>
               </div>

               {/* Card Body */}
               <div className="p-4">
                 <div className="flex justify-between items-start mb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm text-muted-foreground">{order.order_no}</span>
                        {order.status === "pending" && (
                          <div className="flex items-center gap-1 bg-primary/5 border border-primary/10 rounded px-1.5 py-0.5">
                            <span className="text-[10px] font-semibold text-primary">
                              结单码: {order.completion_code}
                            </span>
                            <button
                              onClick={() => handleRegenerateCode(order.order_no)}
                              className="p-0.5 hover:bg-primary/10 rounded text-primary transition-colors"
                              title="重新生成结单码"
                            >
                              <RefreshCw className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                      <p className="font-medium mt-0.5">{order.boss}</p>
                      {order.created_by && <p className="text-xs text-muted-foreground mt-1">下单人：{order.created_by}</p>}
                    </div>
                   <p className="text-lg font-bold">¥{order.amount}</p>
                 </div>

                 <div className="flex items-center gap-2 text-sm">
                   <span className="text-muted-foreground">陪玩/打手:</span>
                   <div className="flex flex-wrap gap-1">
                     {order.players.map((player: string, i: number) => (
                       <span key={i} className="px-2 py-0.5 bg-muted rounded text-foreground">
                         {player}
                       </span>
                     ))}
                   </div>
                 </div>

                 <div className="flex items-center gap-2 text-sm mt-2">
                   <span className="text-muted-foreground">分账:</span>
                   {order.players.map((player: string, i: number) => (
                     <span key={i} className="text-foreground">
                       {player} ¥{order.split_amount[i]}
                     </span>
                   ))}
                 </div>

                 {order.notes && (
                   <div className="mt-3 bg-muted/40 p-2.5 rounded-lg border border-border/50 text-xs text-foreground break-all">
                     <span className="font-semibold text-muted-foreground">备注:</span> {order.notes}
                   </div>
                 )}

                 <div className="mt-3 pt-3 border-t border-border/50 flex flex-col gap-1 text-xs text-muted-foreground">
                   <div>创建时间: {formatDateTimeInAppTimeZone(order.created_at)}</div>
                   {order.completed_at && (
                     <div>完成时间: {formatDateTimeInAppTimeZone(order.completed_at)}</div>
                   )}
                   {order.settled_at && (
                     <div>结算时间: {formatDateTimeInAppTimeZone(order.settled_at)}</div>
                   )}
                 </div>
               </div>

               {/* Card Actions */}
               {currentUser?.permissions.canWriteOrders && order.status === "pending" && (
                 <div className="px-4 py-3 border-t border-border flex gap-2">
                   <button
                     onClick={() => handleStatusChange(order.order_no, "completed")}
                     className="flex-1 py-2 text-sm font-medium rounded-lg bg-green-500/10 text-green-600 hover:bg-green-500/20 transition-colors"
                   >
                     标记完成
                   </button>
                   <button
                     onClick={() => handleStatusChange(order.order_no, "cancelled")}
                     className="flex-1 py-2 text-sm font-medium rounded-lg bg-red-500/10 text-red-600 hover:bg-red-500/20 transition-colors"
                   >
                     取消订单
                   </button>
                 </div>
               )}
               {currentUser?.permissions.canWriteOrders && order.status !== "completed" && (
                 <div className="px-4 py-3 border-t border-border flex gap-2">
                   <button
                     onClick={() => handleEditOrder(order)}
                     className={`${order.status === "cancelled" ? "flex-1" : "w-full"} py-2 text-sm font-medium rounded-lg bg-foreground/5 text-foreground hover:bg-foreground/10 transition-colors`}
                   >
                     编辑订单
                   </button>
                   {order.status === "cancelled" && (
                     <button
                       onClick={() => handleDeleteOrder(order.order_no)}
                       className="flex-1 py-2 text-sm font-medium rounded-lg bg-red-500/10 text-red-600 hover:bg-red-500/20 transition-colors"
                     >
                       删除订单
                     </button>
                   )}
                 </div>
               )}
             </div>
           )})
        )}
      </div>

      {editingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setEditingOrder(null)}
          />
          <div className="relative bg-card rounded-2xl border border-border w-full max-w-md overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-border">
              <h2 className="text-lg font-semibold">编辑订单</h2>
              <p className="text-sm text-muted-foreground mt-1">结单后订单不可修改。</p>
            </div>
            <div className="p-6 space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">日期</label>
                <Input
                  type="date"
                  value={editForm.date}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, date: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">类型</label>
                <Input
                  value={editForm.type}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, type: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">老板</label>
                <Input
                  value={editForm.boss}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, boss: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">陪玩 (逗号分隔)</label>
                <Input
                  value={editForm.players}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, players: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">分账 (逗号分隔)</label>
                <Input
                  value={editForm.splitAmount}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, splitAmount: e.target.value }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <label className="text-sm font-medium">金额</label>
                  <Input
                    value={editForm.amount}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, amount: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">保底</label>
                  <Input
                    value={editForm.guarantee}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, guarantee: e.target.value }))}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">备注</label>
                <Input
                  value={editForm.notes}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, notes: e.target.value }))}
                />
              </div>
              {editError && <p className="text-sm text-destructive">{editError}</p>}
            </div>
            <div className="px-6 py-4 border-t border-border flex gap-3">
              <button
                onClick={() => setEditingOrder(null)}
                className="flex-1 py-3 text-sm font-medium rounded-xl border border-border hover:bg-muted transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleSaveOrder}
                disabled={isSavingOrder}
                className="flex-1 py-3 text-sm font-medium rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {isSavingOrder ? "保存中..." : "保存修改"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Export Modal */}
      {showExportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowExportModal(false)}
          />
          <div className="relative bg-card rounded-2xl border border-border w-full max-w-md overflow-hidden shadow-xl">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-border">
              <h2 className="text-lg font-semibold">导出账单</h2>
              <p className="text-sm text-muted-foreground mt-1">选择日期导出已完结订单的账单明细</p>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6">
              {/* Date Picker */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">选择日期</label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <input
                    type="date"
                    value={exportDate}
                    onChange={e => setExportDate(e.target.value)}
                    className="w-full h-12 pl-10 pr-4 rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                  />
                </div>
                <p className="text-sm text-muted-foreground">
                  已选择: {formatDate(exportDate)}
                </p>
              </div>

              {/* Preview Stats */}
              <div className="bg-muted/50 rounded-xl p-4 space-y-3">
                <h3 className="text-sm font-medium text-foreground">预览统计</h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">已完结订单:</span>
                    <span className="font-medium">{exportData.stats.orderCount} 单</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">总金额:</span>
                    <span className="font-medium">¥{exportData.stats.totalAmount}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">打手收入:</span>
                    <span className="font-medium">¥{exportData.stats.totalPlayerIncome}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">平台收入:</span>
                    <span className="font-medium text-green-600">¥{exportData.stats.platformIncome}</span>
                  </div>
                </div>
              </div>

              {/* Export Info */}
              <div className="text-sm text-muted-foreground space-y-1">
                <p>导出文件将包含:</p>
                <ul className="list-disc list-inside space-y-0.5 pl-2">
                  <li>订单明细 (单号、类型、金额等)</li>
                  <li>打手明细 (每单每人分账)</li>
                  <li>打手汇总 (接单数、总收入)</li>
                </ul>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-border flex gap-3">
              <button
                onClick={() => setShowExportModal(false)}
                className="flex-1 py-3 text-sm font-medium rounded-xl border border-border hover:bg-muted transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleExport}
                disabled={exportData.stats.orderCount === 0}
                className="flex-1 py-3 text-sm font-medium rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                导出 Excel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settlement Modal */}
      {showSettlementModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowSettlementModal(false)}
          />
          <div className="relative bg-card rounded-2xl border border-border w-full max-w-md overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-border">
              <h2 className="text-lg font-semibold">统一清算</h2>
              <p className="text-sm text-muted-foreground mt-1">从指定订单开始按完成时间清算</p>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSettlementInputMode("order_id")}
                  className={`px-3 py-1.5 rounded-full text-sm transition-colors ${
                    settlementInputMode === "order_id"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-foreground hover:bg-muted/80"
                  }`}
                >
                  订单ID
                </button>
                <button
                  onClick={() => setSettlementInputMode("order_no")}
                  className={`px-3 py-1.5 rounded-full text-sm transition-colors ${
                    settlementInputMode === "order_no"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-foreground hover:bg-muted/80"
                  }`}
                >
                  订单号
                </button>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">
                  {settlementInputMode === "order_id" ? "订单ID" : "订单号"}
                </label>
                <Input
                  value={settlementInput}
                  onChange={(e) => setSettlementInput(e.target.value)}
                  placeholder={settlementInputMode === "order_id" ? "例如 a92af308-4bb0-475c-aa7b-cdceb12f23f4" : "例如 ABC123"}
                />
              </div>
              <p className="text-xs text-muted-foreground">只会清算已完成且未结算的订单，成功后会自动下载 Excel。</p>
            </div>
            <div className="px-6 py-4 border-t border-border flex gap-3">
              <button
                onClick={() => setShowSettlementModal(false)}
                className="flex-1 py-3 text-sm font-medium rounded-xl border border-border hover:bg-muted transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleCreateSettlement}
                disabled={isCreatingSettlement}
                className="flex-1 py-3 text-sm font-medium rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {isCreatingSettlement ? "清算中..." : "开始清算"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
