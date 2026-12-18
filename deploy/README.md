# deploy · 部署

## 线上入口

- Web：`https://family.fishdream.xyz`
- API：`https://family.fishdream.xyz/api/v1`
- 旧客户端兼容入口：`https://family.fishdream.xyz:10443`
- 健康检查：`https://family.fishdream.xyz/healthz`、`/readyz`

## 服务器结构

- 服务器：`192.168.1.36`（`fishdream-server`）
- 前端发布目录：`/var/www/familytree-web/releases/<release>`
- 当前版本软链接：`/var/www/familytree-web/current`
- 独立运营中台源码：`apps/admin`
- 运营中台发布目录：`/var/www/familytree-admin/releases/<release>`
- 运营中台当前版本：`/var/www/familytree-admin/current`
- 后端目录：`/opt/familytree`
- 后端服务：`familytree-api.service`
- 后端内部端口：`127.0.0.1:8080`
- Nginx 标准入口：`443`
- Nginx 旧入口：`10443`

标准 HTTPS 的站点配置见 `nginx/family-web.conf`。

## 前端升级

```powershell
cd apps\web
pnpm typecheck
pnpm test
pnpm build
```

把 `apps/web/dist` 上传到新的
`/var/www/familytree-web/releases/<release>`，验证 `index.html` 后，将
`/var/www/familytree-web/current` 原子切换到新版本并执行 `systemctl reload nginx`。
升级前保留 Nginx 配置备份和上一版前端目录，便于回滚。

## 运营中台升级

运营中台是与成员端分开的 Vite 项目：

```powershell
cd apps\admin
npm install
npm run typecheck
npm run build
```

将 `apps/admin/dist` 发布到 `/var/www/familytree-admin/releases/<release>`，再原子
切换 `/var/www/familytree-admin/current`。Nginx 直接读取该目录作为 `/admin/` 入口，
成员端和运营中台可以独立发布；`/admin/assets/` 长缓存，`/admin/` 本身禁止缓存。

`deploy/familytree-backup` 会同时写入 `/var/lib/familytree/backup-status.json`，
供运营后台监控最近一次备份的成功/失败、时间、文件大小和过期状态。安装脚本后应
执行一次 `systemctl start familytree-backup.service` 生成状态文件。

## 家族会员支付

线上账单页：`https://family.fishdream.xyz/billing`

- 当前测试阶段在 `/etc/familytree/api.env` 使用 `PAYMENT_PROVIDER=mock`；
  下单不会真实扣款，但会实际开通家族权益。
- 切换真实支付时改为 `PAYMENT_PROVIDER=external`，并配置收银台 URL 模板、
  HMAC 回调密钥和公开域名。
- 使用线下转账时可改为 `PAYMENT_PROVIDER=manual`，再通过管理接口确认到账。
- 支付关闭使用 `PAYMENT_PROVIDER=disabled`，API 默认值也是关闭。
- 会员运营后台：`https://family.fishdream.xyz/admin/`，源码在独立项目
  `apps/admin`。后台要求先登录运营账号，再输入 `/etc/familytree/api.env` 中的
  `BILLING_ADMIN_TOKEN`。账号会话和令牌都只保存在当前浏览器会话，具有调整套餐、
  确认订单和退款能力，不应发给普通用户。

完整变量和外部网关回调协议见 `server/.env.example` 与 `server/README.md`。

## Flutter APK

- 最新版入口：`https://family.fishdream.xyz/downloads/familytree-latest.apk`
- 指定版本：`https://family.fishdream.xyz/downloads/familytree-0.48.0.apk`
- ARM64 精简包：`https://family.fishdream.xyz/downloads/familytree-0.48.0-arm64.apk`

APK 与 `.sha256` 文件保存在 `/opt/familytree/downloads/`。发布新版本时先上传新的
版本化 APK，验证哈希后再把 `familytree-latest.apk` 软链接切换到新版本。
