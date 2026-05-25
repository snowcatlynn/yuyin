"use client"

import { useState, useEffect, useCallback } from "react"
import { ArrowLeft, CheckCircle, AlertCircle, Package, User, DollarSign, Calendar, Gamepad2, Users, FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { getOrderByCode, completeOrder, type Order } from "@/lib/store"
import { formatDateTimeInAppTimeZone } from "@/lib/datetime"

interface CompletePanelProps {
  onBack: () => void
}

export function CompletePanel({ onBack }: CompletePanelProps) {
  const [completionCode, setCompletionCode] = useState("")
  const [searchedOrder, setSearchedOrder] = useState<Order | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [isSearching, setIsSearching] = useState(false)
  const [isCompleting, setIsCompleting] = useState(false)

  const searchOrder = useCallback(async (value: string) => {
    const code = value.replace(/\D/g, '').slice(0, 4)
    if (code.length !== 4) {
      setSearchedOrder(null)
      setNotFound(false)
      return
    }

    if (code === "0000") {
      setSearchedOrder(null)
      setNotFound(true)
      return
    }

    setIsSearching(true)
    try {
      const order = await getOrderByCode(code)
      if (order) {
        setSearchedOrder(order)
        setNotFound(false)
      } else {
        setSearchedOrder(null)
        setNotFound(true)
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "查询失败")
      setSearchedOrder(null)
      setNotFound(false)
    } finally {
      setIsSearching(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      searchOrder(completionCode)
    }, 500)
    return () => clearTimeout(timer)
  }, [completionCode, searchOrder])

  const handleComplete = async () => {
    if (searchedOrder) {
      if (completionCode.length !== 4) {
        alert("请输入4位结单码")
        return
      }
      if (completionCode === "0000") {
        alert("禁止使用初始结单码")
        return
      }
      setIsCompleting(true)
      try {
        const result = await completeOrder(searchedOrder.order_no, searchedOrder.players[0] || "未知", completionCode)
        if (result) {
          setCompleted(true)
        } else {
          alert("结单失败，请检查结单码是否正确")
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
                setCompletionCode("")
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
        <h1 className="text-lg font-semibold">结单码</h1>
      </header>

      {/* 主内容区 - 居中 */}
      <div className="flex-1 flex flex-col items-center p-6">
        <div className="w-full max-w-md space-y-8 mt-12">
          {/* 输入区域 */}
          <div className="text-center space-y-6">
            <div className="space-y-2">
              <h2 className="text-2xl font-bold text-foreground">输入结单码</h2>
              <p className="text-muted-foreground">输入老板/派单员提供的4位结单码</p>
            </div>
            
            <div className="relative">
              <Input
                type="tel"
                inputMode="numeric"
                pattern="[0-9]*"
                placeholder="4位纯数字"
                value={completionCode}
                onChange={e => setCompletionCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                className="h-16 text-center text-3xl font-mono tracking-widest bg-card border-2 border-border focus:border-primary rounded-2xl shadow-sm"
                autoFocus
                disabled={isSearching}
              />
              {isSearching && (
                <div className="absolute right-4 top-1/2 -translate-y-1/2">
                  <div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
                </div>
              )}
            </div>
          </div>

          {/* 未找到提示 */}
          {notFound && completionCode.length === 4 && (
            <div className="bg-destructive/5 border border-destructive/20 rounded-2xl p-6 text-center animate-in fade-in slide-in-from-bottom-4 duration-300">
              <div className="w-14 h-14 mx-auto rounded-full bg-destructive/10 flex items-center justify-center mb-4">
                <AlertCircle className="w-7 h-7 text-destructive" />
              </div>
              <p className="font-medium text-foreground">未找到待结订单</p>
              <p className="text-sm text-muted-foreground mt-1">请检查结单码是否正确或订单已结</p>
            </div>
          )}

          {/* 订单卡片 */}
          {searchedOrder && (
            <div className="bg-card border border-border rounded-2xl shadow-lg overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-300">
              {/* 状态条 */}
              <div className="bg-blue-500/10 border-b border-blue-500/20 px-5 py-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 dark:text-blue-400">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500" />
                  </span>
                  待结单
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
                  <p className="text-3xl font-bold text-foreground">¥{searchedOrder.amount}</p>
                  {searchedOrder.guarantee && (
                    <p className="text-sm text-emerald-600 font-medium mt-1">保底：¥{searchedOrder.guarantee}</p>
                  )}
                </div>

                {/* 详细信息列表 */}
                <div className="space-y-3 text-left">
                  <div className="grid grid-cols-2 gap-3">
                    <InfoItem icon={<Gamepad2 className="w-4 h-4" />} label="类型" value={searchedOrder.type} />
                    <InfoItem icon={<Calendar className="w-4 h-4" />} label="日期" value={searchedOrder.date} />
                  </div>

                  <InfoItem icon={<User className="w-4 h-4" />} label="老板" value={searchedOrder.boss} />

                  {searchedOrder.created_by && (
                    <InfoItem icon={<User className="w-4 h-4" />} label="下单客服" value={searchedOrder.created_by} />
                  )}

                  <InfoItem 
                    icon={<Users className="w-4 h-4" />} 
                    label="陪玩与分账" 
                    value={
                      <div className="space-y-1.5 mt-1">
                        {searchedOrder.players.map((player: string, idx: number) => (
                          <div key={idx} className="flex justify-between items-center bg-background/50 dark:bg-muted/30 px-3 py-1.5 rounded-lg border border-border/30 text-xs">
                            <span className="font-semibold text-foreground">{player}</span>
                            <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">¥{searchedOrder.split_amount[idx] ?? "-"}</span>
                          </div>
                        ))}
                      </div>
                    } 
                  />

                  {searchedOrder.notes && (
                    <InfoItem 
                      icon={<FileText className="w-4 h-4" />} 
                      label="订单备注" 
                      value={searchedOrder.notes} 
                      className="bg-amber-500/5 dark:bg-amber-950/10 border border-amber-500/20 text-amber-900 dark:text-amber-200"
                    />
                  )}
                </div>

                {/* 操作按钮 */}
                <div className="pt-4 mt-2 border-t border-border">
                  <Button 
                    onClick={handleComplete} 
                    className="w-full h-14 text-base font-semibold rounded-xl bg-green-500 hover:bg-green-600 text-white shadow-lg shadow-green-500/25"
                    disabled={isCompleting || completionCode.length !== 4}
                  >
                    <CheckCircle className="w-5 h-5 mr-2" />
                    {isCompleting ? "处理中..." : "确认结单"}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* 空状态提示 */}
          {completionCode.length !== 4 && !searchedOrder && (
            <div className="text-center py-8">
              <div className="w-16 h-16 mx-auto rounded-full bg-muted flex items-center justify-center mb-4">
                <Package className="w-8 h-8 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground">输入4位验证码查找订单</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function InfoItem({ icon, label, value, className = "" }: { icon: React.ReactNode, label: string, value: React.ReactNode, className?: string }) {
  return (
    <div className={`flex items-start gap-3 p-3 rounded-xl min-w-0 ${className || "bg-muted/50"}`}>
      <div className="mt-0.5 text-muted-foreground flex-shrink-0">{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <div className="font-medium text-foreground break-all whitespace-pre-wrap">{value}</div>
      </div>
    </div>
  )
}
