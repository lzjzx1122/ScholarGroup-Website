# ScholarGroup-Website

面向高校科研团队 / 研究组的全栈官网与内容管理平台，基于 **Next.js 15 (App Router) + TypeScript + PostgreSQL + Prisma + Better Auth + Tailwind CSS + Tiptap + Caddy** 构建，支持 Docker Compose 一键部署。

## 核心能力

- **学术风前台门户**
  - **首页与动态人像墙**：支持自定义研究组名称、英文名、Logo 与网页标题；在研成员头像自动抠图并在首页藏青色 Banner 右侧多排淡入淡出循环展示（毕业校友自动排除）。
  - **团队成员目录与个人主页**：指导教师支持后台手动排序，博士生/硕士生/校友支持按入学年份（`xxxx级`）升序/降序排列；个人主页自动聚合关联论文。
  - **论文库与在线 PDF 阅读**：支持按年份、CCF 等级、类别、基金号及关键词检索，一键复制 BibTeX，内嵌 PDF 阅读与下载（支持 HTTP Range 分片加载）；论文详情页展示作者及所属单位、发表日期、会议日期/地点/国家、卷期页码与资助基金号。
  - **新闻动态**：支持自定义发布日期、置顶与富文本图文展示。

- **多角色管理后台（`/admin`）**
  - **管理员 (`ADMIN`)**：直发与审核队列（通过/退回并附意见）、批量邮箱邀请成员、管理员手动重置密码（生成一次性 24 小时重置链接）、调整成员权限与分组排序、配置 SMTP 发信与阿里云 Aidge 智能抠图。
  - **普通成员 (`MEMBER`)**：首次登录强制完善个人资料，支持自助维护头像/简介/密码、认领或取消关联已有论文、提交论文与新闻草稿。

- **智能化效率工具**
  - **论文多源解析与查重**：支持粘贴 BibTeX、输入 DOI（Crossref）或 arXiv ID、上传论文 PDF 自动提取元数据与致谢基金号、自动转换顶会/顶刊简称并模糊匹配研究组成员，内置重复提交拦截。
  - **双引擎头像人像抠图**：优先调用阿里云 Aidge 智能抠图（`ImageMatting`，支持 API Key Bearer Token 与 RAM AccessKey 两种鉴权），未配置或异常时自动回退至浏览器本地 `@imgly/background-removal` 引擎，并支持手动上传透明 PNG。

## 快速部署（Docker Compose）

```bash
git clone https://github.com/lzjzx1122/ScholarGroup-Website.git
cd ScholarGroup-Website

cp .env.example .env
# 编辑 .env，填写强随机 POSTGRES_PASSWORD、BETTER_AUTH_SECRET、ADMIN_PASSWORD
# 并将 BETTER_AUTH_URL 与 NEXT_PUBLIC_SITE_URL 改为你的站点访问地址（如 http://<YOUR_SERVER_IP> 或 https://lab.example.com）

# 创建持久化目录并赋权给容器内 nextjs 用户 (uid 1001)
mkdir -p /data/cicg-web/uploads/papers /data/cicg-web/uploads/avatars /data/cicg-web/uploads/news /data/cicg-web/uploads/brand /data/cicg-web/postgres /data/cicg-web/imgly
chown -R 1001:1001 /data/cicg-web/uploads

docker compose up -d --build

# 推送数据库表结构并初始化管理员账号与示例数据
docker compose exec web prisma db push --skip-generate
docker compose exec web node ./prisma/seed.mjs
```

> **启用 HTTPS**：将 `.env` 中的 `SITE_ADDRESS` 改为已解析到本机的域名（如 `lab.example.com`），并同步更新 `BETTER_AUTH_URL` 和 `NEXT_PUBLIC_SITE_URL` 为 `https://lab.example.com`，重新执行 `docker compose up -d`，Caddy 会自动申请与续期 TLS 证书。

## 后台可选集成配置（`/admin/settings`）

- **SMTP 邮件服务**：配置后支持批量向新成员发送注册邀请邮件。
- **阿里云 Aidge 智能抠图**：在阿里云开通「电商经营助手（Aidge）」按量付费服务并填入 Aidge API Key 后，上传头像与重新抠图会自动使用云端 `ImageMatting` 透明底抠图（支持后台一键端到端连通性测试）。

## 数据备份

所有业务数据均持久化于 `.env` 中 `DATA_DIR` 指定目录（默认 `/data/cicg-web`）：

```bash
# 备份 PostgreSQL 数据库
docker exec cicg-postgres pg_dump -U cicg cicg_web > backup_$(date +%F).sql

# 备份上传的 PDF、头像与图片资源
tar -czf uploads_$(date +%F).tar.gz /data/cicg-web/uploads
```
