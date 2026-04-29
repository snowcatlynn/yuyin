"use client"

import { useState } from "react"
import { ArrowLeft, Lock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

interface DispatchAuthPanelProps {
  onBack: () => void
  onSuccess: (name: string) => void
}

export function DispatchAuthPanel({ onBack, onSuccess }: DispatchAuthPanelProps) {
  const [password, setPassword] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async () => {
    const value = password.trim()
    if (!value) {
      setError("请输入密码")
      return
    }

    setIsSubmitting(true)
    setError("")

    try {
      const response = await fetch("/api/auth/dispatch-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: value }),
      })

      const data = (await response.json().catch(() => null)) as { name?: string; error?: string } | null

      if (!response.ok) {
        setError(data?.error || "验证失败")
        return
      }

      onSuccess(data?.name || "")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center p-6 bg-muted/30">
      <div className="w-full max-w-sm space-y-6 bg-card rounded-2xl border border-border p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-2 -ml-2 hover:bg-muted rounded-xl transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-lg font-semibold">派单验证</h1>
            <p className="text-sm text-muted-foreground">请输入客服密码</p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSubmit()
              }}
              placeholder="输入密码"
              className="pl-9 h-12"
              autoFocus
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <Button onClick={handleSubmit} disabled={isSubmitting} className="w-full h-12">
            {isSubmitting ? "验证中..." : "进入派单"}
          </Button>
        </div>
      </div>
    </div>
  )
}

export default DispatchAuthPanel
