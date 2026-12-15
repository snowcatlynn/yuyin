"use client"

import { Suspense, useEffect, useState } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { Lock, User, ShieldAlert, CheckCircle2, Shield, Settings, Check, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

interface Permissions {
  canReadPlayers: boolean
  canWritePlayers: boolean
  canWritePlayerMargin: boolean
  canWritePlayerRating: boolean
  canWritePlayerStatus: boolean
  canReadOrders: boolean
  canWriteOrders: boolean
  canReadBills: boolean
  canWriteBills: boolean
  canReadSettlements: boolean
  canWriteSettlements: boolean
  canReadTypes: boolean
  canWriteTypes: boolean
}

interface TokenPayload {
  username: string
  displayName: string
  permissions: Permissions
  expires: number
}

function AdminSetupContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const token = searchParams.get("token") ?? ""

  const [isValidating, setIsValidating] = useState(true)
  const [validationError, setValidationError] = useState("")
  const [payload, setPayload] = useState<TokenPayload | null>(null)
  
  const [passcode, setPasscode] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState("")
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    if (!token) {
      setValidationError("缺少验证 Token。请使用 Python 脚本生成包含 token 的 URL。")
      setIsValidating(false)
      return
    }

    const verifyToken = async () => {
      try {
        const res = await fetch(`/api/auth/admin-setup/verify?token=${encodeURIComponent(token)}`)
        const data = await res.json()
        if (!res.ok) {
          setValidationError(data.error || "Token 验证失败。")
        } else {
          setPayload(data.payload)
        }
      } catch (err) {
        setValidationError("无法连接到服务器进行 Token 验证。")
      } finally {
        setIsValidating(false)
      }
    }

    verifyToken()
  }, [token])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!passcode.trim()) {
      setSubmitError("请输入密码")
      return
    }

    setIsSubmitting(true)
    setSubmitError("")

    try {
      const res = await fetch("/api/auth/admin-setup/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          passcode: passcode.trim(),
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        setSubmitError(data.error || "创建账号失败")
        return
      }

      setSuccess(true)
      setTimeout(() => {
        router.push("/")
      }, 2000)
    } catch (err) {
      setSubmitError("请求提交失败，请重试")
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isValidating) {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        <p className="text-sm text-muted-foreground">正在解析安全凭证...</p>
      </div>
    )
  }

  if (validationError) {
    return (
      <div className="space-y-4 text-center py-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <div className="space-y-2">
          <h1 className="text-lg font-bold text-foreground">邀请链接无效</h1>
          <p className="text-sm text-muted-foreground max-w-xs mx-auto">
            {validationError}
          </p>
        </div>
        <div className="pt-4 border-t border-border mt-4 text-left">
          <p className="text-xs text-muted-foreground mb-2">
            请在项目后台重新生成邀请链接：
          </p>
          <p className="text-xs font-mono bg-muted p-2 rounded border border-border break-all select-all">
            python3 scripts/generate_setup_url.py
          </p>
        </div>
      </div>
    )
  }

  if (success) {
    return (
      <div className="space-y-4 text-center py-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-500">
          <CheckCircle2 className="h-6 w-6 animate-bounce" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold text-foreground">账号创建成功！</h1>
          <p className="text-sm text-muted-foreground">
            正在为您自动登录并跳转至系统首页...
          </p>
        </div>
      </div>
    )
  }

  if (!payload) return null

  const permissionLabels: { key: keyof Permissions; label: string; group: string }[] = [
    { key: "canReadPlayers", label: "读取选手", group: "选手管理" },
    { key: "canWritePlayers", label: "编辑选手", group: "选手管理" },
    { key: "canWritePlayerMargin", label: "修改押金", group: "选手管理" },
    { key: "canWritePlayerRating", label: "修改评分", group: "选手管理" },
    { key: "canWritePlayerStatus", label: "修改状态", group: "选手管理" },
    
    { key: "canReadOrders", label: "读取订单", group: "订单管理" },
    { key: "canWriteOrders", label: "编辑订单", group: "订单管理" },
    
    { key: "canReadBills", label: "读取账单", group: "账单结算" },
    { key: "canWriteBills", label: "结算账单", group: "账单结算" },
    { key: "canReadSettlements", label: "读取结算", group: "账单结算" },
    { key: "canWriteSettlements", label: "管理结算", group: "账单结算" },
    
    { key: "canReadTypes", label: "读取类型", group: "配置参数" },
    { key: "canWriteTypes", label: "管理类型", group: "配置参数" },
  ]

  const groupedPermissions = permissionLabels.reduce((acc, item) => {
    if (!acc[item.group]) acc[item.group] = []
    acc[item.group].push({
      label: item.label,
      enabled: payload.permissions[item.key],
    })
    return acc;
  }, {} as Record<string, { label: string; enabled: boolean }[]>)

  return (
    <div className="space-y-6">
      <div className="space-y-2 text-center border-b border-border pb-4">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary mb-2">
          <Shield className="h-5 w-5" />
        </div>
        <h1 className="text-xl font-bold text-foreground">接受管理员邀请</h1>
        <p className="text-xs text-muted-foreground">
          您已被邀请创建系统管理账号
        </p>
      </div>

      {/* Pre-configured Metadata */}
      <div className="space-y-3 bg-muted/40 p-4 rounded-xl border border-border/80">
        <div className="flex justify-between items-center text-sm">
          <span className="text-muted-foreground flex items-center gap-1.5">
            <User className="w-4 h-4" /> 用户名
          </span>
          <span className="font-semibold text-foreground font-mono bg-card px-2 py-0.5 rounded border border-border text-xs">
            {payload.username}
          </span>
        </div>
        <div className="flex justify-between items-center text-sm">
          <span className="text-muted-foreground flex items-center gap-1.5">
            <Settings className="w-4 h-4" /> 显示名称
          </span>
          <span className="font-medium text-foreground">
            {payload.displayName}
          </span>
        </div>
      </div>

      {/* Permissions Badges */}
      <div className="space-y-3">
        <h2 className="text-xs font-semibold text-muted-foreground tracking-wider uppercase">
          预设账号权限 (只读)
        </h2>
        <div className="grid grid-cols-1 gap-3 max-h-48 overflow-y-auto pr-1 border border-border/60 rounded-xl p-3 bg-muted/10">
          {Object.entries(groupedPermissions).map(([groupName, items]) => (
            <div key={groupName} className="space-y-1.5">
              <div className="text-[10px] font-semibold text-muted-foreground">{groupName}</div>
              <div className="flex flex-wrap gap-1">
                {items.map((item, idx) => (
                  <span
                    key={idx}
                    className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full border transition-all ${
                      item.enabled
                        ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20 font-medium"
                        : "bg-muted/40 text-muted-foreground/60 border-border/40 line-through"
                    }`}
                  >
                    {item.enabled ? (
                      <Check className="w-2.5 h-2.5" />
                    ) : (
                      <X className="w-2.5 h-2.5" />
                    )}
                    {item.label}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Credentials Setup Form */}
      <form onSubmit={handleSubmit} className="space-y-4 pt-2 border-t border-border">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
            <Lock className="w-3.5 h-3.5" /> 设置登录密码/通行码
          </label>
          <Input
            type="password"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder="请设置您的个人登录密码"
            className="h-10 text-sm"
            required
            autoFocus
          />
        </div>

        {submitError && (
          <p className="text-xs text-destructive text-center font-medium">
            {submitError}
          </p>
        )}

        <Button type="submit" disabled={isSubmitting} className="w-full h-10 mt-1">
          {isSubmitting ? "正在创建账号..." : "确认并登录系统"}
        </Button>
      </form>
    </div>
  )
}

export default function AdminSetupPage() {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center p-6 bg-muted/30">
      <div className="w-full max-w-md bg-card rounded-2xl border border-border p-6 shadow-md">
        <Suspense fallback={
          <div className="flex flex-col items-center justify-center py-12 space-y-4">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            <p className="text-sm text-muted-foreground">加载中...</p>
          </div>
        }>
          <AdminSetupContent />
        </Suspense>
      </div>
    </div>
  )
}
