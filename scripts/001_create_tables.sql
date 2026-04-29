-- 订单表
CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_no TEXT NOT NULL UNIQUE,
  date DATE NOT NULL,
  type TEXT NOT NULL,
  boss TEXT NOT NULL,
  players TEXT[] NOT NULL DEFAULT '{}',
  amount DECIMAL(10, 2) NOT NULL,
  guarantee DECIMAL(10, 2),
  split_amount DECIMAL(10, 2)[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  completed_by TEXT,
  notes TEXT
);

-- 订单类型表
CREATE TABLE IF NOT EXISTS order_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  is_system BOOLEAN NOT NULL DEFAULT false,
  enabled BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 陪玩历史表（用于自动补全）
CREATE TABLE IF NOT EXISTS players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_orders_order_no ON orders(order_no);
CREATE INDEX IF NOT EXISTS idx_orders_date ON orders(date);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_order_types_enabled_sort_order ON order_types(enabled, sort_order);
CREATE INDEX IF NOT EXISTS idx_order_types_code ON order_types(code);
CREATE INDEX IF NOT EXISTS idx_players_name ON players(name);

-- 禁用 RLS（内部管理系统，不需要用户级别权限控制）
ALTER TABLE orders DISABLE ROW LEVEL SECURITY;
ALTER TABLE order_types DISABLE ROW LEVEL SECURITY;
ALTER TABLE players DISABLE ROW LEVEL SECURITY;

-- 插入默认订单类型
INSERT INTO order_types (code, name, is_system, enabled, sort_order) VALUES
  ('confidential-experience', '机密体验单', true, true, 1),
  ('confidential-normal', '机密正常单', true, true, 2),
  ('top-secret-experience', '绝密体验单', true, true, 3),
  ('top-secret-normal', '绝密正常单', true, true, 4),
  ('companion', '陪玩单', true, true, 5),
  ('custom', '自定义', true, true, 6)
ON CONFLICT (code) DO NOTHING;

-- 插入一些初始陪玩数据
INSERT INTO players (name) VALUES 
  ('少羽'),
  ('无辜'),
  ('温柔'),
  ('花嫁'),
  ('疾'),
  ('权志龙'),
  ('权佑民')
ON CONFLICT (name) DO NOTHING;
