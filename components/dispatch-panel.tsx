"use client"

import { useState, useRef, useEffect } from "react"
import { ArrowLeft, Plus, X, Check, CheckCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatDateInAppTimeZone, formatDateKeyInAppTimeZone, formatDateTimeInAppTimeZone } from "@/lib/datetime"
import {
  addOrder,
  generateOrderNo,
  DEFAULT_ORDER_TYPES,
  ORDER_TYPE_PACKAGES_BY_CODE,
  getOrderTypes,
  searchBosses,
  searchPlayers,
  getPlayerSettlementSummary,
  type PlayerSettlementSummary,
  type Package
} from "@/lib/store"
import { calculateSplitAmounts } from "@/lib/commission"
import type { OrderType } from "@/lib/order-types"

interface DispatchPanelProps {
  onBack: () => void
  dispatcherName?: string
  onLogout?: () => void
}

export function DispatchPanel({ onBack, dispatcherName, onLogout }: DispatchPanelProps) {
  const [orderTypes, setOrderTypes] = useState<OrderType[]>(DEFAULT_ORDER_TYPES)
  const [typeCode, setTypeCode] = useState("")
  const [selectedPackage, setSelectedPackage] = useState<Package | null>(null)
  const [quantity, setQuantity] = useState<number>(1)
  const [customPrice, setCustomPrice] = useState("")
  const [customGuarantee, setCustomGuarantee] = useState("")
  const [boss, setBoss] = useState("")
  const [bossSuggestions, setBossSuggestions] = useState<string[]>([])
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [players, setPlayers] = useState<string[]>([""])
  const [playerSuggestions, setPlayerSuggestions] = useState<string[]>([])
  const [activePlayerIndex, setActivePlayerIndex] = useState<number | null>(null)
  const [notes, setNotes] = useState("")
  const [submitted, setSubmitted] = useState(false)
  const [submittedOrderNo, setSubmittedOrderNo] = useState("")
  const [submittedCode, setSubmittedCode] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLoadingTypes, setIsLoadingTypes] = useState(true)
  const [showPlayerSettlement, setShowPlayerSettlement] = useState(false)
  const [playerQuery, setPlayerQuery] = useState("")
  const [playerLookupSuggestions, setPlayerLookupSuggestions] = useState<string[]>([])
  const [playerSettlement, setPlayerSettlement] = useState<PlayerSettlementSummary | null>(null)
  const [isLoadingPlayerSettlement, setIsLoadingPlayerSettlement] = useState(false)
  const [showCopyToast, setShowCopyToast] = useState(false)
  const [submitError, setSubmitError] = useState("")

  const playerInputRefs = useRef<(HTMLInputElement | null)[]>([])
  const playerSearchTimers = useRef<Record<number, ReturnType<typeof setTimeout> | undefined>>({})
  const playerLookupTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const selectedType = orderTypes.find((item) => item.code === typeCode)

  // 获取当前选中类型的套餐
  const currentPackages = selectedType ? ORDER_TYPE_PACKAGES_BY_CODE[selectedType.code] || [] : []
  const isCustomType = Boolean(selectedType && currentPackages.length === 0)

  // 计算当前金额
  const currentAmount = isCustomType
    ? customPrice
    : selectedPackage
      ? typeCode === "companion"
        ? (selectedPackage.price * quantity).toString()
        : selectedPackage.price.toString()
      : ""

  const currentGuarantee = isCustomType
    ? customGuarantee
    : selectedPackage?.guarantee?.toString() || ""

  // 计算分账预览
  const getSplitPreview = () => {
    const amount = parseInt(currentAmount)
    if (!amount || players.filter(p => p.trim()).length === 0) return null

    const validPlayers = players.filter(p => p.trim())
    const perPerson = Math.floor(amount / validPlayers.length)

    return {
      total: amount,
      perPerson,
      playerCount: validPlayers.length,
    }
  }

  const splitPreview = getSplitPreview()

  useEffect(() => {
    let active = true

    const loadOrderTypes = async () => {
      const types = await getOrderTypes()
      if (!active) return

      setOrderTypes(types)
      setIsLoadingTypes(false)
    }

    loadOrderTypes()

    return () => {
      active = false
    }
  }, [])

  // 类型变更时重置套餐
  useEffect(() => {
    setSelectedPackage(null)
    setQuantity(1)
    setCustomPrice("")
    setCustomGuarantee("")
  }, [typeCode])

  useEffect(() => {
    const timers = playerSearchTimers.current
    return () => {
      Object.values(timers).forEach((timer) => timer && clearTimeout(timer))
    }
  }, [])

  useEffect(() => {
    if (!boss.trim()) {
      setBossSuggestions([])
      return
    }

    const timer = setTimeout(async () => {
      const suggestions = await searchBosses(boss)
      setBossSuggestions(suggestions)
    }, 300)

    return () => clearTimeout(timer)
  }, [boss])

  // 陪玩搜索（异步）
  const handlePlayerInput = async (index: number, value: string) => {
    const newPlayers = [...players]
    newPlayers[index] = value
    setPlayers(newPlayers)

    const existingTimer = playerSearchTimers.current[index]
    if (existingTimer) clearTimeout(existingTimer)

    if (value.trim()) {
      playerSearchTimers.current[index] = setTimeout(async () => {
        const suggestions = await searchPlayers(value)
        setPlayerSuggestions(suggestions)
        setActivePlayerIndex(index)
      }, 300)
    } else {
      setPlayerSuggestions([])
      setActivePlayerIndex(null)
    }
  }

  const handleBossInput = async (value: string) => {
    setBoss(value)

    if (value.trim()) {
      const suggestions = await searchBosses(value)
      setBossSuggestions(suggestions)
    } else {
      setBossSuggestions([])
    }
  }

  const handlePlayerLookupInput = (value: string) => {
    setPlayerQuery(value)
    setPlayerSettlement(null)

    if (playerLookupTimer.current) {
      clearTimeout(playerLookupTimer.current)
    }

    if (!value.trim()) {
      setPlayerLookupSuggestions([])
      return
    }

    playerLookupTimer.current = setTimeout(async () => {
      const suggestions = await searchPlayers(value)
      setPlayerLookupSuggestions(suggestions)
    }, 300)
  }

  const selectPlayerLookup = async (name: string) => {
    setPlayerQuery(name)
    setPlayerLookupSuggestions([])
    setIsLoadingPlayerSettlement(true)
    const summary = await getPlayerSettlementSummary(name)
    setIsLoadingPlayerSettlement(false)
    setPlayerSettlement(summary)
  }

  const selectBossSuggestion = (suggestion: string) => {
    setBoss(suggestion)
    setBossSuggestions([])
  }

  const handleLogout = async () => {
    setIsLoggingOut(true)
    try {
      await fetch("/api/auth/dispatch-session", { method: "DELETE" })
      onLogout?.()
      onBack()
    } finally {
      setIsLoggingOut(false)
    }
  }

  const selectPlayerSuggestion = (index: number, suggestion: string) => {
    const newPlayers = [...players]
    newPlayers[index] = suggestion
    setPlayers(newPlayers)
    setPlayerSuggestions([])
    setActivePlayerIndex(null)
  }

  const addPlayer = () => {
    setPlayers([...players, ""])
  }

  const removePlayer = (index: number) => {
    if (players.length > 1) {
      setPlayers(players.filter((_, i) => i !== index))
    }
  }

  const handleSubmit = async () => {
    const validPlayers = players.filter(p => p.trim())
    const amount = parseInt(currentAmount)

    if (!selectedType || !boss || validPlayers.length === 0 || !amount) {
      return
    }

    setIsSubmitting(true)
    setSubmitError("")

    try {
      const splitAmounts = calculateSplitAmounts(amount, validPlayers.length)
      const orderNo = await generateOrderNo()

      const result = await addOrder({
        order_no: orderNo,
        date: formatDateKeyInAppTimeZone(new Date()),
        type: selectedType.name,
        boss,
        players: validPlayers,
        amount,
        guarantee: currentGuarantee ? parseInt(currentGuarantee) : undefined,
        split_amount: splitAmounts,
        notes,
      })

      setSubmittedOrderNo(orderNo)
      setSubmittedCode(result.completion_code)
      setSubmitted(true)
    } catch (err) {
      console.error(err)
      setSubmitError(err instanceof Error ? err.message : "派单失败，请稍后重试")
    } finally {
      setIsSubmitting(false)
    }
  }

  const resetForm = () => {
    setTypeCode("")
    setSelectedPackage(null)
    setQuantity(1)
    setCustomPrice("")
    setCustomGuarantee("")
    setBoss("")
    setPlayers([""])
    setNotes("")
    setSubmitted(false)
    setSubmittedOrderNo("")
    setSubmitError("")
  }

  if (submitted) {
    const copyText = `结单码${submittedCode} 请您只在确认结单的情况将此码提供给打手 视为结单`
    const handleCopy = () => {
      navigator.clipboard.writeText(copyText)
      setShowCopyToast(true)
      setTimeout(() => setShowCopyToast(false), 1500)
    }

    return (
      <div className="min-h-dvh flex flex-col items-center justify-center p-6 bg-gradient-to-b from-background to-muted/30">
        <div className="w-full max-w-sm space-y-6 text-center">
          <div className="w-20 h-20 mx-auto rounded-full bg-emerald-500/10 flex items-center justify-center animate-in zoom-in duration-300">
            <Check className="w-10 h-10 text-emerald-500" />
          </div>
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <h2 className="text-2xl font-bold text-foreground">派单成功</h2>
            <p className="text-muted-foreground mt-2">单号: {submittedOrderNo}</p>
            {dispatcherName && <p className="text-sm text-muted-foreground mt-1">by: {dispatcherName}</p>}
          </div>
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 delay-75 p-4 bg-card rounded-xl border border-border">
            <p className="text-lg font-mono font-bold text-primary tracking-widest">{submittedCode}</p>
            <p className="text-xs text-muted-foreground mt-2">接单码仅提供给老板，打手需输入此码才能结单</p>
            <Button onClick={handleCopy} variant="secondary" className="w-full mt-3 h-10">
              复制接单码文案
            </Button>
          </div>
          <div className="space-y-3 animate-in fade-in slide-in-from-bottom-4 duration-500 delay-150">
            <Button onClick={resetForm} className="w-full h-12 text-base">
              继续派单
            </Button>
            <Button variant="outline" onClick={onBack} className="w-full h-12 text-base">
              返回首页
            </Button>
          </div>
        </div>
        {showCopyToast && (
          <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
            <div className="bg-black/75 backdrop-blur-md text-white rounded-[24px] w-36 h-36 flex flex-col items-center justify-center shadow-2xl animate-in zoom-in-95 fade-in duration-200">
              <CheckCircle className="w-12 h-12 mb-3 text-white" />
              <span className="font-medium text-lg tracking-widest">已复制</span>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="min-h-dvh flex flex-col bg-gradient-to-b from-background to-muted/30">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-lg border-b border-border px-4 py-3 flex items-center gap-3">
        <button onClick={onBack} className="p-2 -ml-2 hover:bg-muted rounded-xl transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex flex-1 items-center justify-between gap-3">
          <div className="flex flex-col">
            <h1 className="text-lg font-semibold">派单</h1>
            {dispatcherName && <p className="text-xs text-muted-foreground">当前客服：{dispatcherName}</p>}
          </div>
          {dispatcherName && (
            <button
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="px-3 py-2 rounded-lg text-sm bg-muted hover:bg-muted/80 disabled:opacity-50"
            >
              {isLoggingOut ? "退出中..." : "退出登录"}
            </button>
          )}
          <button
            onClick={() => setShowPlayerSettlement(true)}
            className="px-3 py-2 rounded-lg text-sm bg-primary text-primary-foreground hover:bg-primary/90"
          >
            结算查询
          </button>
        </div>
      </header>

      {/* Form */}
      <div className="flex-1 overflow-auto p-4 pb-28">
        <div className="max-w-lg mx-auto space-y-5">

          {/* 订单类型 */}
          <div className="bg-card rounded-2xl border border-border p-5 space-y-4 shadow-sm">
            <h3 className="font-semibold text-foreground">订单类型</h3>
            {isLoadingTypes && (
              <p className="text-sm text-muted-foreground">正在加载订单类型...</p>
            )}
            <div className="grid grid-cols-2 gap-2">
              {orderTypes.filter((t) => t.enabled).map(t => (
                <button
                  key={t.id}
                  onClick={() => setTypeCode(t.code)}
                  className={`px-4 py-3 rounded-xl text-sm font-medium transition-all ${typeCode === t.code
                    ? "bg-primary text-primary-foreground shadow-md scale-[1.02]"
                    : "bg-muted/50 hover:bg-muted text-foreground border border-transparent hover:border-border"
                    }`}
                >
                  <div className="flex flex-col items-center gap-1">
                    <span>{t.name}</span>
                    {ORDER_TYPE_PACKAGES_BY_CODE[t.code]?.length ? (
                      <span className={`text-[11px] ${typeCode === t.code ? "text-primary-foreground/75" : "text-muted-foreground"}`}>
                        套餐
                      </span>
                    ) : (
                      <span className={`text-[11px] ${typeCode === t.code ? "text-primary-foreground/75" : "text-muted-foreground"}`}>
                        自定义
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* 套餐选择 */}
          {selectedType && !isCustomType && currentPackages.length > 0 && (
            <div className="bg-card rounded-2xl border border-border p-5 space-y-4 shadow-sm animate-in fade-in slide-in-from-top-2 duration-300">
              <h3 className="font-semibold text-foreground">选择套餐</h3>
              <div className="grid grid-cols-3 gap-2">
                {currentPackages.map((pkg, index) => (
                  <button
                    key={index}
                    onClick={() => setSelectedPackage(pkg)}
                    className={`p-4 rounded-xl text-center transition-all ${selectedPackage === pkg
                      ? "bg-primary text-primary-foreground shadow-md"
                      : "bg-muted/50 hover:bg-muted border border-transparent hover:border-border"
                      }`}
                  >
                    <div className="text-sm font-medium">{pkg.name}</div>
                    <div className="text-lg font-bold mt-1">{pkg.price}</div>
                    {pkg.guarantee && (
                      <div className={`text-xs mt-1 ${selectedPackage === pkg ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                        保底 {pkg.guarantee}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 陪玩单数量/小时数选择 */}
          {selectedType && typeCode === "companion" && selectedPackage && (
            <div className="bg-card rounded-2xl border border-border p-5 space-y-4 shadow-sm animate-in fade-in slide-in-from-top-2 duration-300">
              <h3 className="font-semibold text-foreground">陪玩时间 (小时数)</h3>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setQuantity(prev => Math.max(1, prev - 1))}
                  className="w-10 h-10 flex items-center justify-center rounded-lg border border-border bg-background hover:bg-muted text-lg font-bold"
                >
                  -
                </button>
                <Input
                  type="number"
                  min="1"
                  value={quantity}
                  onChange={e => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-20 h-10 text-center text-lg font-medium"
                />
                <button
                  type="button"
                  onClick={() => setQuantity(prev => prev + 1)}
                  className="w-10 h-10 flex items-center justify-center rounded-lg border border-border bg-background hover:bg-muted text-lg font-bold"
                >
                  +
                </button>
                <span className="text-sm text-muted-foreground ml-2">
                  当前小计: <span className="text-primary font-bold">¥{selectedPackage.price * quantity}</span> (单价 ¥{selectedPackage.price}/小时)
                </span>
              </div>
            </div>
          )}

          {/* 自定义金额 */}
          {selectedType && isCustomType && (
            <div className="bg-card rounded-2xl border border-border p-5 space-y-4 shadow-sm animate-in fade-in slide-in-from-top-2 duration-300">
              <h3 className="font-semibold text-foreground">{selectedType.name} 金额</h3>
              <p className="text-sm text-muted-foreground">当前类型未配置套餐，请手动输入金额。</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="customPrice" className="text-muted-foreground">价格</Label>
                  <Input
                    id="customPrice"
                    type="number"
                    placeholder="输入价格"
                    value={customPrice}
                    onChange={e => setCustomPrice(e.target.value)}
                    className="h-12 text-lg font-medium"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="customGuarantee" className="text-muted-foreground">保底 (可选)</Label>
                  <Input
                    id="customGuarantee"
                    type="number"
                    placeholder="输入保底"
                    value={customGuarantee}
                    onChange={e => setCustomGuarantee(e.target.value)}
                    className="h-12 text-lg font-medium"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 老板信息 */}
          <div className="bg-card rounded-2xl border border-border p-5 space-y-4 shadow-sm">
            <h3 className="font-semibold text-foreground">老板</h3>
            <div className="relative">
              <Input
                placeholder="输入老板名称"
                value={boss}
                onChange={e => handleBossInput(e.target.value)}
                onFocus={async () => {
                  if (boss.trim() && bossSuggestions.length === 0) {
                    const suggestions = await searchBosses(boss)
                    setBossSuggestions(suggestions)
                  }
                }}
                onBlur={() => {
                  setTimeout(() => {
                    setBossSuggestions([])
                  }, 200)
                }}
                className="h-12 text-base"
              />

              {bossSuggestions.length > 0 && boss.trim() && (
                <div className="absolute z-20 top-full left-0 right-0 mt-1 bg-card border border-border rounded-xl shadow-lg overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                  {bossSuggestions.map((suggestion, index) => (
                    <button
                      key={index}
                      onClick={() => selectBossSuggestion(suggestion)}
                      className="w-full px-4 py-3 text-left hover:bg-muted transition-colors text-foreground"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 陪玩信息 */}
          <div className="bg-card rounded-2xl border border-border p-5 space-y-4 shadow-sm">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-foreground">陪玩</h3>
              <button
                onClick={addPlayer}
                className="flex items-center gap-1.5 text-sm text-primary font-medium hover:underline"
              >
                <Plus className="w-4 h-4" />
                添加
              </button>
            </div>

            <div className="space-y-3">
              {players.map((player, index) => (
                <div key={index} className="relative">
                  <div className="flex items-center gap-2">
                    <Input
                      ref={el => { playerInputRefs.current[index] = el }}
                      placeholder={`陪玩/打手 ${index + 1}`}
                      value={player}
                      onChange={e => handlePlayerInput(index, e.target.value)}
                      onFocus={async () => {
                        if (player.trim()) {
                          const suggestions = await searchPlayers(player)
                          setPlayerSuggestions(suggestions)
                          setActivePlayerIndex(index)
                        }
                      }}
                      onBlur={() => {
                        // 延迟关闭以允许点击选项
                        setTimeout(() => {
                          setPlayerSuggestions([])
                          setActivePlayerIndex(null)
                        }, 200)
                      }}
                      className="h-12 text-base"
                    />
                    {players.length > 1 && (
                      <button
                        onClick={() => removePlayer(index)}
                        className="p-3 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-xl transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* 陪玩建议下拉 */}
                  {activePlayerIndex === index && playerSuggestions.length > 0 && (
                    <div className="absolute z-20 top-full left-0 right-12 mt-1 bg-card border border-border rounded-xl shadow-lg overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                      {playerSuggestions.map((suggestion, sIndex) => (
                        <button
                          key={sIndex}
                          onClick={() => selectPlayerSuggestion(index, suggestion)}
                          className="w-full px-4 py-3 text-left hover:bg-muted transition-colors text-foreground"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* 备注 */}
          <div className="bg-card rounded-2xl border border-border p-5 space-y-4 shadow-sm">
            <h3 className="font-semibold text-foreground">备注</h3>
            <Input
              placeholder="可选备注..."
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className="h-12 text-base"
            />
          </div>

          {/* 分账预览 */}
          {splitPreview && (
            <div className="bg-gradient-to-r from-primary/10 to-primary/5 rounded-2xl border border-primary/20 p-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">分账预览</p>
                  <p className="text-2xl font-bold text-foreground mt-1">
                    {splitPreview.playerCount > 1
                      ? `${splitPreview.perPerson} x ${splitPreview.playerCount}人`
                      : `${splitPreview.total}`
                    }
                  </p>
                </div>
                {currentGuarantee && (
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground">保底</p>
                    <p className="text-xl font-bold text-foreground mt-1">{currentGuarantee}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="fixed bottom-0 left-0 right-0 bg-background/80 backdrop-blur-lg border-t border-border p-4">
        <div className="max-w-lg mx-auto space-y-3">
          {submitError && (
            <p className="text-sm font-semibold text-rose-600 bg-rose-500/10 border border-rose-500/20 px-4 py-2.5 rounded-xl text-center">
              {submitError}
            </p>
          )}
          <Button
            onClick={handleSubmit}
            className="w-full h-14 text-base font-semibold rounded-xl shadow-lg"
            disabled={!selectedType || !boss || players.filter(p => p.trim()).length === 0 || !currentAmount || isSubmitting}
          >
            {isSubmitting ? "提交中..." : "确认派单"}
          </Button>
        </div>
      </div>

      {showPlayerSettlement && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setShowPlayerSettlement(false)}
          />
          <div className="relative bg-card rounded-2xl border border-border w-full max-w-md max-h-[85dvh] overflow-hidden shadow-xl flex flex-col">
            <div className="px-6 py-4 border-b border-border">
              <h2 className="text-lg font-semibold">结算周期查询</h2>
              <p className="text-sm text-muted-foreground mt-1">仅展示当前结算周期内已完成订单</p>
            </div>
            <div className="p-6 space-y-4 overflow-auto">
              <div className="space-y-2">
                <Label className="text-muted-foreground">打手</Label>
                <div className="relative">
                  <Input
                    placeholder="输入打手名称"
                    value={playerQuery}
                    onChange={(e) => handlePlayerLookupInput(e.target.value)}
                    onFocus={async () => {
                      if (playerQuery.trim()) {
                        const suggestions = await searchPlayers(playerQuery)
                        setPlayerLookupSuggestions(suggestions)
                      }
                    }}
                    onBlur={() => {
                      setTimeout(() => setPlayerLookupSuggestions([]), 200)
                    }}
                    className="h-12 text-base"
                  />
                  {playerLookupSuggestions.length > 0 && (
                    <div className="absolute z-20 top-full left-0 right-0 mt-1 bg-card border border-border rounded-xl shadow-lg overflow-hidden">
                      {playerLookupSuggestions.map((suggestion) => (
                        <button
                          key={suggestion}
                          onClick={() => selectPlayerLookup(suggestion)}
                          className="w-full px-4 py-3 text-left hover:bg-muted transition-colors text-foreground"
                        >
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {isLoadingPlayerSettlement && (
                <div className="text-sm text-muted-foreground">正在加载结算明细...</div>
              )}

              {!isLoadingPlayerSettlement && playerSettlement && (
                <div className="space-y-4">
                  <div className="bg-muted/50 rounded-xl p-4 space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">总额</span>
                      <span className="font-medium">¥{playerSettlement.total_amount}</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">实际收入 (92%)</span>
                      <span className="font-medium text-emerald-600">¥{playerSettlement.actual_income}</span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {playerSettlement.cycle_start
                        ? `周期开始: ${formatDateTimeInAppTimeZone(playerSettlement.cycle_start)}`
                        : "周期开始: 初始"}
                    </div>
                  </div>

                  {playerSettlement.orders.length === 0 ? (
                    <div className="text-sm text-muted-foreground">当前周期暂无已完成订单</div>
                  ) : (
                    <div className="space-y-3">
                      {playerSettlement.orders.map((order) => (
                        <div key={order.order_no} className="rounded-xl border border-border p-4">
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="text-sm font-medium">{order.order_no}</div>
                              <div className="text-xs text-muted-foreground">{order.type} · {order.boss}</div>
                            </div>
                            <div className="text-right">
                              <div className="text-sm font-semibold">¥{order.split_amount}</div>
                              <div className="text-xs text-muted-foreground">完成: {order.completed_at ? formatDateInAppTimeZone(order.completed_at) : "-"}</div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="px-6 py-4 border-t border-border">
              <Button
                variant="outline"
                className="w-full h-12"
                onClick={() => setShowPlayerSettlement(false)}
              >
                关闭
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
