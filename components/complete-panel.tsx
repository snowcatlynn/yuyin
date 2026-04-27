"use client"

import { useState } from "react"
import { ArrowLeft, Search, CheckCircle, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { getOrderByNo, completeOrder, type Order } from "@/lib/store"

interface CompletePanelProps {
  onBack: () => void
}

export function CompletePanel({ onBack }: CompletePanelProps) {
  const [orderNo, setOrderNo] = useState("")
  const [searchedOrder, setSearchedOrder] = useState<Order | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [completed, setCompleted] = useState(false)

  const handleSearch = () => {
    const order = getOrderByNo(orderNo.trim())
    if (order) {
      setSearchedOrder(order)
      setNotFound(false)
    } else {
      setSearchedOrder(null)
      setNotFound(true)
    }
  }

  const handleComplete = () => {
    if (searchedOrder) {
      completeOrder(searchedOrder.orderNo, searchedOrder.players[0] || "未知")
      setCompleted(true)
    }
  }

  if (completed) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center p-6 bg-muted/30">
        <div className="w-full max-w-sm space-y-6 text-center">
          <div className="w-20 h-20 mx-auto rounded-full bg-green-500/10 flex items-center justify-center">
            <CheckCircle className="w-10 h-10 text-green-500" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-foreground">结单成功</h2>
            <p className="text-muted-foreground mt-1">单号: {searchedOrder?.orderNo}</p>
          </div>
          <div className="space-y-3">
            <Button onClick={() => {
              setOrderNo("")
              setSearchedOrder(null)
              setCompleted(false)
            }} className="w-full">
              继续结单
            </Button>
            <Button variant="outline" onClick={onBack} className="w-full">
              返回首页
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh flex flex-col bg-muted/30">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-card border-b border-border px-4 py-3 flex items-center gap-3">
        <button onClick={onBack} className="p-1 -ml-1 hover:bg-muted rounded-lg transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-lg font-semibold">结单</h1>
      </header>

      {/* Content */}
      <div className="flex-1 p-4">
        <div className="max-w-lg mx-auto space-y-6">
          {/* 输入单号 */}
          <div className="bg-card rounded-xl border border-border p-4 space-y-4">
            <h3 className="font-medium text-foreground">输入单号</h3>
            <div className="flex gap-2">
              <Input
                placeholder="输入订单号..."
                value={orderNo}
                onChange={e => setOrderNo(e.target.value)}
                onKeyDown={e => e.key === "Enter" && handleSearch()}
                className="flex-1"
              />
              <Button onClick={handleSearch} size="icon">
                <Search className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* 未找到 */}
          {notFound && (
            <div className="bg-card rounded-xl border border-destructive/30 p-6 text-center">
              <AlertCircle className="w-12 h-12 mx-auto text-destructive/70" />
              <p className="mt-3 text-foreground font-medium">未找到订单</p>
              <p className="text-sm text-muted-foreground mt-1">请检查单号是否正确</p>
            </div>
          )}

          {/* 找到订单 */}
          {searchedOrder && (
            <div className="bg-card rounded-xl border border-border overflow-hidden">
              {/* 订单状态头 */}
              <div className={`px-4 py-3 ${
                searchedOrder.status === "completed" 
                  ? "bg-green-500/10" 
                  : "bg-blue-500/10"
              }`}>
                <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${
                  searchedOrder.status === "completed" 
                    ? "text-green-600" 
                    : "text-blue-600"
                }`}>
                  {searchedOrder.status === "completed" ? (
                    <>
                      <CheckCircle className="w-4 h-4" />
                      已完成
                    </>
                  ) : (
                    <>
                      <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                      待结单
                    </>
                  )}
                </span>
              </div>

              {/* 订单信息 */}
              <div className="p-4 space-y-4">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-sm text-muted-foreground">单号</p>
                    <p className="font-mono font-medium">{searchedOrder.orderNo}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground">金额</p>
                    <p className="text-lg font-bold text-foreground">{searchedOrder.amount}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">日期</p>
                    <p className="font-medium">{searchedOrder.date}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">类型</p>
                    <p className="font-medium">{searchedOrder.type}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">老板</p>
                    <p className="font-medium">{searchedOrder.boss}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">陪玩</p>
                    <p className="font-medium">{searchedOrder.players.join(", ")}</p>
                  </div>
                </div>

                {/* 分账信息 */}
                <div className="pt-3 border-t border-border">
                  <p className="text-sm text-muted-foreground mb-2">分账</p>
                  <div className="flex flex-wrap gap-2">
                    {searchedOrder.players.map((player, i) => (
                      <span key={i} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-muted rounded-lg text-sm">
                        <span className="font-medium">{player}</span>
                        <span className="text-muted-foreground">¥{searchedOrder.splitAmount[i]}</span>
                      </span>
                    ))}
                  </div>
                </div>

                {/* 操作按钮 */}
                {searchedOrder.status !== "completed" && (
                  <Button onClick={handleComplete} className="w-full h-12 mt-4">
                    <CheckCircle className="w-5 h-5 mr-2" />
                    确认结单
                  </Button>
                )}

                {searchedOrder.status === "completed" && (
                  <div className="text-center text-sm text-muted-foreground mt-4">
                    已于 {new Date(searchedOrder.completedAt!).toLocaleString("zh-CN")} 完成
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
