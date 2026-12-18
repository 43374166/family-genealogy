# Web 成员端运行截图

以下截图来自本机 Chromium（真实 Go API + MySQL 数据），
React 18 + Vite 7 + Semi Design，2026-11-04 运行。扫码登录截图连接云端
`https://family.fishdream.xyz:10443`，其余页面使用同步后的本地数据。

## 桌面端（1440 × 1000）

| 页面 | 截图 |
| --- | --- |
| 登录 | [login.png](login.png) |
| 扫码登录（云端，显示 IP 归属城市/设备/有效期） | [login-qr.png](login-qr.png) |
| 家族首页 | [home.png](home.png) |
| 族谱树（全谱） | [tree.png](tree.png) |
| 族谱树（关系网视图，力导向人物关系） | [tree-network.png](tree-network.png) |
| 族谱树（人物侧卡） | [tree-selected.png](tree-selected.png) |
| 成员查询 | [members.png](members.png) |
| 人物档案 | [person.png](person.png) |
| 家族相册 | [gallery.png](gallery.png) |
| 家族故事 | [stories.png](stories.png) |
| 故事阅读页 | [story-detail.png](story-detail.png) |
| 消息 | [messages.png](messages.png) |
| 审核中心 | [requests.png](requests.png) |
| 申请详情（含通过/拒绝） | [request-detail.png](request-detail.png) |
| 我的 | [profile.png](profile.png) |
| 家族管理 | [family.png](family.png) |
| 普通成员首页 | [home-member.png](home-member.png) |
| 谱书书写（Three.js 3D 线装书，左右双页均可写） | [books-writing-3d.png](books-writing-3d.png) |
| 封面设计库（独立设计，支持导入/导出 PNG） | [books-cover-library.png](books-cover-library.png) |
| 页内设计库（独立边框/花纹方案） | [books-page-design.png](books-page-design.png) |
| 创建谱书（选择封面、排版、页内设计） | [books-create-designs.png](books-create-designs.png) |
| 谱书书写（翻篇中，当前页文字随纸页翻动） | [books-writing-3d-turn.png](books-writing-3d-turn.png) |
| 谱书书写（滚轮放大局部至 168%） | [books-writing-3d-zoom.png](books-writing-3d-zoom.png) |

## 移动端（390 × 844）

| 页面 | 截图 |
| --- | --- |
| 家族首页 | [home-mobile.png](home-mobile.png) |
| 扫码登录（移动视口） | [login-qr-mobile.png](login-qr-mobile.png) |
| 族谱树（聚焦中段世代，可拖动） | [tree-mobile.png](tree-mobile.png) |
| 导航抽屉 | [drawer-mobile.png](drawer-mobile.png) |

## 说明

- 照片上传需要服务端配置私有 OBS，本地演示环境未配置，因此相册展示空状态；
  页面的上传、选人、灯箱与错误提示均已实现并走真实接口。
- 演示数据包含 15 位成员、4 篇家族故事、待审核/已通过资料申请与站内通知。
- 云端数据库已拉取并恢复到本地，云端生产数据与本地计数一致（2 用户 / 26 人物 /
  1 故事 / 2 照片，迁移版本 22）。
- 扫码登录页展示请求 IP 归属城市「北京」、Chrome / Windows 设备、IPv6 地址与
  2 分钟倒计时；手机端确认后才签发会话。文档截图中的 IPv6 已脱敏，实际界面显示完整地址。
- 桌面端为完整页面截图，移动端为真实视口截图（不拼接滚动长图）。
- 族谱树截图为 2026-11-03 版本；本次已扩大画布、改为滚轮缩放、人物卡双历/生肖、
  父母双线及多婚姻连线，树截图尚未重拍。
- 3D 谱书书写截图为浏览器测试登录态 + 本地示例谱书，使用真实的 Three.js/WebGL 渲染，
  用于展示左右双页可写、翻篇按钮与页数/字数状态，不包含线上账号数据；翻篇截图展示
  当前页文字随纸页翻动、另一页保持可见；第三张展示滚轮局部放大后的书写视图。
- 族谱树关系网截图为浏览器测试登录态 + 16 人示例族谱，用于展示「世代长卷 / 关系网」
  双视图切换、亲子/配偶连线和拖拽节点，不包含线上账号数据。
- 谱书设计库截图使用浏览器测试登录态 + 本地示例封面/页内设计，展示独立设计库、PNG
  导入和边框花纹；封面截图里导入的图片为项目内的示例纸张纹理，不是用户数据。
