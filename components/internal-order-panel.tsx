"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowLeft, Check, Plus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatDateKeyInAppTimeZone } from "@/lib/datetime"
import {
  DEFAULT_ORDER_TYPES,
  ORDER_TYPE_PACKAGES_BY_CODE,
  addInternalOrder,
  generateOrderNo,
  getOrderTypes,
  searchPlayers,
  type Package,
} from "@/lib/store"
import { calculateSplitAmounts } from "@/lib/commission"
import type { OrderType } from "@/lib/order-types"

interface InternalOrderPanelProps {
  onBack: () => void
}

export function InternalOrderPanel({ onBack }: InternalOrderPanelProps) {
  const [orderTypes, setOrderTypes] = useState<OrderType[]>(DEFAULT_ORDER_TYPES)
  const [typeCode, setTypeCode] = useState("")
  const [selectedPackage, setSelectedPackage] = useState<Package | null>(null)
  const [quantity, setQuantity] = useState<number>(1)
  const [customPrice, setCustomPrice] = useState("")
  const [customGuarantee, setCustomGuarantee] = useState("")
  const [boss, setBoss] = useState("")
  const [orderer, setOrderer] = useState("")
  const [ordererSuggestions, setOrdererSuggestions] = useState<string[]>([])
  const [players, setPlayers] = useState<string[]>([""])
  const [playerSuggestions, setPlayerSuggestions] = useState<string[]>([])
  const [activePlayerIndex, setActivePlayerIndex] = useState<number | null>(null)
  const [notes, setNotes] = useState("")
  const [confirmed, setConfirmed] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [submittedOrderNo, setSubmittedOrderNo] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLoadingTypes, setIsLoadingTypes] = useState(true)
  const [submitError, setSubmitError] = useState("")

  const playerInputRefs = useRef<(HTMLInputElement | null)[]>([])
  const playerSearchTimers = useRef<Record<number, ReturnType<typeof setTimeout> | undefined>>({})

  const selectedType = orderTypes.find((item) => item.code === typeCode)
  const currentPackages = selectedType ? ORDER_TYPE_PACKAGES_BY_CODE[selectedType.code] || [] : []
  const isCustomType = Boolean(selectedType && currentPackages.length === 0)

  const currentAmount = isCustomType
    ? customPrice
    : selectedPackage
      ? typeCode === "companion"
        ? (selectedPackage.price * quantity).toString()
        : selectedPackage.price.toString()
      : ""
  const currentGuarantee = isCustomType ? customGuarantee : selectedPackage?.guarantee?.toString() || ""

  const getSplitPreview = () => {
    const amount = parseInt(currentAmount)
    if (!amount || players.filter((p) => p.trim()).length === 0) return null

    const validPlayers = players.filter((p) => p.trim())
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
    if (!orderer.trim()) {
      setOrdererSuggestions([])
      return
    }

    const timer = setTimeout(async () => {
      const suggestions = await searchPlayers(orderer)
      setOrdererSuggestions(suggestions)
    }, 300)

    return () => clearTimeout(timer)
  }, [orderer])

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

  const selectPlayerSuggestion = (index: number, suggestion: string) => {
    const newPlayers = [...players]
    newPlayers[index] = suggestion
    setPlayers(newPlayers)
    setPlayerSuggestions([])
    setActivePlayerIndex(null)
  }

  const selectOrdererSuggestion = (suggestion: string) => {
    setOrderer(suggestion)
    setOrdererSuggestions([])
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
    const validPlayers = players.filter((p) => p.trim())
    const amount = parseInt(currentAmount)

    if (!selectedType || !boss || !orderer || validPlayers.length === 0 || !amount || !confirmed) {
      return
    }

    setIsSubmitting(true)
    setSubmitError("")

    try {
      const splitAmounts = calculateSplitAmounts(amount, validPlayers.length)
      const orderNo = await generateOrderNo()

      await addInternalOrder({
        order_no: orderNo,
        date: formatDateKeyInAppTimeZone(new Date()),
        type: selectedType.name,
        boss,
        created_by: orderer,
        players: validPlayers,
        amount,
        guarantee: currentGuarantee ? parseInt(currentGuarantee) : undefined,
        split_amount: splitAmounts,
        notes,
        confirm_ack: true,
      })

      setSubmittedOrderNo(orderNo)
      setSubmitted(true)
    } catch (err) {
      console.error(err)
      setSubmitError(err instanceof Error ? err.message : "下单失败，请稍后重试")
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
    setOrderer("")
    setPlayers([""])
    setNotes("")
    setConfirmed(false)
    setSubmitted(false)
    setSubmittedOrderNo("")
    setSubmitError("")
  }

  if (submitted) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center p-6 bg-gradient-to-b from-background to-muted/30">
        <div className="w-full max-w-sm space-y-6 text-center">
          <div className="w-20 h-20 mx-auto rounded-full bg-emerald-500/10 flex items-center justify-center animate-in zoom-in duration-300">
            <Check className="w-10 h-10 text-emerald-500" />
          </div>
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <h2 className="text-2xl font-bold text-foreground">内部下单成功</h2>
            <p className="text-muted-foreground mt-2">单号: {submittedOrderNo}</p>
          </div>
          <div className="space-y-3 animate-in fade-in slide-in-from-bottom-4 duration-500 delay-150">
            <Button onClick={resetForm} className="w-full h-12 text-base">
              继续下单
            </Button>
            <Button variant="outline" onClick={onBack} className="w-full h-12 text-base">
              返回首页
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh flex flex-col bg-gradient-to-b from-background to-muted/30">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-lg border-b border-border px-4 py-3 flex items-center gap-3">
        <button onClick={onBack} className="p-2 -ml-2 hover:bg-muted rounded-xl transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex flex-col">
          <h1 className="text-lg font-semibold">内部下单</h1>
          <p className="text-xs text-muted-foreground">打手内部下单</p>
        </div>
      </header>

      <div className="flex-1 overflow-auto p-4 pb-28">
        <div className="max-w-lg mx-auto space-y-5">
          <div className="bg-card rounded-2xl border border-border p-5 space-y-4 shadow-sm">
            <h3 className="font-semibold text-foreground">订单类型</h3>
            {isLoadingTypes && <p className="text-sm text-muted-foreground">正在加载订单类型...</p>}
            <div className="grid grid-cols-2 gap-2">
              {orderTypes.filter((t) => t.enabled).map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTypeCode(t.code)}
                  className={`px-4 py-3 rounded-xl text-sm font-medium transition-all ${
                    typeCode === t.code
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

          {selectedType && !isCustomType && currentPackages.length > 0 && (
            <div className="bg-card rounded-2xl border border-border p-5 space-y-4 shadow-sm animate-in fade-in slide-in-from-top-2 duration-300">
              <h3 className="font-semibold text-foreground">选择套餐</h3>
              <div className="grid grid-cols-3 gap-2">
                {currentPackages.map((pkg, index) => (
                  <button
                    key={index}
                    onClick={() => setSelectedPackage(pkg)}
                    className={`p-4 rounded-xl text-center transition-all ${
                      selectedPackage === pkg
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
                    onChange={(e) => setCustomPrice(e.target.value)}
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
                    onChange={(e) => setCustomGuarantee(e.target.value)}
                    className="h-12 text-lg font-medium"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="bg-card rounded-2xl border border-border p-5 space-y-4 shadow-sm">
            <h3 className="font-semibold text-foreground">老板</h3>
            <Input
              placeholder="输入老板名称"
              value={boss}
              onChange={(e) => setBoss(e.target.value)}
              className="h-12 text-base"
            />
          </div>

          <div className="bg-card rounded-2xl border border-border p-5 space-y-4 shadow-sm">
            <h3 className="font-semibold text-foreground">下单人</h3>
            <div className="relative">
              <Input
                placeholder="从打手列表中选择"
                value={orderer}
                onChange={(e) => setOrderer(e.target.value)}
                onFocus={async () => {
                  if (orderer.trim() && ordererSuggestions.length === 0) {
                    const suggestions = await searchPlayers(orderer)
                    setOrdererSuggestions(suggestions)
                  }
                }}
                onBlur={() => {
                  setTimeout(() => setOrdererSuggestions([]), 200)
                }}
                className="h-12 text-base"
              />
              {ordererSuggestions.length > 0 && orderer.trim() && (
                <div className="absolute z-20 top-full left-0 right-0 mt-1 bg-card border border-border rounded-xl shadow-lg overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                  {ordererSuggestions.map((suggestion, index) => (
                    <button
                      key={index}
                      onClick={() => selectOrdererSuggestion(suggestion)}
                      className="w-full px-4 py-3 text-left hover:bg-muted transition-colors text-foreground"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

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
                      ref={(el) => {
                        playerInputRefs.current[index] = el
                      }}
                      placeholder={`陪玩 ${index + 1}`}
                      value={player}
                      onChange={(e) => handlePlayerInput(index, e.target.value)}
                      onFocus={async () => {
                        if (player.trim()) {
                          const suggestions = await searchPlayers(player)
                          setPlayerSuggestions(suggestions)
                          setActivePlayerIndex(index)
                        }
                      }}
                      onBlur={() => {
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

          <div className="bg-card rounded-2xl border border-border p-5 space-y-4 shadow-sm">
            <h3 className="font-semibold text-foreground">备注</h3>
            <Input
              placeholder="可选备注..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="h-12 text-base"
            />
          </div>

          <div className="bg-card rounded-2xl border border-border p-5 space-y-4 shadow-sm">
            <div className="flex items-start gap-3">
              <Checkbox checked={confirmed} onCheckedChange={(checked) => setConfirmed(checked === true)} />
              <p className="text-sm text-muted-foreground">
                我确保以上信息准确无误 并已将相关款项转账至客服小何微信
              </p>
            </div>
          </div>

          {splitPreview && (
            <div className="bg-gradient-to-r from-primary/10 to-primary/5 rounded-2xl border border-primary/20 p-5 animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">分账预览</p>
                  <p className="text-2xl font-bold text-foreground mt-1">
                    {splitPreview.playerCount > 1
                      ? `${splitPreview.perPerson} x ${splitPreview.playerCount}人`
                      : `${splitPreview.total}`}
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
            disabled={!selectedType || !boss || !orderer || players.filter((p) => p.trim()).length === 0 || !currentAmount || !confirmed || isSubmitting}
          >
            {isSubmitting ? "提交中..." : "确认下单"}
          </Button>
        </div>
      </div>
    </div>
  )
}

