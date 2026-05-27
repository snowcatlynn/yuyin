"use client"

import { useState, useEffect, useMemo, useCallback } from "react"
import {
  ArrowLeft,
  Search,
  UserPlus,
  Edit2,
  DollarSign,
  RefreshCw,
  AlertTriangle,
  UserCheck,
  UserX
} from "lucide-react"
import { Input } from "@/components/ui/input"
import {
  getPlayersAdmin,
  addPlayerAdmin,
  updatePlayerAdmin,
  type Player
} from "@/lib/store"
import { type AdminUser } from "@/lib/order-types"

interface PlayersPanelProps {
  onBack: () => void
  currentUser?: AdminUser
}

type FilterTab = "all" | "active" | "inactive" | "margin_owed" | "status_complaint" | "status_retest" | "status_margin" | "status_other"

export function PlayersPanel({ onBack, currentUser }: PlayersPanelProps) {
  const [players, setPlayers] = useState<Player[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [activeTab, setActiveTab] = useState<FilterTab>("all")
  const [refreshing, setRefreshing] = useState(false)

  // Modals
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [editError, setEditError] = useState("")
  const [editForm, setEditForm] = useState({
    name: "",
    is_active: false,
    margin_paid: false,
    margin_owed: "",
    rating: 3,
    status: "null" as string | number // "null" for null, or 1, 2, 3, 4
  })

  const [showAddModal, setShowAddModal] = useState(false)
  const [newPlayerName, setNewPlayerName] = useState("")
  const [isAdding, setIsAdding] = useState(false)
  const [addError, setAddError] = useState("")

  const hasAnyWritePermission = useMemo(() => {
    if (!currentUser) return false
    const { canWritePlayers, canWritePlayerMargin, canWritePlayerRating, canWritePlayerStatus } = currentUser.permissions
    return !!(canWritePlayers || canWritePlayerMargin || canWritePlayerRating || canWritePlayerStatus)
  }, [currentUser])

  const loadPlayers = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true)
    else setRefreshing(true)

    try {
      const data = await getPlayersAdmin()
      setPlayers(data)
    } finally {
      setIsLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    loadPlayers()
  }, [loadPlayers])

  // Statistics
  const stats = useMemo(() => {
    const total = players.length
    const active = players.filter(p => p.is_active).length
    const totalOwed = players.reduce((sum, p) => sum + p.margin_owed, 0)
    const issues = players.filter(p => p.status !== null).length

    return { total, active, totalOwed, issues }
  }, [players])

  // Filter & Search
  const filteredPlayers = useMemo(() => {
    return players.filter(player => {
      // Search check
      if (search.trim()) {
        const query = search.toLowerCase()
        if (!player.name.toLowerCase().includes(query)) return false
      }

      // Tab check
      switch (activeTab) {
        case "active":
          return player.is_active
        case "inactive":
          return !player.is_active
        case "margin_owed":
          return player.margin_owed > 0
        case "status_complaint":
          return player.status === 1
        case "status_retest":
          return player.status === 2
        case "status_margin":
          return player.status === 3
        case "status_other":
          return player.status === 4
        case "all":
        default:
          return true
      }
    })
  }, [players, search, activeTab])

  // Add Player
  const handleAddPlayer = async () => {
    const name = newPlayerName.trim()
    if (!name) {
      setAddError("请输入打手姓名")
      return
    }

    setIsAdding(true)
    setAddError("")

    const result = await addPlayerAdmin(name)
    setIsAdding(false)

    if (!result) {
      setAddError("创建失败，打手姓名可能已存在")
      return
    }

    setNewPlayerName("")
    setShowAddModal(false)
    loadPlayers(true)
  }

  // Edit Player Init
  const startEditPlayer = (player: Player) => {
    setEditingPlayer(player)
    setEditError("")
    setEditForm({
      name: player.name,
      is_active: player.is_active,
      margin_paid: player.margin_paid,
      margin_owed: String(player.margin_owed),
      rating: player.rating,
      status: player.status === null ? "null" : player.status
    })
  }

  // Save Player Edit
  const handleSavePlayer = async () => {
    if (!editingPlayer) return

    const name = editForm.name.trim()
    if (!name) {
      setEditError("姓名不能为空")
      return
    }

    const margin_owed = Number(editForm.margin_owed)
    if (isNaN(margin_owed) || margin_owed < 0) {
      setEditError("押金欠款格式不正确")
      return
    }

    setIsSaving(true)
    setEditError("")

    const payload = {
      name,
      is_active: editForm.is_active,
      margin_paid: editForm.margin_paid,
      margin_owed,
      rating: Number(editForm.rating),
      status: editForm.status === "null" ? null : Number(editForm.status)
    }

    const result = await updatePlayerAdmin(editingPlayer.id, payload)
    setIsSaving(false)

    if (!result) {
      setEditError("保存失败，打手姓名可能已存在或网络异常")
      return
    }

    setEditingPlayer(null)
    loadPlayers(true)
  }

  // Get Rating Badge
  const getRatingBadge = (rating: number) => {
    switch (rating) {
      case 1:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-zinc-500/10 text-zinc-600 border border-zinc-500/20">
            机密(旧)
          </span>
        )
      case 2:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-600 border border-indigo-500/20">
            绝密(旧)
          </span>
        )
      case 3:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-500/10 text-slate-600 border border-slate-500/20">
            陪玩(旧)
          </span>
        )
      case 4:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-600 border border-amber-500/20 font-mono">
            S
          </span>
        )
      case 5:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-red-500/10 text-red-600 border border-red-500/20 font-mono">
            A
          </span>
        )
      case 6:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-500/10 text-purple-600 border border-purple-500/20 font-mono">
            B
          </span>
        )
      case 7:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-600 border border-blue-500/20 font-mono">
            C
          </span>
        )
      case 8:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20 font-mono">
            D
          </span>
        )
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-500/10 text-slate-600 border border-slate-500/20">
            陪玩(旧)
          </span>
        )
    }
  }

  // Get Status Badge
  const getStatusBadge = (status: number | null) => {
    if (status === null) return null
    switch (status) {
      case 1:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-rose-500/10 text-rose-700 border border-rose-500/20">
            <AlertTriangle className="w-3 h-3" />
            客诉
          </span>
        )
      case 2:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-500/10 text-amber-700 border border-amber-500/20">
            <RefreshCw className="w-3 h-3" />
            需重考
          </span>
        )
      case 3:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-orange-500/10 text-orange-700 border border-orange-500/20">
            <DollarSign className="w-3 h-3" />
            押金未缴纳
          </span>
        )
      case 4:
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-500/10 text-blue-700 border border-blue-500/20">
            其他
          </span>
        )
    }
  }

  return (
    <div className="min-h-dvh flex flex-col bg-muted/30">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-card border-b border-border px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="p-1 -ml-1 hover:bg-muted rounded-lg transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-semibold">打手管理</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => loadPlayers(true)}
            disabled={refreshing || isLoading}
            className="p-2 hover:bg-muted rounded-lg transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-5 h-5 ${refreshing ? "animate-spin text-primary" : "text-muted-foreground"}`} />
          </button>
          {currentUser?.permissions.canWritePlayers && (
            <button
              onClick={() => {
                setNewPlayerName("")
                setAddError("")
                setShowAddModal(true)
              }}
              className="flex items-center gap-1.5 px-3 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors shadow-sm"
            >
              <UserPlus className="w-4 h-4" />
              添加打手
            </button>
          )}
        </div>
      </header>

      {/* Stats */}
      <div className="p-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="bg-card rounded-xl border border-border p-4 shadow-xs">
          <p className="text-sm text-muted-foreground">总打手数</p>
          <p className="text-2xl font-bold mt-1">{stats.total}</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4 shadow-xs">
          <p className="text-sm text-muted-foreground">活跃打手</p>
          <p className="text-2xl font-bold mt-1 text-emerald-600">
            {stats.active} <span className="text-xs text-muted-foreground font-normal">/ {stats.total}</span>
          </p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4 shadow-xs">
          <p className="text-sm text-muted-foreground">押金欠款</p>
          <p className="text-2xl font-bold mt-1 text-rose-600">¥{stats.totalOwed.toFixed(2)}</p>
        </div>
        <div className="bg-card rounded-xl border border-border p-4 shadow-xs">
          <p className="text-sm text-muted-foreground">异常状态数</p>
          <p className="text-2xl font-bold mt-1 text-amber-600">{stats.issues}</p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="px-4 space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="搜索打手姓名..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {[
            { id: "all", label: "全部" },
            { id: "active", label: "活跃" },
            { id: "inactive", label: "禁用" },
            { id: "margin_owed", label: "押金欠款" },
            { id: "status_complaint", label: "客诉" },
            { id: "status_retest", label: "需重考" },
            { id: "status_margin", label: "押金未缴" },
            { id: "status_other", label: "其他异常" }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as FilterTab)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-card hover:bg-muted text-foreground border border-border"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Player List */}
      <div className="flex-1 p-4 space-y-3">
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
          </div>
        ) : filteredPlayers.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground bg-card rounded-xl border border-border">
            无匹配打手
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {filteredPlayers.map(player => (
              <div
                key={player.id}
                className="bg-card rounded-xl border border-border p-4 flex flex-col justify-between hover:shadow-md transition-shadow"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-base text-foreground">{player.name}</h3>
                        {getRatingBadge(player.rating)}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        注册时间: {new Date(player.created_at).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {player.is_active ? (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                          <UserCheck className="w-3 h-3" />
                          活跃
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-500/10 text-slate-500 border border-slate-500/20">
                          <UserX className="w-3 h-3" />
                          禁用
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2 text-xs border-t border-border/60 pt-3">
                    <div>
                      <span className="text-muted-foreground block">押金缴纳</span>
                      <span className={`font-medium ${player.margin_paid ? "text-emerald-600" : "text-rose-600"}`}>
                        {player.margin_paid ? "已缴纳" : "未缴纳"}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">押金欠款</span>
                      <span className={`font-medium ${player.margin_owed > 0 ? "text-rose-600 font-semibold" : "text-foreground"}`}>
                        ¥{player.margin_owed.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {player.status !== null && (
                    <div className="mt-3 bg-muted/40 rounded-lg p-2 flex items-center justify-between">
                      <span className="text-xs text-muted-foreground">异常状态</span>
                      {getStatusBadge(player.status)}
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-border/60 flex justify-end">
                  <button
                    onClick={() => startEditPlayer(player)}
                    className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 font-medium px-3 py-1.5 rounded-lg hover:bg-primary/5 transition-colors border border-primary/20"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    {hasAnyWritePermission ? "编辑设置" : "查看设置"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Player Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowAddModal(false)} />
          <div className="relative bg-card rounded-2xl border border-border w-full max-w-sm overflow-hidden shadow-xl animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-border">
              <h2 className="text-lg font-semibold">添加打手</h2>
              <p className="text-xs text-muted-foreground mt-0.5">手动向数据库添加一名新的打手账号</p>
            </div>
            <div className="p-6 space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">姓名</label>
                <Input
                  value={newPlayerName}
                  onChange={(e) => setNewPlayerName(e.target.value)}
                  placeholder="请输入打手姓名"
                  autoFocus
                />
              </div>
              {addError && <p className="text-sm text-rose-600 font-medium">{addError}</p>}
            </div>
            <div className="px-6 py-4 border-t border-border flex gap-3">
              <button
                onClick={() => setShowAddModal(false)}
                className="flex-1 py-2.5 text-sm font-medium rounded-xl border border-border hover:bg-muted transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleAddPlayer}
                disabled={isAdding}
                className="flex-1 py-2.5 text-sm font-medium rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {isAdding ? "创建中..." : "确认创建"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Player Modal */}
      {editingPlayer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setEditingPlayer(null)} />
          <div className="relative bg-card rounded-2xl border border-border w-full max-w-md overflow-hidden shadow-xl animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 border-b border-border">
              <h2 className="text-lg font-semibold">编辑打手: {editingPlayer.name}</h2>
              <p className="text-xs text-muted-foreground mt-0.5">修改打手级别、押金及状态配置</p>
            </div>
            <div className="p-6 space-y-5">
              {/* Name (Editable but with care) */}
              <div className="space-y-2">
                <label className="text-sm font-medium">打手姓名</label>
                <Input
                  value={editForm.name}
                  onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="打手姓名"
                  disabled={!currentUser?.permissions.canWritePlayers}
                />
              </div>

              {/* Status Toggles */}
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center justify-between p-3 bg-muted/40 rounded-xl border border-border/50">
                  <div className="space-y-0.5">
                    <label className="text-xs font-semibold text-foreground">账号状态</label>
                    <span className="text-[10px] text-muted-foreground block">
                      {editForm.is_active ? "活跃中 (可接单)" : "禁用中"}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={editForm.is_active}
                    onChange={(e) => setEditForm(prev => ({ ...prev, is_active: e.target.checked }))}
                    disabled={!currentUser?.permissions.canWritePlayers}
                    className="w-9 h-5 rounded-full bg-input appearance-none relative cursor-pointer checked:bg-primary transition-colors before:content-[''] before:absolute before:size-4 before:rounded-full before:bg-background before:top-0.5 before:left-0.5 checked:before:translate-x-4 before:transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                </div>

                <div className="flex items-center justify-between p-3 bg-muted/40 rounded-xl border border-border/50">
                  <div className="space-y-0.5">
                    <label className="text-xs font-semibold text-foreground">押金状态</label>
                    <span className="text-[10px] text-muted-foreground block">
                      {editForm.margin_paid ? "已缴齐" : "未缴齐"}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={editForm.margin_paid}
                    onChange={(e) => setEditForm(prev => ({ ...prev, margin_paid: e.target.checked }))}
                    disabled={!currentUser?.permissions.canWritePlayerMargin}
                    className="w-9 h-5 rounded-full bg-input appearance-none relative cursor-pointer checked:bg-primary transition-colors before:content-[''] before:absolute before:size-4 before:rounded-full before:bg-background before:top-0.5 before:left-0.5 checked:before:translate-x-4 before:transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Margin Owed Input */}
              <div className="space-y-2">
                <label className="text-sm font-medium">押金欠款金额 (¥)</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">¥</span>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editForm.margin_owed}
                    onChange={(e) => setEditForm(prev => ({ ...prev, margin_owed: e.target.value }))}
                    className="pl-7"
                    placeholder="0.00"
                    disabled={!currentUser?.permissions.canWritePlayerMargin}
                  />
                </div>
              </div>

              {/* Dropdowns */}
              <div className="grid grid-cols-2 gap-4">
                {/* Rating Dropdown */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">打手级别</label>
                  <select
                    value={editForm.rating}
                    onChange={(e) => setEditForm(prev => ({ ...prev, rating: Number(e.target.value) }))}
                    disabled={!currentUser?.permissions.canWritePlayerRating}
                    className="w-full h-10 px-3 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <option value={3}>陪玩(旧) (3)</option>
                    <option value={1}>机密(旧) (1)</option>
                    <option value={2}>绝密(旧) (2)</option>
                    <option value={4}>S (4)</option>
                    <option value={5}>A (5)</option>
                    <option value={6}>B (6)</option>
                    <option value={7}>C (7)</option>
                    <option value={8}>D (8)</option>
                  </select>
                </div>

                {/* Status Dropdown */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">异常状态标记</label>
                  <select
                    value={String(editForm.status)}
                    onChange={(e) => {
                      const val = e.target.value
                      setEditForm(prev => ({ ...prev, status: val === "null" ? "null" : Number(val) }))
                    }}
                    disabled={!currentUser?.permissions.canWritePlayerStatus}
                    className="w-full h-10 px-3 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <option value="null">无</option>
                    <option value={1}>客诉 (1)</option>
                    <option value={2}>需重考 (2)</option>
                    <option value={3}>押金未缴纳 (3)</option>
                    <option value={4}>其他 (4)</option>
                  </select>
                </div>
              </div>

              {editError && <p className="text-sm text-rose-600 font-medium">{editError}</p>}
            </div>
            <div className="px-6 py-4 border-t border-border flex gap-3">
              {hasAnyWritePermission ? (
                <>
                  <button
                    onClick={() => setEditingPlayer(null)}
                    className="flex-1 py-2.5 text-sm font-medium rounded-xl border border-border hover:bg-muted transition-colors"
                  >
                    取消
                  </button>
                  <button
                    onClick={handleSavePlayer}
                    disabled={isSaving}
                    className="flex-1 py-2.5 text-sm font-medium rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
                  >
                    {isSaving ? "保存中..." : "保存修改"}
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setEditingPlayer(null)}
                  className="w-full py-2.5 text-sm font-medium rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
                >
                  关闭
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
