"use client"

import { useState, useEffect, useCallback } from "react"
import { ArrowLeft, CheckCircle, AlertCircle, Package, User, DollarSign, Calendar, Gamepad2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { getOrderByNo, completeOrder, type Order } from "@/lib/store"
import { formatDateTimeInAppTimeZone } from "@/lib/datetime"

interface CompletePanelProps {
  onBack: () => void
}

export function CompletePanel({ onBack }: CompletePanelProps) {
  const [orderNo, setOrderNo] = useState("")
  const [searchedOrder, setSearchedOrder] = useState<Order | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [isSearching, setIsSearching] = useState(false)
  const [isCompleting, setIsCompleting] = useState(false)

  // 自动搜索，输入后延迟 500ms
  const searchOrder = useCallback(async (value: string) => {
    const trimmed = value.trim()
    if (!trimmed) {
      setSearchedOrder(null)
      setNotFound(false)
      return
    }

    setIsSearching(true)
    try {
      const order = await getOrderByNo(trimmed)
      if (order) {
        setSearchedOrder(order)
        setNotFound(false)
      } else {
        setSearchedOrder(null)
        setNotFound(true)
      }
    } finally {
      setIsSearching(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      searchOrder(orderNo)
    }, 500)
    return () => clearTimeout(timer)
  }, [orderNo, searchOrder])

  const handleComplete = async () => {
    if (searchedOrder) {
      setIsCompleting(true)
      try {
        const result = await completeOrder(searchedOrder.order_no, searchedOrder.players[0] || "未知")
        if (result) {
          setCompleted(true)
        }
      } finally {
        setIsCompleting(false)
      }
    }
  }

  const getCompletedAtLabel = (value?: string) => {
    if (!value) return "未知时间"
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return "未知时间"
    return formatDateTimeInAppTimeZone(date)
  }

  // 成功状态
  if (completed) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center p-6 bg-gradient-to-b from-green-50 to-background dark:from-green-950/20">
        <div className="w-full max-w-sm space-y-8 text-center">
          <div className="relative">
            <div className="w-24 h-24 mx-auto rounded-full bg-green-500 flex items-center justify-center shadow-lg shadow-green-500/30">
              <CheckCircle className="w-12 h-12 text-white" />
            </div>
            <div className="absolute inset-0 w-24 h-24 mx-auto rounded-full bg-green-500/20 animate-ping" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-foreground">结单成功</h2>
            <p className="text-muted-foreground font-mono">{searchedOrder?.order_no}</p>
          </div>
          <div className="space-y-3 pt-4">
            <Button 
              onClick={() => {
                setOrderNo("")
                setSearchedOrder(null)
                setCompleted(false)
              }} 
              className="w-full h-12"
            >
              继续结单
            </Button>
            <Button variant="ghost" onClick={onBack} className="w-full">
              返回首页
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh flex flex-col bg-gradient-to-b from-muted/50 to-background">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-xl border-b border-border px-4 py-3 flex items-center gap-3">
        <button 
          onClick={onBack} 
          className="p-2 -ml-2 hover:bg-muted rounded-xl transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-lg font-semibold">结单</h1>
      </header>

      {/* 主内容区 - 居中 */}
      <div className="flex-1 flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md space-y-8">
          {/* 输入区域 */}
          <div className="text-center space-y-6">
            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-foreground">输入单号</h2>
              <p className="text-muted-foreground">输入订单号后自动查询</p>
            </div>
            
            <div className="relative">
              <Input
                placeholder="请输入订单号..."
                value={orderNo}
                onChange={e => setOrderNo(e.target.value)}
                className="h-14 text-center text-lg font-mono tracking-wider bg-card border-2 border-border focus:border-primary rounded-2xl shadow-sm"
                autoFocus
              />
              {isSearching && (
                <div className="absolute right-4 top-1/2 -translate-y-1/2">
                  <div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                </div>
              )}
            </div>
          </div>

          {/* 未找到提示 */}
          {notFound && orderNo.trim() && (
            <div className="bg-destructive/5 border border-destructive/20 rounded-2xl p-6 text-center animate-in fade-in slide-in-from-bottom-4 duration-300">
              <div className="w-14 h-14 mx-auto rounded-full bg-destructive/10 flex items-center justify-center mb-4">
                <AlertCircle className="w-7 h-7 text-destructive" />
              </div>
              <p className="font-medium text-foreground">未找到订单</p>
              <p className="text-sm text-muted-foreground mt-1">请检查单号是否正确</p>
            </div>
          )}

          {/* 订单卡片 */}
          {searchedOrder && (
            <div className="bg-card border border-border rounded-2xl shadow-lg overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-300">
              {/* 状态条 */}
              <div className={`px-5 py-3 flex items-center justify-between ${
                searchedOrder.status === "completed" 
                  ? "bg-green-500/10 border-b border-green-500/20" 
                  : "bg-blue-500/10 border-b border-blue-500/20"
              }`}>
                <span className={`inline-flex items-center gap-2 text-sm font-semibold ${
                  searchedOrder.status === "completed" 
                    ? "text-green-600 dark:text-green-400" 
                    : "text-blue-600 dark:text-blue-400"
                }`}>
                  {searchedOrder.status === "completed" ? (
                    <>
                      <CheckCircle className="w-4 h-4" />
                      已完成
                    </>
                  ) : (
                    <>
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500" />
                      </span>
                      待结单
                    </>
                  )}
                </span>
                <span className="font-mono text-sm text-muted-foreground">
                  {searchedOrder.order_no}
                </span>
              </div>

              {/* 订单详情 */}
              <div className="p-5 space-y-4">
                {/* 金额 - 突出显示 */}
                <div className="text-center py-3">
                  <p className="text-sm text-muted-foreground mb-1">订单金额</p>
                  <p className="text-2xl font-bold text-foreground">{searchedOrder.amount}</p>
                  <p className="text-sm text-muted-foreground mt-1">保底：{searchedOrder.guarantee ?? "—"}</p>
                </div>

                {/* 详细信息网格 */}
                <div className="grid grid-cols-2 gap-3">
                  <InfoItem 
                    icon={<Gamepad2 className="w-4 h-4" />}
                    label="类型"
                    value={searchedOrder.type}
                  />
                  <InfoItem 
                    icon={<Calendar className="w-4 h-4" />}
                    label="日期"
                    value={searchedOrder.date}
                  />
                  <InfoItem 
                    icon={<User className="w-4 h-4" />}
                    label="老板"
                    value={searchedOrder.boss}
                  />
                  <InfoItem 
                    icon={<User className="w-4 h-4" />}
                    label="陪玩"
                    value={searchedOrder.players.join("、")}
                  />
                </div>

                {/* 分账信息 */}
                <div className="pt-4 border-t border-border">
                  <div className="flex items-center gap-2 mb-3">
                    <DollarSign className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-medium text-muted-foreground">分账明细</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {searchedOrder.players.map((player: string, i: number) => (
                      <span key={i} className="inline-flex items-center gap-1">
                        <span className="font-medium">{player}</span>
                        <span className="text-muted-foreground">¥{searchedOrder.split_amount[i]}</span>
                      </span>
                    ))}
                  </div>
                </div>

                {/* 操作按钮 */}
                {searchedOrder.status !== "completed" ? (
                  <Button 
                    onClick={handleComplete} 
                    className="w-full h-14 text-base font-semibold rounded-xl mt-4 bg-green-500 hover:bg-green-600 text-white shadow-lg shadow-green-500/25"
                    disabled={isCompleting}
                  >
                    <CheckCircle className="w-5 h-5 mr-2" />
                    {isCompleting ? "处理中..." : "标记结单"}
                  </Button>
                ) : (
                  <div className="text-center text-sm text-muted-foreground pt-2">
                    已于 {getCompletedAtLabel(searchedOrder.completed_at)} 完成
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 空状态提示 */}
          {!orderNo.trim() && !searchedOrder && (
            <div className="text-center py-8">
              <div className="w-16 h-16 mx-auto rounded-full bg-muted flex items-center justify-center mb-4">
                <Package className="w-8 h-8 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground">输入单号开始查询</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// 信息项组件
function InfoItem({ 
  icon, 
  label, 
  value 
}: { 
  icon: React.ReactNode
  label: string
  value: string 
}) {
  return (
    <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-xl">
      <div className="mt-0.5 text-muted-foreground">{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="font-medium text-foreground truncate">{value}</p>
      </div>
    </div>
  )
}
