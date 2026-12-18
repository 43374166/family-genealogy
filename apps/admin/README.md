# 家族族谱 · 运营管理平台

本项目完整复制自 `D:\FishDreams\md2card`，保留其 Semi Design Layout、侧边栏、
顶部导航、多布局模式、主题切换、偏好设置抽屉、路由进度、通知样式、通用组件和
工程目录。登录、菜单、路由和业务页面替换为家族族谱运营业务。

## 业务功能

- 运营总览、14 天趋势和告警。
- 家族、用户、订单、待办和审计管理。
- 系统监控：请求、延迟、数据库、内存、磁盘、Nginx 与备份。
- 账号密码 + `BILLING_ADMIN_TOKEN` 双重验证。

## 开发

```powershell
cd apps\admin
npm install
npm run typecheck
npm run dev
```

开发地址为 `http://localhost:8888/admin/`。`/api` 默认代理到
`https://family.fishdream.xyz`，可通过 `VITE_PROXY_TARGET` 覆盖。

## 构建

```powershell
npm run build
```

生产构建使用 `/admin/` 作为静态资源基础路径，发布目录约定见
`deploy/README.md`。
