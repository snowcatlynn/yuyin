# 瑜音订单管理系统

陪玩/代打业务的订单管理后台：客服派单、打手结单、管理员对账与结算。

基于 Next.js（App Router）、React、Prisma 和 PostgreSQL，部署在 Vercel。

## 功能

首页有四个入口：

| 入口 | 使用者 | 说明 |
| --- | --- | --- |
| 派单 | 客服 | 登录后创建订单，订单会记录创建人 |
| 结单 | 打手 | 输入 4 位结单码确认订单完成 |
| 打手查询 | 打手 | 查看当日已结单和本周期结算明细 |
| 管理 | 管理员 | 订单、打手、订单类型、账单和结算的管理 |

其他要点：

- **抽成**：平台抽成 8%，其余按人数平分给参与打手，按分取整（见 `lib/commission.ts`）。
- **自动结算**：Vercel Cron 每天 UTC 11:00 调用 `/api/cron/settle`，把所有已完成但未结算的订单归入一个结算批次。
- **权限**：每个账号按模块分读/写权限（打手、订单、账单、结算、订单类型）。
- **审计**：订单的修改会写入审计记录；所有 `/api/*` 请求会打印来源 IP 日志。

## 本地开发

需要 [Bun](https://bun.sh) 和一个 PostgreSQL 数据库。

```bash
bun install

# 配置环境变量（见下文），至少需要 DATABASE_URL
# 写入项目根目录的 .env

bun run prisma:migrate    # 应用数据库迁移
bun run prisma:generate   # 生成 Prisma Client 到 src/generated/prisma
bun dev
```

打开 <http://localhost:3000>。

非生产环境下，用户表为空时第一次管理员登录会自动创建默认账号，通行码为 `admin123`。生产环境不会自动创建，需要用邀请链接创建账号（见下文）。

## 环境变量

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `DATABASE_URL` | 是 | PostgreSQL 连接串 |
| `ADMIN_SESSION_SECRET` | 生产环境必填 | 管理员会话和邀请链接的签名密钥。未设置时回退到 `ADMIN_PASSWORD`，再回退到一个公开的默认值 |
| `CRON_SECRET` | 建议 | 设置后，定时结算接口要求 `Authorization: Bearer <CRON_SECRET>`；未设置时只校验 Vercel Cron 的 User-Agent |
| `TZ` / `NEXT_PUBLIC_TZ` | 否 | 日期显示和按日统计使用的时区，默认 `Europe/Rome` |

## 账号与登录

账号保存在数据库的 `users` 表，登录时只输入通行码，系统按通行码匹配账号，因此每个账号的通行码必须唯一。

- 管理入口：任意有效账号都可登录，能看到的模块由权限决定。会话有效期 12 小时。
- 派单入口：账号需要有订单写权限。会话有效期 24 小时，同一账号再次登录会使旧会话失效。
- 两个登录接口都按 IP 限流：10 分钟内最多 5 次。

### 用邀请链接创建账号

```bash
python3 scripts/generate_setup_url.py
```

脚本会读取 `.env` 中的密钥，依次询问站点地址、用户名、显示名称、权限和有效期（默认 24 小时），然后输出一个带签名的链接：

```
https://<站点地址>/admin/setup?token=...
```

把链接发给对方。对方打开后确认账号信息和权限，设置自己的通行码，即完成创建并登录。

注意：

- 脚本使用的密钥必须与目标环境的 `ADMIN_SESSION_SECRET` 一致，否则链接验证不通过。
- 链接在有效期内、且该用户名尚未创建时有效；用户名一旦创建，链接即失效。

## 常用命令

| 命令 | 说明 |
| --- | --- |
| `bun dev` | 启动开发服务器 |
| `bun run build` | 生产构建 |
| `bun run lint` | ESLint 检查 |
| `bun run prisma:migrate` | 开发环境创建并应用迁移 |
| `bun run prisma:studio` | 打开 Prisma Studio |
| `bun run migrate:start` | 生产环境应用迁移并生成 Client |

## 目录结构

```
app/
  page.tsx            首页及各面板的切换
  admin/setup/        邀请链接的账号创建页
  api/                接口：auth、orders、players、order-types、
                      daily-bills、settlements、cron
components/           各业务面板；ui/ 下是 shadcn/ui 组件
lib/
  commission.ts       抽成与分账计算
  billing.ts          账单计算
  datetime.ts         时区与日期格式化
  server/             鉴权、限流、请求信息、数据映射
prisma/               数据模型与迁移
scripts/              邀请链接生成脚本
proxy.ts              API 请求日志
vercel.json           定时任务配置
```

## 部署

项目部署在 Vercel，合并到 `main` 后自动发布。上线前需要：

1. 在 Vercel 配置 `DATABASE_URL`、`ADMIN_SESSION_SECRET` 和 `CRON_SECRET`。
2. 对生产数据库执行 `bun run migrate:start`。
3. 用邀请链接创建第一个管理员账号。

`next.config.mjs` 中开启了 `typescript.ignoreBuildErrors`，构建不会因类型错误失败，类型问题需要靠编辑器或 `tsc` 自行检查。
