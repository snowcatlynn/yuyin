"use client"

import { useState } from "react"
import { ArrowLeft, Plus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { addOrder, generateOrderNo } from "@/lib/store"

interface DispatchPanelProps {
  onBack: () => void
}

const ORDER_TYPES = ["机密体验单", "机密正常单", "绝航体验单", "绝航正常单"]
const AMOUNT_TEMPLATES = ["38/799", "45/小时", "48/688", "78/966"]

export function DispatchPanel({ onBack }: DispatchPanelProps) {
  const [orderNo, setOrderNo] = useState(generateOrderNo())
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [type, setType] = useState("")
  const [boss, setBoss] = useState("")
  const [players, setPlayers] = useState<string[]>([""])
  const [amount, setAmount] = useState("")
  const [notes, setNotes] = useState("")
  const [submitted, setSubmitted] = useState(false)

  // 计算分账预览
  const getSplitPreview = () => {
    if (!amount || players.filter(p => p.trim()).length === 0) return null
    
    const match = amount.match(/^(\d+)/)
    if (!match) return null
    
    const total = parseInt(match[1])
    const validPlayers = players.filter(p => p.trim())
    const perPerson = Math.floor(total / validPlayers.length)
    
    return {
      total,
      perPerson,
      playerCount: validPlayers.length,
    }
  }

  const splitPreview = getSplitPreview()

  const addPlayer = () => {
    setPlayers([...players, ""])
  }

  const removePlayer = (index: number) => {
    if (players.length > 1) {
      setPlayers(players.filter((_, i) => i !== index))
    }
  }

  const updatePlayer = (index: number, value: string) => {
    const newPlayers = [...players]
    newPlayers[index] = value
    setPlayers(newPlayers)
  }

  const handleSubmit = () => {
    const validPlayers = players.filter(p => p.trim())
    if (!type || !boss || validPlayers.length === 0 || !amount) {
      return
    }

    const match = amount.match(/^(\d+)/)
    const total = match ? parseInt(match[1]) : 0
    const perPerson = Math.floor(total / validPlayers.length)

    addOrder({
      orderNo,
      date,
      type,
      boss,
      players: validPlayers,
      amount,
      splitAmount: validPlayers.map(() => perPerson),
      notes,
    })

    setSubmitted(true)
  }

  if (submitted) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center p-6 bg-muted/30">
        <div className="w-full max-w-sm space-y-6 text-center">
          <div className="w-20 h-20 mx-auto rounded-full bg-green-500/10 flex items-center justify-center">
            <svg className="w-10 h-10 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <div>
            <h2 className="text-xl font-semibold text-foreground">派单成功</h2>
            <p className="text-muted-foreground mt-1">单号: {orderNo}</p>
          </div>
          <div className="space-y-3">
            <Button onClick={() => {
              setOrderNo(generateOrderNo())
              setType("")
              setBoss("")
              setPlayers([""])
              setAmount("")
              setNotes("")
              setSubmitted(false)
            }} className="w-full">
              继续派单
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
        <h1 className="text-lg font-semibold">派单</h1>
      </header>

      {/* Form */}
      <div className="flex-1 overflow-auto p-4 pb-24">
        <div className="max-w-lg mx-auto space-y-6">
          {/* 基础信息 */}
          <div className="bg-card rounded-xl border border-border p-4 space-y-4">
            <h3 className="font-medium text-foreground">基础信息</h3>
            
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="orderNo">单号</Label>
                <Input id="orderNo" value={orderNo} onChange={e => setOrderNo(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="date">日期</Label>
                <Input id="date" type="date" value={date} onChange={e => setDate(e.target.value)} />
              </div>
            </div>

            <div className="space-y-2">
              <Label>类型</Label>
              <div className="flex flex-wrap gap-2">
                {ORDER_TYPES.map(t => (
                  <button
                    key={t}
                    onClick={() => setType(t)}
                    className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                      type === t
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted hover:bg-muted/80 text-foreground"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="boss">老板</Label>
              <Input id="boss" placeholder="输入老板名称" value={boss} onChange={e => setBoss(e.target.value)} />
            </div>
          </div>

          {/* 陪玩信息 */}
          <div className="bg-card rounded-xl border border-border p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-medium text-foreground">陪玩</h3>
              <button
                onClick={addPlayer}
                className="flex items-center gap-1 text-sm text-primary hover:underline"
              >
                <Plus className="w-4 h-4" />
                添加
              </button>
            </div>
            
            <div className="space-y-3">
              {players.map((player, index) => (
                <div key={index} className="flex items-center gap-2">
                  <Input
                    placeholder={`陪玩 ${index + 1}`}
                    value={player}
                    onChange={e => updatePlayer(index, e.target.value)}
                  />
                  {players.length > 1 && (
                    <button
                      onClick={() => removePlayer(index)}
                      className="p-2 text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* 金额信息 */}
          <div className="bg-card rounded-xl border border-border p-4 space-y-4">
            <h3 className="font-medium text-foreground">金额</h3>
            
            <div className="space-y-2">
              <Label htmlFor="amount">金额</Label>
              <Input 
                id="amount" 
                placeholder="例如: 38/799" 
                value={amount} 
                onChange={e => setAmount(e.target.value)} 
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {AMOUNT_TEMPLATES.map(a => (
                <button
                  key={a}
                  onClick={() => setAmount(a)}
                  className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                    amount === a
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted hover:bg-muted/80 text-foreground"
                  }`}
                >
                  {a}
                </button>
              ))}
            </div>

            {/* 分账预览 */}
            {splitPreview && (
              <div className="mt-3 p-3 bg-muted/50 rounded-lg">
                <p className="text-sm text-muted-foreground">分账预览</p>
                <p className="text-lg font-semibold text-foreground mt-1">
                  {splitPreview.playerCount > 1 
                    ? `${splitPreview.perPerson} × ${splitPreview.playerCount} 人`
                    : `${splitPreview.total}`
                  }
                </p>
              </div>
            )}
          </div>

          {/* 备注 */}
          <div className="bg-card rounded-xl border border-border p-4 space-y-4">
            <h3 className="font-medium text-foreground">备注</h3>
            <Input 
              placeholder="可选备注..." 
              value={notes} 
              onChange={e => setNotes(e.target.value)} 
            />
          </div>
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="fixed bottom-0 left-0 right-0 bg-card border-t border-border p-4">
        <div className="max-w-lg mx-auto">
          <Button 
            onClick={handleSubmit} 
            className="w-full h-12 text-base"
            disabled={!type || !boss || players.filter(p => p.trim()).length === 0 || !amount}
          >
            确认派单
          </Button>
        </div>
      </div>
    </div>
  )
}
