# AI 海龟汤

一个由 AI 主持的海龟汤推理游戏 Web 项目。玩家围绕题面持续提问，AI 以“是 / 否 / 无关”式回答推进推理，并在合适时机提供提示、揭晓答案和生成结算复盘。

## 特性

- 完整单局流程：首页选题 -> 对局提问 -> 结果复盘
- AI 主持问答，支持提示、主动揭晓、推理尝试
- 内置分级题库：入门 / 标准 / 进阶
- 支持继续上次进度
- 同时适配桌面端和移动端
- 后端提供健康检查、题库接口、对局接口和 SQLite session 持久化

## 技术栈

- 前端：React 19、React Router 7、TypeScript、Vite、Tailwind CSS 4
- 后端：Node.js、Express 5、TypeScript、SQLite
- 测试：Vitest、Testing Library、Supertest

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

```bash
cp .env.example .env.local
```

至少配置：

```env
AI_API_KEY=your_api_key
AI_API_BASE_URL=https://api.deepseek.com
AI_API_MODEL=deepseek-chat
```

### 3. 启动项目

前端：

```bash
npm run dev
```

后端：

```bash
npm run server:start
```

默认地址：

- 前端：[http://localhost:5173](http://localhost:5173)
- 后端：[http://localhost:3001](http://localhost:3001)
- 健康检查：[http://localhost:3001/api/health](http://localhost:3001/api/health)

## 常用命令

```bash
npm test
npm run build:client
npm run build:server
npm run build
```

## 项目结构

```text
src/        前端页面、组件、题库与前端服务
server/     Express 服务端、路由、AI 编排、SQLite 持久化
docs/       PRD、技术设计与部署文档
```

## 环境变量

服务端从 `.env` / `.env.local` 读取配置。常用项：

- `AI_API_KEY`
- `AI_API_BASE_URL`
- `AI_API_MODEL`
- `CORS_ORIGIN`
- `SESSION_STORE_PATH`

## 文档

- [PRD](./docs/PRD.md)
- [技术设计](./docs/TECH_DESIGN.md)
- [部署与运行说明](./docs/部署与运行说明.md)
- [作业版上线验收计划](./项目文档/作业版上线验收计划（含技能使用）.md)

## 当前范围

当前仓库重点覆盖单局海龟汤体验、题库分级、AI 主持问答、结算复盘和移动端适配。  
不包含多人房间、账号体系、排行榜和后台管理。
