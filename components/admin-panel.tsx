"use client"

import { useState } from "react"
import { ArrowLeft, Search, Filter, CheckCircle, Clock, XCircle } from "lucide-react"
import { Input } from "@/components/ui/input"
import { getOrders, updateOrderStatus, type Order } from "@/lib/store"

interface AdminPanelProps {
  onBack: () => void
}

type FilterType = "all" | "pending" | "completed" | "cancelled"

export function AdminPanel({ onBack }: AdminPanelProps) {
  const [orders, setOrders] = useState(getOrders())
  const [filter, setFilter] = useState<FilterType>("all")
  const [search, setSearch] = useState("")

  const refreshOrders = () => {
    setOrders(getOrders())
  }

  const handleStatusChange = (orderNo: string, status: Order["status"]) => {
    updateOrderStatus(orderNo, status)
    refreshOrders()
  }

  const filteredOrders = orders.filter(order => {
    // 状态筛选
    if (filter !== "all" && order.status !== filter) return false
    
    // 搜索筛选
    if (search) {
      const searchLower = search.toLowerCase()
      return (
        order.orderNo.includes(search) ||
        order.boss.toLowerCase().includes(searchLower) ||
        order.players.some(p => p.toLowerCase().includes(searchLower))
      )
    }
    
    return true
  })

  // 统计数据
  const stats = {
    total: orders.length,
    pending: orders.filter(o => o.status === "pending").length,
    completed: orders.filter(o => o.status === "completed").length,
    todayAmount: orders
      .filter(o => o.date === new Date().toISOString().slice(0, 10))
      .reduce((sum, o) => {
        const match = o.amount.match(/^(\d+)/)
        return sum + (match ? parseInt(match[1]) : 0)
      }, 0),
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

  return (
    <div className="min-h-dvh flex flex-col bg-muted/30">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-card border-b border-border px-4 py-3 flex items-center gap-3">
        <button onClick={onBack} className="p-1 -ml-1 hover:bg-muted rounded-lg transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-lg font-semibold">管理</h1>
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
          filteredOrders.map(order => (
            <div key={order.id} className="bg-card rounded-xl border border-border overflow-hidden">
              {/* Card Header */}
              <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {getStatusIcon(order.status)}
                  <span className="text-sm font-medium">{getStatusText(order.status)}</span>
                </div>
                <span className="text-sm text-muted-foreground">{order.date}</span>
              </div>

              {/* Card Body */}
              <div className="p-4">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <p className="font-mono text-sm text-muted-foreground">{order.orderNo}</p>
                    <p className="font-medium mt-0.5">{order.boss}</p>
                  </div>
                  <p className="text-lg font-bold">{order.amount}</p>
                </div>

                <div className="flex items-center gap-2 text-sm">
                  <span className="text-muted-foreground">陪玩:</span>
                  <div className="flex flex-wrap gap-1">
                    {order.players.map((player, i) => (
                      <span key={i} className="px-2 py-0.5 bg-muted rounded text-foreground">
                        {player}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 text-sm mt-2">
                  <span className="text-muted-foreground">分账:</span>
                  {order.players.map((player, i) => (
                    <span key={i} className="text-foreground">
                      {player} ¥{order.splitAmount[i]}
                    </span>
                  ))}
                </div>
              </div>

              {/* Card Actions */}
              {order.status === "pending" && (
                <div className="px-4 py-3 border-t border-border flex gap-2">
                  <button
                    onClick={() => handleStatusChange(order.orderNo, "completed")}
                    className="flex-1 py-2 text-sm font-medium rounded-lg bg-green-500/10 text-green-600 hover:bg-green-500/20 transition-colors"
                  >
                    标记完成
                  </button>
                  <button
                    onClick={() => handleStatusChange(order.orderNo, "cancelled")}
                    className="flex-1 py-2 text-sm font-medium rounded-lg bg-red-500/10 text-red-600 hover:bg-red-500/20 transition-colors"
                  >
                    取消订单
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  )
}
