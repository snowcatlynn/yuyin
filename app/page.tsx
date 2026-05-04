"use client"

import { useState } from "react"
import { FileText, CheckCircle, Settings, ClipboardList, WalletCards } from "lucide-react"
import DispatchAuthPanel from "@/components/dispatch-auth-panel"
import AdminAuthPanel from "@/components/admin-auth-panel"
import { DispatchPanel } from "@/components/dispatch-panel"
import { CompletePanel } from "@/components/complete-panel"
import { AdminPanel } from "@/components/admin-panel"
import { InternalOrderPanel } from "@/components/internal-order-panel"
import { DailyOrdersPanel } from "@/components/daily-orders-panel"
import { PlayerSettlementPanel } from "@/components/player-settlement-panel"

type Panel = "home" | "dispatch-auth" | "dispatch" | "internal" | "complete" | "admin" | "admin-auth" | "daily-orders" | "player-settlement"

export default function Home() {
  const [currentPanel, setCurrentPanel] = useState<Panel>("home")
  const [dispatchUserName, setDispatchUserName] = useState("")

  const openDispatchPanel = async () => {
    const response = await fetch("/api/auth/dispatch-session", { cache: "no-store" })
    if (response.ok) {
      const data = (await response.json()) as { name: string }
      setDispatchUserName(data.name)
      setCurrentPanel("dispatch")
      return
    }

    setCurrentPanel("dispatch-auth")
  }

  const openAdminPanel = async () => {
    const response = await fetch("/api/auth/admin-session", { cache: "no-store" })
    if (response.ok) {
      setCurrentPanel("admin")
      return
    }

    setCurrentPanel("admin-auth")
  }

  if (currentPanel === "dispatch") {
    return (
      <DispatchPanel
        onBack={() => setCurrentPanel("home")}
        dispatcherName={dispatchUserName}
        onLogout={() => {
          setDispatchUserName("")
          setCurrentPanel("home")
        }}
      />
    )
  }

  if (currentPanel === "dispatch-auth") {
    return (
      <DispatchAuthPanel
        onBack={() => setCurrentPanel("home")}
        onSuccess={(name: string) => {
          setDispatchUserName(name)
          setCurrentPanel("dispatch")
        }}
      />
    )
  }

  if (currentPanel === "complete") {
    return <CompletePanel onBack={() => setCurrentPanel("home")} />
  }

  if (currentPanel === "admin") {
    return <AdminPanel onBack={() => setCurrentPanel("home")} />
  }

  if (currentPanel === "admin-auth") {
    return (
      <AdminAuthPanel
        onBack={() => setCurrentPanel("home")}
        onSuccess={() => setCurrentPanel("admin")}
      />
    )
  }

  if (currentPanel === "internal") {
    return <InternalOrderPanel onBack={() => setCurrentPanel("home")} />
  }

  if (currentPanel === "daily-orders") {
    return <DailyOrdersPanel onBack={() => setCurrentPanel("home")} />
  }

  if (currentPanel === "player-settlement") {
    return <PlayerSettlementPanel onBack={() => setCurrentPanel("home")} />
  }

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center p-6 bg-muted/30">
      <div className="w-full max-w-sm space-y-8">
        {/* Logo/Title */}
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold text-foreground">订单管理</h1>
          <p className="text-sm text-muted-foreground">选择操作</p>
        </div>

        {/* Action Buttons */}
        <div className="space-y-4">
          {/* 派单 - 客服用 */}
          <button
            onClick={openDispatchPanel}
            className="w-full flex items-center gap-4 p-5 bg-card rounded-xl border border-border shadow-sm hover:shadow-md hover:border-primary/30 transition-all active:scale-[0.98]"
          >
            <div className="w-14 h-14 rounded-xl bg-blue-500/10 flex items-center justify-center">
              <FileText className="w-7 h-7 text-blue-500" />
            </div>
            <div className="text-left">
              <h2 className="text-lg font-semibold text-foreground">派单</h2>
              <p className="text-sm text-muted-foreground">客服创建新订单</p>
            </div>
          </button>

          {/*/!* 内部下单 - 打手内部 *!/*/}
          {/*<button*/}
          {/*  onClick={() => setCurrentPanel("internal")}*/}
          {/*  className="w-full flex items-center gap-4 p-5 bg-card rounded-xl border border-border shadow-sm hover:shadow-md hover:border-primary/30 transition-all active:scale-[0.98]"*/}
          {/*>*/}
          {/*  <div className="w-14 h-14 rounded-xl bg-purple-500/10 flex items-center justify-center">*/}
          {/*    <UserPlus className="w-7 h-7 text-purple-500" />*/}
          {/*  </div>*/}
          {/*  <div className="text-left">*/}
          {/*    <h2 className="text-lg font-semibold text-foreground">内部下单</h2>*/}
          {/*    <p className="text-sm text-muted-foreground">打手内部下单</p>*/}
          {/*  </div>*/}
          {/*</button>*/}

          {/* 结单 - 打手用 */}
          <button
            onClick={() => setCurrentPanel("complete")}
            className="w-full flex items-center gap-4 p-5 bg-card rounded-xl border border-border shadow-sm hover:shadow-md hover:border-primary/30 transition-all active:scale-[0.98]"
          >
            <div className="w-14 h-14 rounded-xl bg-green-500/10 flex items-center justify-center">
              <CheckCircle className="w-7 h-7 text-green-500" />
            </div>
            <div className="text-left">
              <h2 className="text-lg font-semibold text-foreground">结单</h2>
              <p className="text-sm text-muted-foreground">打手确认完成订单</p>
            </div>
          </button>

          {/* 当日单子查询 */}
          <button
            onClick={() => setCurrentPanel("daily-orders")}
            className="w-full flex items-center gap-4 p-5 bg-card rounded-xl border border-border shadow-sm hover:shadow-md hover:border-primary/30 transition-all active:scale-[0.98]"
          >
            <div className="w-14 h-14 rounded-xl bg-sky-500/10 flex items-center justify-center">
              <ClipboardList className="w-7 h-7 text-sky-500" />
            </div>
            <div className="text-left">
              <h2 className="text-lg font-semibold text-foreground">当日单子</h2>
              <p className="text-sm text-muted-foreground">查看今天已结单订单</p>
            </div>
          </button>

          {/* 结算周期查询 */}
          <button
            onClick={() => setCurrentPanel("player-settlement")}
            className="w-full flex items-center gap-4 p-5 bg-card rounded-xl border border-border shadow-sm hover:shadow-md hover:border-primary/30 transition-all active:scale-[0.98]"
          >
            <div className="w-14 h-14 rounded-xl bg-emerald-500/10 flex items-center justify-center">
              <WalletCards className="w-7 h-7 text-emerald-500" />
            </div>
            <div className="text-left">
              <h2 className="text-lg font-semibold text-foreground">结算查询</h2>
              <p className="text-sm text-muted-foreground">打手查看当前结算明细</p>
            </div>
          </button>

          {/* 管理 - 管理员 */}
          <button
            onClick={openAdminPanel}
            className="w-full flex items-center gap-4 p-5 bg-card rounded-xl border border-border shadow-sm hover:shadow-md hover:border-primary/30 transition-all active:scale-[0.98]"
          >
            <div className="w-14 h-14 rounded-xl bg-amber-500/10 flex items-center justify-center">
              <Settings className="w-7 h-7 text-amber-500" />
            </div>
            <div className="text-left">
              <h2 className="text-lg font-semibold text-foreground">管理</h2>
              <p className="text-sm text-muted-foreground">管理员查看所有数据</p>
            </div>
          </button>
        </div>
      </div>
    </main>
  )
}
