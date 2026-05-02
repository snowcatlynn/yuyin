"use client"

import { useState, useEffect, useMemo, useCallback } from "react"
import { ArrowLeft, Search, Filter, CheckCircle, Clock, XCircle, Calendar, Download, FileSpreadsheet } from "lucide-react"
import { Input } from "@/components/ui/input"
import {
  DEFAULT_ORDER_TYPES,
  addDailyBill,
  createOrderType,
  getDailyBills,
  getCompletedOrdersByDate,
  getOrderTypes,
  getOrders,
  settleDailyBills,
  updateOrderAdmin,
  updateOrderStatus,
  updateOrderType,
  type OrderType,
  type Order,
  type DailyBill,
} from "@/lib/store"
import { getItalyBillingDateFromDate } from "@/lib/billing"
import * as XLSX from "xlsx"

interface AdminPanelProps {
  onBack: () => void
}

type FilterType = "all" | "pending" | "completed" | "cancelled"

export function AdminPanel({ onBack }: AdminPanelProps) {
  const [orders, setOrders] = useState<Order[]>([])
  const [orderTypes, setOrderTypes] = useState<OrderType[]>(DEFAULT_ORDER_TYPES)
  const [filter, setFilter] = useState<FilterType>("all")
  const [search, setSearch] = useState("")
  const [showExportModal, setShowExportModal] = useState(false)
  const [exportDate, setExportDate] = useState(() => getItalyBillingDateFromDate(new Date()))
  const [exportOrders, setExportOrders] = useState<Order[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingTypes, setIsLoadingTypes] = useState(true)
  const [newTypeName, setNewTypeName] = useState("")
  const [editingTypeId, setEditingTypeId] = useState<string | null>(null)
  const [editingTypeName, setEditingTypeName] = useState("")
  const [typeActionLoadingId, setTypeActionLoadingId] = useState<string | null>(null)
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
  const todayBillingDate = getItalyBillingDateFromDate(new Date())

  const refreshOrders = useCallback(async () => {
    const data = await getOrders()
    setOrders(data)
    setIsLoading(false)
  }, [])

  const refreshOrderTypes = useCallback(async () => {
    const data = await getOrderTypes()
    setOrderTypes(data)
    setIsLoadingTypes(false)
  }, [])

  useEffect(() => {
    refreshOrders()
  }, [refreshOrders])

  useEffect(() => {
    refreshOrderTypes()
  }, [refreshOrderTypes])

  const refreshDailyBills = useCallback(async () => {
    const data = await getDailyBills()
    setDailyBills(data)
    setIsLoadingDailyBills(false)
  }, [])

  useEffect(() => {
    refreshDailyBills()
  }, [refreshDailyBills])

  // 获取导出日期的订单
  useEffect(() => {
    if (showExportModal) {
      getCompletedOrdersByDate(exportDate).then(setExportOrders)
    }
  }, [showExportModal, exportDate])

  const handleStatusChange = async (orderNo: string, status: Order["status"]) => {
    await updateOrderStatus(orderNo, status)
    refreshOrders()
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
    const handleStartEditType = (orderType: OrderType) => {
    setEditingTypeId(orderType.id)
    setEditingTypeName(orderType.name)
  }

  const handleCancelEditType = () => {
    setEditingTypeId(null)
    setEditingTypeName("")
  }

  const handleSaveEditType = async (orderType: OrderType) => {
    const name = editingTypeName.trim()
    if (!name) return

    setTypeActionLoadingId(orderType.id)
    const updated = await updateOrderType(orderType.id, { name })
    setTypeActionLoadingId(null)

    if (!updated) {
      alert("修改订单类型失败，请稍后重试")
      return
    }

    handleCancelEditType()
    refreshOrderTypes()
  }

  const handleToggleOrderTypeEnabled = async (orderType: OrderType) => {
    if (orderType.is_system) return

    setTypeActionLoadingId(orderType.id)
    const updated = await updateOrderType(orderType.id, { enabled: !orderType.enabled })
    setTypeActionLoadingId(null)

    if (!updated) {
      alert("更新订单类型状态失败，请稍后重试")
      return
    }

    refreshOrderTypes()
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
  })

  // 统计数据
  const stats = useMemo(() => {
    return {
      total: orders.length,
      pending: orders.filter(o => o.status === "pending").length,
      completed: orders.filter(o => o.status === "completed").length,
      todayAmount: orders
        .filter(o => o.date === todayBillingDate)
        .reduce((sum, o) => sum + Number(o.amount), 0),
    }
  }, [orders, todayBillingDate])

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

  // 导出相关数据
  const exportData = useMemo(() => {
    // 订单明细
    const orderDetails = exportOrders.map(o => ({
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

    // 打手明细 - 每个打手每单一条记录
    const playerDetails: { 单号: string; 日期: string; 类型: string; 打手: string; 分账金额: number }[] = []
    exportOrders.forEach(o => {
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

    // 打手汇总
    const playerSummaryMap = new Map<string, { count: number; total: number }>()
    exportOrders.forEach(o => {
      o.players.forEach((player: string, i: number) => {
        const existing = playerSummaryMap.get(player) || { count: 0, total: 0 }
        playerSummaryMap.set(player, {
          count: existing.count + 1,
          total: existing.total + o.split_amount[i]
        })
      })
    })
    const playerSummary = Array.from(playerSummaryMap.entries()).map(([name, data]) => ({
      打手: name,
      接单数: data.count,
      总收入: data.total
    })).sort((a, b) => b.总收入 - a.总收入)

    // 总计
    const totalAmount = exportOrders.reduce((sum, o) => sum + Number(o.amount), 0)
    const totalPlayerIncome = playerSummary.reduce((sum, p) => sum + p.总收入, 0)

    return {
      orderDetails,
      playerDetails,
      playerSummary,
      stats: {
        orderCount: exportOrders.length,
        totalAmount,
        totalPlayerIncome,
        platformIncome: totalAmount - totalPlayerIncome
      }
    }
  }, [exportOrders])

  const handleExport = () => {
    if (exportData.orderDetails.length === 0) {
      alert("所选日期没有已完结的订单")
      return
    }

    const wb = XLSX.utils.book_new()
    
    // Sheet 1: 订单明细
    const ws1 = XLSX.utils.json_to_sheet(exportData.orderDetails)
    ws1["!cols"] = [
      { wch: 18 }, // 单号
      { wch: 12 }, // 日期
      { wch: 14 }, // 类型
      { wch: 12 }, // 老板
      { wch: 12 }, // 下单人
      { wch: 10 }, // 金额
      { wch: 10 }, // 保底
      { wch: 20 }, // 陪玩
      { wch: 8 },  // 状态
    ]
    XLSX.utils.book_append_sheet(wb, ws1, "订单明细")

    // Sheet 2: 打手明细
    const ws2 = XLSX.utils.json_to_sheet(exportData.playerDetails)
    ws2["!cols"] = [
      { wch: 18 }, // 单号
      { wch: 12 }, // 日期
      { wch: 14 }, // 类型
      { wch: 12 }, // 打手
      { wch: 12 }, // 分账金额
    ]
    XLSX.utils.book_append_sheet(wb, ws2, "打手明细")

    // Sheet 3: 打手汇总
    const summaryWithTotal = [
      ...exportData.playerSummary,
      { 打手: "---", 接单数: "---", 总收入: "---" } as unknown as typeof exportData.playerSummary[0],
      { 打手: "合计", 接单数: exportData.playerSummary.reduce((s, p) => s + p.接单数, 0), 总收入: exportData.stats.totalPlayerIncome }
    ]
    const ws3 = XLSX.utils.json_to_sheet(summaryWithTotal)
    ws3["!cols"] = [
      { wch: 12 }, // 打手
      { wch: 10 }, // 接单数
      { wch: 12 }, // 总收入
    ]
    XLSX.utils.book_append_sheet(wb, ws3, "打手汇总")

    // 导出
    const fileName = `账单_${exportDate}.xlsx`
    XLSX.writeFile(wb, fileName)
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
    const d = new Date(dateStr)
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`
  }

  if (isLoading) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    )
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
        <button
          onClick={() => setShowExportModal(true)}
          className="flex items-center gap-2 px-3 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <FileSpreadsheet className="w-4 h-4" />
          导出账单
        </button>
      </header>

      {/* Stats */}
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

      {/* Daily Bills */}
      <div className="px-4 pb-4">
        <div className="bg-card rounded-2xl border border-border p-4 space-y-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">每日账单</h2>
              <p className="text-sm text-muted-foreground">按意大利结算日自动汇总已完成订单</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground whitespace-nowrap">共 {dailyBills.length} 天</span>
              <button
                onClick={handleSettleDailyBills}
                disabled={isSettlingDailyBills}
                className="px-3 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSettlingDailyBills ? "结算中..." : "结算未入账"}
              </button>
            </div>
          </div>

          {isLoadingDailyBills ? (
            <div className="text-sm text-muted-foreground">正在加载每日账单...</div>
          ) : dailyBills.length === 0 ? (
            <div className="text-sm text-muted-foreground">暂无已完成订单</div>
          ) : (
            <div className="space-y-3">
              {dailyBills.map((bill) => {
                const addedAt = bill.added_at
                const isAdded = Boolean(addedAt)

                return (
                  <div key={bill.date} className="rounded-xl border border-border p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-foreground">{formatDate(bill.date)}</span>
                        {isAdded && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600">
                            已加入账单
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {bill.order_count} 单 · 总金额 ¥{bill.total_amount} · 打手收入 ¥{bill.total_player_income} · 平台收入 ¥{bill.platform_income}
                      </div>
                      {isAdded && addedAt && (
                        <div className="text-xs text-muted-foreground">加入时间: {new Date(addedAt).toLocaleString("zh-CN")}</div>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => {
                          setExportDate(bill.date)
                          setShowExportModal(true)
                        }}
                        className="px-3 py-2 rounded-lg bg-muted text-foreground text-sm font-medium hover:bg-muted/80 transition-colors"
                      >
                        导出
                      </button>
                      <button
                        onClick={() => markDailyBillAdded(bill.date)}
                        disabled={isAdded}
                        className="px-3 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isAdded ? "已加入" : "加入账单"}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/*/!* Order Type Management *!/*/}
      {/*<div className="px-4 pb-4">*/}
      {/*  <div className="bg-card rounded-2xl border border-border p-4 space-y-4 shadow-sm">*/}
      {/*    <div className="flex items-center justify-between gap-3">*/}
      {/*      <div>*/}
      {/*        <h2 className="text-base font-semibold">订单类型管理</h2>*/}
      {/*        <p className="text-sm text-muted-foreground">新增后会同步到派单页，停用后将不再展示。</p>*/}
      {/*      </div>*/}
      {/*      <span className="text-xs text-muted-foreground whitespace-nowrap">共 {orderTypes.length} 项</span>*/}
      {/*    </div>*/}

      {/*    <div className="flex flex-col gap-2 sm:flex-row">*/}
      {/*      <Input*/}
      {/*        placeholder="输入新订单类型名称"*/}
      {/*        value={newTypeName}*/}
      {/*        onChange={(e) => setNewTypeName(e.target.value)}*/}
      {/*        onKeyDown={(e) => {*/}
      {/*          if (e.key === "Enter") {*/}
      {/*            handleCreateOrderType()*/}
      {/*          }*/}
      {/*        }}*/}
      {/*        className="flex-1"*/}
      {/*      />*/}
      {/*      <button*/}
      {/*        onClick={handleCreateOrderType}*/}
      {/*        disabled={!newTypeName.trim()}*/}
      {/*        className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"*/}
      {/*      >*/}
      {/*        添加类型*/}
      {/*      </button>*/}
      {/*    </div>*/}

      {/*    {isLoadingTypes ? (*/}
      {/*      <div className="text-sm text-muted-foreground">正在加载订单类型...</div>*/}
      {/*    ) : (*/}
      {/*      <div className="space-y-2">*/}
      {/*        {orderTypes.map((orderType) => {*/}
      {/*          const isEditing = editingTypeId === orderType.id*/}
      {/*          const isBusy = typeActionLoadingId === orderType.id*/}

      {/*          return (*/}
      {/*            <div key={orderType.id} className="rounded-xl border border-border p-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">*/}
      {/*              <div className="flex-1 space-y-2">*/}
      {/*                {isEditing ? (*/}
      {/*                  <Input*/}
      {/*                    value={editingTypeName}*/}
      {/*                    onChange={(e) => setEditingTypeName(e.target.value)}*/}
      {/*                    className="h-11"*/}
      {/*                  />*/}
      {/*                ) : (*/}
      {/*                  <div className="flex flex-wrap items-center gap-2">*/}
      {/*                    <span className="font-medium text-foreground">{orderType.name}</span>*/}
      {/*                    <span className={`text-xs px-2 py-0.5 rounded-full ${orderType.is_system ? "bg-blue-500/10 text-blue-600" : "bg-amber-500/10 text-amber-600"}`}>*/}
      {/*                      {orderType.is_system ? "内置" : "自定义"}*/}
      {/*                    </span>*/}
      {/*                    <span className={`text-xs px-2 py-0.5 rounded-full ${orderType.enabled ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground"}`}>*/}
      {/*                      {orderType.enabled ? "启用" : "已停用"}*/}
      {/*                    </span>*/}
      {/*                  </div>*/}
      {/*                )}*/}
      {/*                <p className="text-xs text-muted-foreground">代码：{orderType.code}</p>*/}
      {/*              </div>*/}

      {/*              <div className="flex flex-wrap gap-2 sm:justify-end">*/}
      {/*                {isEditing ? (*/}
      {/*                  <>*/}
      {/*                    <button*/}
      {/*                      onClick={() => handleSaveEditType(orderType)}*/}
      {/*                      disabled={isBusy}*/}
      {/*                      className="px-3 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"*/}
      {/*                    >*/}
      {/*                      保存*/}
      {/*                    </button>*/}
      {/*                    <button*/}
      {/*                      onClick={handleCancelEditType}*/}
      {/*                      className="px-3 py-2 rounded-lg bg-muted text-foreground text-sm font-medium hover:bg-muted/80 transition-colors"*/}
      {/*                    >*/}
      {/*                      取消*/}
      {/*                    </button>*/}
      {/*                  </>*/}
      {/*                ) : (*/}
      {/*                  <>*/}
      {/*                    <button*/}
      {/*                      onClick={() => handleStartEditType(orderType)}*/}
      {/*                      disabled={orderType.is_system || isBusy}*/}
      {/*                      className="px-3 py-2 rounded-lg bg-muted text-foreground text-sm font-medium hover:bg-muted/80 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"*/}
      {/*                    >*/}
      {/*                      编辑*/}
      {/*                    </button>*/}
      {/*                    <button*/}
      {/*                      onClick={() => handleToggleOrderTypeEnabled(orderType)}*/}
      {/*                      disabled={orderType.is_system || isBusy}*/}
      {/*                      className="px-3 py-2 rounded-lg bg-foreground/5 text-foreground text-sm font-medium hover:bg-foreground/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"*/}
      {/*                    >*/}
      {/*                      {orderType.enabled ? "停用" : "启用"}*/}
      {/*                    </button>*/}
      {/*                  </>*/}
      {/*                )}*/}
      {/*              </div>*/}
      {/*            </div>*/}
      {/*          )*/}
      {/*        })}*/}
      {/*      </div>*/}
      {/*    )}*/}
      {/*  </div>*/}
      {/*</div>*/}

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
                <span className="text-sm text-muted-foreground">{order.date}</span>
              </div>

              {/* Card Body */}
              <div className="p-4">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <p className="font-mono text-sm text-muted-foreground">{order.order_no}</p>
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
              </div>

              {/* Card Actions */}
              {order.status === "pending" && (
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
              {order.status !== "completed" && (
                <div className="px-4 py-3 border-t border-border">
                  <button
                    onClick={() => handleEditOrder(order)}
                    className="w-full py-2 text-sm font-medium rounded-lg bg-foreground/5 text-foreground hover:bg-foreground/10 transition-colors"
                  >
                    编辑订单
                  </button>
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
    </div>
  )
}
