# 心愿投票所 heart-vote-studio

固定 10 个候选项的内部投票 SPA：每人 **3 票实名赞同**（分给 3 个不同项目，公开姓名与部门）+ **3 票匿名否定**（可集中也可拆分，只公开汇总数）。BOSS 不投票，只有「截止 / 重开」权限。

## 功能与规则

- 实名赞同：每个项目每人最多 1 票，3 票必须投给 3 个不同项目，卡片上展示赞同人姓名 + 部门。
- 匿名否定：3 票可自由分配到 1~3 个项目（单项目 1~3 票），任何接口、任何角色都只返回汇总数，不返回投票人身份。
- 截止 / 重开：BOSS 可切换 `OPEN` / `CLOSED`；截止后所有写票接口返回 409。
- 账号：`boss` + `employee01`–`employee12`，首次初始化时写入，初始密码来自环境变量（未配置时回退演示密码）。
- 实时刷新：本机 / 长驻部署用 SSE（`/api/events`，只推 `{"type":"votes-changed"}`，不含身份）；Serverless 下自动降级为 3 秒轮询。

## 技术栈

- 前端：React 19 + Vite 7 + TypeScript
- 后端：Express 5，Zod 校验，scrypt 口令哈希，HttpOnly 会话 Cookie（`vote_session`）+ CSRF 头 `X-Requested-With`
- 存储：`VoteStore` 接口两种实现 —— `SqliteStore`（better-sqlite3，本地/单机）与 `PgStore`（`pg` 连接池，Vercel/Serverless）
- 测试：Vitest（接口级）+ Playwright（端到端）

## 目录结构

```
server/
  app.ts            Express 应用工厂（异步 createApp）
  store.ts          VoteStore 接口 + SqliteStore / PgStore + createVoteStore 选择器
  state.ts          buildAppState：把查询结果拼成前端 AppState
  auth.ts           会话与登录态中间件
  services/voting.ts   投票规则（SQLite 事务路径）
  db/               建表与种子（SQLite）
  realtime/sseHub.ts   SSE 广播
api-src/handler.ts    Vercel Serverless 入口（非 async 请求处理函数）
api/index.mjs         由 scripts/build-function.mjs 打包生成，勿手改（已 gitignore）
scripts/build-function.mjs  esbuild 把入口打成单文件 ESM
src/                  前端源码
tests/                Vitest 用例（含 postgres.test.ts，用 PGlite 跑真实 Postgres 引擎）
e2e/                  Playwright 用例
docs/产品技术规范.md   产品与接口规范
```

## 本地开发

```bash
npm install
npm run dev      # 同时起 API(3000) 与 Vite(5173)
```

默认走 SQLite，数据库文件在 `./data/votes.db`。需要 Postgres 时设置 `POSTGRES_URL`（优先级高于 `DATABASE_PATH`）。

## 测试

```bash
npm run typecheck
npm test          # Vitest：认证 / 投票 / 匿名性 / Postgres 存储层
npm run test:e2e  # Playwright：3 个场景
```

`tests/postgres.test.ts` 使用 `@electric-sql/pglite`（真实 Postgres 引擎的 WASM 版本）驱动完整 Express 接口，无需外部数据库。

## 部署到 Vercel

仓库已内置 Vercel 适配：

- `vercel.json`：`buildCommand = npm run build`，`outputDirectory = dist`，`/api/*` 重写到 `api/index`，其余路径回退 `index.html`。
- `npm run build` = `vite build` + `node scripts/build-function.mjs`（esbuild 把 `api-src/handler.ts` 打成单文件 `api/index.mjs`，`packages: external`）。
- Vercel 上 `VERCEL=1` 时 `pollingOnly` 为真：不注册 `/api/events`、不做 SSE 广播、不托管静态文件，前端自动改为 3 秒轮询。
- Serverless 下 `better-sqlite3` 不会被安装，因此 `server/db/database.ts` 用动态 `import()` 加载它；有 `POSTGRES_URL` 时不会走到这一步。

部署步骤：

```bash
vercel link
vercel install neon --billing-plan free_v3        # 或直接在 Vercel 控制台创建 Postgres
vercel env add POSTGRES_URL production            # Neon 集成会自动注入 POSTGRES_URL / DATABASE_URL
vercel env add BOSS_INITIAL_PASSWORD production
vercel env add EMPLOYEE_INITIAL_PASSWORD production
vercel env add COOKIE_SECURE production           # 值 true
vercel env add VITE_SHOW_DEMO_ACCOUNTS production # 值 false
vercel deploy --prod
```

### 环境变量

| 变量 | 说明 |
| --- | --- |
| `PORT` | 本机/长驻部署监听端口，默认 `3000` |
| `DATABASE_PATH` | SQLite 文件路径，默认 `./data/votes.db` |
| `POSTGRES_URL` / `DATABASE_URL` | 配置后优先使用 Postgres；`sslmode` 由代码统一处理 |
| `BOSS_INITIAL_PASSWORD` | `boss` 账号初始密码，仅首次建号生效 |
| `EMPLOYEE_INITIAL_PASSWORD` | `employee01`–`employee12` 初始密码，仅首次建号生效 |
| `COOKIE_SECURE` | `true` 时会话 Cookie 带 `Secure`，HTTPS 部署应开启 |
| `ALLOWED_ORIGINS` | 逗号分隔的额外可信 Origin |
| `VITE_SHOW_DEMO_ACCOUNTS` | 构建时注入；设为 `false` 关闭登录页演示账号面板 |

### 部署注意事项

- **首次初始化**：`PgStore.init()` 在事务内先取 `pg_advisory_xact_lock`，避免多个 Serverless 实例并发建表撞唯一索引；建表与种子数据幂等。
- `api-src/handler.ts` 使用 `initStore: false`，表结构由首次启动的实例完成，冷启动不重复建表。
- 用 Serverless 时务必把 `COOKIE_SECURE` 设为 `true`、`VITE_SHOW_DEMO_ACCOUNTS` 设为 `false`。
- 若开启 Vercel 部署保护（Deployment Protection），外部同事会被拦截，需按需关闭。

## 安全与已知限制

- 口令使用 scrypt 加盐哈希；登录失败有限流；会话 Cookie `HttpOnly` + `SameSite=Lax`。
- 写操作要求 `X-Requested-With` 头 + Origin 校验，降低 CSRF 风险。
- 种子中的 12 位员工姓名/部门为示例数据，上线前应替换为真实名单（见 `server/seed/projects.ts` 的 `SEED_USERS`）。
- `app.set('trust proxy', true)` 已开启，反向代理下限流按真实客户端 IP 计算。
