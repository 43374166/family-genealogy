# server · Go API + MySQL

多家族族谱后端的可靠基础层。**运行库为 MySQL 8.4 LTS**；PostgreSQL 17 的 DDL
保留为设计参考，不参与默认运行。

当前包含：

- MySQL 8.4 schema 与迁移：家庭、账户、成员、人物、家支、父母子女、婚姻、资料申请、审计、会话。
- Go API 骨架：配置、`database/sql` 连接池、请求 ID、结构化日志、panic 恢复、安全响应头、优雅退出。
- `GET /healthz`、`GET /readyz`、`GET /api/v1/meta`。
- Goose 嵌入式迁移；生产作为独立 job 执行，API 启动时不自动迁移。
- 单元测试 + MySQL 约束集成测试 + 真实 MySQL 8.4 CI。
- PostgreSQL 17 设计保留在 [`internal/database/migrations/postgres/00001_init.sql`](internal/database/migrations/postgres/00001_init.sql)，
  CI 会用干净 PostgreSQL 17 验证该参考设计。

已经实现的 API：

- `POST /api/v1/auth/login`（Argon2id 密码校验，返回 30 天不透明会话令牌）
- `POST /api/v1/auth/register`（邀请码可选；不填则创建个人家族并成为族长）
- `POST /api/v1/auth/switch-family`（切换当前家族）
- `GET /api/v1/families`、`POST /api/v1/families`（列出/创建家族）
- `POST /api/v1/families/join`（登录后用邀请码加入另一个家族）
- `GET /api/v1/activity`（按审计记录生成的家族动态）
- `GET/POST /api/v1/stories`、`GET/PATCH/DELETE /api/v1/stories/{id}`（家族故事）
- `GET /api/v1/notifications`、`GET /api/v1/notifications/unread-count`、`POST /api/v1/notifications/read`（站内通知）
- `POST/GET/DELETE /api/v1/persons/{id}/avatar`（人物头像，私有 OBS）
- `POST /api/v1/import-packages`（源家族族长生成旁支数据导入码）
- `POST /api/v1/import-packages/preview`（目标家族族长预览）
- `POST /api/v1/import-packages/import`（选择分支/世代/挂靠父辈，事务导入）
- `GET/POST /api/v1/photos`、`GET /api/v1/photos/{id}/content`、`PATCH/DELETE /api/v1/photos/{id}`（私有 OBS 家族相册，支持人物/说明/拍摄时间）
- `POST /api/v1/auth/sms/send`、`POST /api/v1/auth/sms/login`（手机号验证码登录）
- `POST /api/v1/auth/recovery-code`、`POST /api/v1/auth/reset-password`（找回码重置密码）
- `POST /api/v1/auth/accept-terms`、`POST /api/v1/me/password`、`DELETE /api/v1/me`（同意协议/修改密码/注销账号）
- `POST /api/v1/families/{id}/transfer-owner`（族长转让）
- `GET /api/v1/anniversaries?days=60`（近期生日/祭日，含农历与阳历）
- `POST /api/v1/auth/phone/send`、`POST /api/v1/auth/phone/bind`（登录后绑定手机号）
- `POST /api/v1/auth/logout`
- `POST /api/v1/auth/qr`（创建 2 分钟有效的一次性 Web 扫码登录）
- `GET /api/v1/auth/qr/{id}?secret=`（轮询；首次确认后签发会话）
- `POST /api/v1/auth/qr/{id}/scan|confirm`（手机登录后扫码/确认）
- `POST /api/v1/auth/qr/{id}/cancel`（浏览器/手机取消）
- `GET /api/v1/billing`（家族当前套餐、用量与最近订单）
- `POST /api/v1/billing/checkout`（仅 owner；mock、人工确认或外部支付网关）
- `POST /api/v1/billing/webhook`（外部支付 HMAC 回调）
- `GET /api/v1/billing/admin/overview|families|orders`（会员运营台，需登录会话 +
  `X-Billing-Admin-Token`）
- `GET /api/v1/billing/admin/dashboard|users|audit|pending|system`（运营总览、
  用户安全、审计、待办和系统监控）
- `PATCH /api/v1/billing/admin/users/{id}/status`（停用/恢复用户）
- `POST /api/v1/billing/admin/users/{id}/revoke-sessions`（强制退出用户会话）
- `PATCH /api/v1/billing/admin/families/{id}/subscription`（人工调整套餐、到期时间与状态）
- `POST /api/v1/billing/admin/orders/{id}/approve|refund`（人工确认到账或退款）
- `GET /api/v1/invites`、`POST /api/v1/invites`（仅 owner；可邀请普通成员或指定家支的分支管理员）
- `POST /api/v1/bind-requests`（成员申请绑定族谱人物）
- `GET /api/v1/bind-requests?status=&mine=`
- `POST /api/v1/bind-requests/{requestId}/approve|reject`
- `GET /api/v1/accounts`、`GET|POST /api/v1/branch-admins`、`DELETE /api/v1/branch-admins/{grantId}`（owner 任免）
- `GET /api/v1/me`
- `GET /api/v1/family`
- `GET /api/v1/tree?generation=&branchId=`
- `GET /api/v1/persons?q=&generation=&branchId=&cursor=&limit=`
- `POST /api/v1/persons`（owner/admin 直接新增人物）
- `PATCH /api/v1/persons/{personId}`（owner/admin 直接编辑资料，带版本冲突保护）
- `GET /api/v1/persons/{personId}`
- `GET /api/v1/branches`
- `POST /api/v1/relationships/parent-child`
- `DELETE /api/v1/relationships/parent-child/{edgeId}`
- `POST /api/v1/relationships/spouse`
- `DELETE /api/v1/relationships/spouse/{edgeId}`
- `POST /api/v1/edit-requests`（提交人物资料修改申请，限籍贯/职业等字段）
- `POST /api/v1/edit-requests/profile`（成员提交完整资料修改申请，审核时事务应用）
- `POST /api/v1/edit-requests/relationship-end`（成员申请删除错误父母子女/配偶关系）
- `POST /api/v1/edit-requests/write`（成员提交新增人物/父母子女/配偶申请）
- `GET /api/v1/edit-requests?status=&mine=&limit=`
- `GET /api/v1/edit-requests/{requestId}`
- `POST /api/v1/edit-requests/{requestId}/approve`
- `POST /api/v1/edit-requests/{requestId}/reject`

资料申请只允许修改籍贯、现居地、职业、教育和生平；审核通过时在事务内更新
`persons` 并追加 `audit_logs`。owner/admin 可新增人物和父母子女/配偶关系，
服务端校验世代、重复角色、配偶同代和父母子女环路。普通成员的新增人物/关系写入走
`/edit-requests/write`，审核通过时在同一事务应用。邀请码注册走
`/auth/register`：可带邀请码加入现有家族，也可不填邀请码自动创建个人家族。账号可属于
多个家族，会话记录当前 `active_family_id`，登录默认恢复上次使用的家族，并可通过
`/auth/switch-family` 切换。绑定人物走 `bind-requests`，通过后写入
`family_memberships.person_id`。

## 家族会员与支付

会员按家族生效，只有 owner 能购买或续费，其他成员共享权益且无需单独付费。
`GET /me` 同时返回当前套餐和 `entitlements`，Web 端据此显示套餐并拦截会员功能。
当前套餐：

- 私藏版：免费，100 位人物、10 个账号、2 GB 影像。
- 家谱会员：`¥199/年`，1,000 位人物、100 个账号、20 GB，支持分支管理员、
  3D 谱书设计与高清导出、族谱高清导出和人物关系网。
- 宗族版：`¥699/年`，5,000 位人物、500 个账号、100 GB，包含家谱会员全部权益，
  并支持定制与旧谱迁移协助。

免费版新增人物、邀请或加入账号、照片存储等会受套餐上限约束；会员专属 API
返回 `403 MEMBERSHIP_REQUIRED`，人数或存储达到上限分别返回
`PLAN_PEOPLE_LIMIT`、`PLAN_MEMBER_LIMIT` 或 `PLAN_STORAGE_LIMIT`。

`PAYMENT_PROVIDER` 支持四种模式：

- `disabled`：默认，支付接口关闭。
- `mock`：模拟真实下单和权益开通，不扣款，适合联调。
- `manual`：创建待支付订单，管理员通过带 `X-Billing-Admin-Token` 的接口确认到账。
- `external`：跳转外部收银台；回调使用 HMAC-SHA256，签名输入为
  `<timestamp>.<raw-body>`，请求头为 `X-Payment-Timestamp` 与
  `X-Payment-Signature`。接入微信/支付宝网关时，只需让真实网关适配该协议。

外部支付配置见 [`.env.example`](.env.example) 中的 `PAYMENT_*` 与
`BILLING_ADMIN_TOKEN`。所有订单、回调事件和权益开通均落库，重复回调按
`provider + eventId` 幂等处理。

运营后台的系统监控包括 Go 运行时、请求计数与 P50/P95/P99 延迟、MySQL Ping 和
连接池、服务器 Load/内存/磁盘、备份状态与自动告警。进程请求指标在 API 重启后
重新计数；业务统计、运营操作审计和备份状态分别持久化到 MySQL 与服务器文件。

分支管理员由 owner 通过邀请码指定家支，或在“分支管理员”页任命已有成员；默认含
下级支。owner/admin 可直接编辑人物姓名、性别、世代、家支、生卒、籍贯、职业、教育和
生平，并可删除错误亲属关系后重新添加；删除关系只删关系边，不删除人物。管理员只能
审核本支范围内的写入/绑定申请和直接写入；撤销最后一个授权后自动
降为普通成员。邀请码创建仍仅限 owner。手机号验证码登录已接入华为云消息&短信
（MSGSMS）SDK；需要配置应用 app_key/app_secret、通道号、签名和验证码模板，未配置时
返回 `SMS_UNAVAILABLE`。照片上传、刷新令牌和登录限流尚未实现。
扫码登录通过 `GEOIP_ENABLED` / `GEOIP_LOOKUP_URL` 配置 IP 归属地查询；生产 Nginx
必须透传 `X-Real-IP`，服务端只对 loopback/私网来源信任该代理头。
契约见 [`packages/api-contracts/openapi.yaml`](../packages/api-contracts/openapi.yaml)，
数据模型说明见 [`docs/backend/data-model.md`](../docs/backend/data-model.md)。

## 演示数据

迁移后执行一次：

```powershell
$env:DATABASE_DSN = "familytree:change-me@tcp(127.0.0.1:3306)/familytree?parseTime=true&loc=UTC&charset=utf8mb4&collation=utf8mb4_0900_ai_ci"
go run ./cmd/seed
```

演示账号：`linglei / Demo#2026`（仅本地演示，上线前必须移除或改密）。
种子会写入 1 个家族、5 个家支、15 个人物和对应关系；重复执行会检测并跳过。

## 本地运行（不用 Docker）

要求 Go 1.25+ 和本机 MySQL 8.4 LTS（MySQL 8.0.35 也已验证兼容）。

先创建数据库和应用账号：

```sql
CREATE DATABASE familytree CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER 'familytree'@'%' IDENTIFIED BY 'change-me';
GRANT ALL PRIVILEGES ON familytree.* TO 'familytree'@'%';
```

迁移会创建触发器和检查约束。如果 MySQL 开启了 binary logging，迁移账号需要
`SUPER`（或服务端设置 `log_bin_trust_function_creators=1`）；运行 API 的账号不需要
这个权限。生产建议单独使用受控迁移账号。

Windows PowerShell：

```powershell
$env:DATABASE_DSN = "familytree:change-me@tcp(127.0.0.1:3306)/familytree?parseTime=true&loc=UTC&charset=utf8mb4&collation=utf8mb4_0900_ai_ci"
go run ./cmd/migrate up
go run ./cmd/api
```

Docker Compose 是可选方案；`compose.yaml` 已切到 MySQL 8.4，并在开发环境关闭
binary log，方便受限账号执行迁移。

## 检查

```bash
gofmt -w cmd internal
go vet ./...
go test ./...
```

带 MySQL 约束测试：

```powershell
$env:TEST_DATABASE_DSN = "familytree:change-me@tcp(127.0.0.1:3306)/family_tree_test?parseTime=true&loc=UTC&charset=utf8mb4&collation=utf8mb4_0900_ai_ci"
go test -race ./...
```

集成测试只在设置 `TEST_DATABASE_DSN` 时运行；目标数据库需先迁移，并且必须是可丢弃的
测试库（测试会留下测试数据）。

## 设计约束

- 所有业务表带 `family_id`，跨家族关系由复合外键在数据库层拒绝。
- MySQL 没有部分唯一索引，使用生成列 + 唯一索引实现“一个活跃 owner / 一个活跃父/母 / 一个活跃账户人物”。
- 父母子女关系有自环、重复和顺序环路触发器；并发写关系时，业务层仍需在事务内串行化同族写入。
- 人物生卒日期使用年/月/日分量 + 公历/农历 + 闰月 + 原文；完整日期校验由业务层补齐。
- `edit_requests` 与正式写入必须在同一事务中完成；审计日志只追加。
- 生产必须 TLS 连接 MySQL、迁移账号与运行账号分离、每日全量备份 + binlog 归档。
- 不把 `DATABASE_DSN` 写入日志；不提交 `.env`。
