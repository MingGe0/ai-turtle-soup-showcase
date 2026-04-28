# AI 海龟汤 —— 技术设计文档

> **文档版本**：V1.1-WEB-TECH
> **最后更新**：2026-03-24

---

## 一、技术栈

### 1.1 当前技术选型

| 层级 | 技术选型 | 说明 |
|------|----------|------|
| 前端框架 | React + TypeScript | 组件化开发，类型安全 |
| 样式方案 | Tailwind CSS 或 Vanilla CSS | 快速迭代，响应式设计 |
| 后端框架 | Node.js + Express | 轻量灵活，与前端技术栈统一 |
| AI 模型 | DeepSeek | 中文理解能力强，成本可控，作为当前默认方案 |
| 部署平台 | Vercel（前端）+ Railway/Render（后端） | 快速部署，自动扩缩容 |
| 数据存储 | JSON 文件 / SQLite（V1） | V1 轻量存储题卡和会话，后续可迁移至 PostgreSQL |

### 1.2 技术架构概览

```mermaid
graph LR
    subgraph "前端 (Client)"
        A["React + TypeScript"]
        B["桌面端优先响应式（兼容移动端）"]
    end
    subgraph "后端 (Server)"
        C["Node.js + Express"]
        D["会话管理"]
        E["题卡存储"]
    end
    subgraph "AI 服务"
        F["大模型 API\n（DeepSeek/Claude）"]
    end
    A <--> C
    C --> D
    C --> E
    C --> F
```

### 1.3 AI API 选择

当前默认选择 **DeepSeek** 作为首个接入模型，原因：

- 中文理解能力强
- 成本更适合练习项目
- 任务并非长链复杂推理，它是高频、短回合、多轮、受规则约束的主持式对话

---

## 二、项目结构

> 项目结构按当前实现规划整理，同时保留所需的前后端划分。

```text
src/
  components/
    GameCard.tsx
    ChatBox.tsx
    Message.tsx
    StoryReveal.tsx
    ReviewNotebook.tsx
  pages/
    Home.tsx
    Game.tsx
    Result.tsx
  data/
    stories.ts
  services/
    api.ts
  types/
    game.ts
  App.tsx
  main.tsx

server/
  index.ts
```

结构说明：

- `components/`：可复用界面组件
- `pages/`：页面级容器，覆盖首页、对局页、结果页
- `data/`：题卡和示例故事数据
- `services/`：前后端通信与 AI 请求封装
- `types/`：前后端共享的核心数据类型定义
- `server/`：后端接口与 AI 转发逻辑

类型同步约定：

- `types/` 目录作为前后端公共依赖，保持核心业务类型同步
- 前后端共享 `CaseCard`、`ChatMessage` 等类型定义，避免重复维护
- 如后端需要运行时校验，可在共享类型基础上补充对应校验逻辑

---

## 三、数据模型

### 3.1 CaseCard（核心题卡模型）

```typescript
interface CaseCard {
  caseId: string;
  title: string;
  difficulty: 'easy' | 'medium' | 'hard';
  tags: string[];
  estimatedMinutes: number;
  tone: string;
  surface: string;
  solution: string;
  facts: string[];
  allowedAnswers: string[];
  hintLevels: string[];
}
```

说明：

- 前后端交互、存储和状态管理统一使用英文字段：`easy | medium | hard`
- 前端展示给用户时，再映射为“入门 / 标准 / 进阶”

### 3.2 Message（基础消息）

```typescript
interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}
```

### 3.3 GameState（前端状态）

```typescript
interface GameState {
  currentCase: CaseCard | null;   // 当前题卡
  sessionId: string | null;       // 会话 ID
  chatMessages: ChatMessage[];    // 聊天历史
  hintLevel: number;              // 当前提示等级 (0-3)
  gameStatus: 'idle' | 'playing' | 'solved' | 'revealed';
  inputMode: 'question' | 'guess'; // 当前输入模式
}
```

### 3.4 ChatMessage（扩展消息）

```typescript
interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  type: 'question' | 'guess' | 'hint_request' | 'answer' | 'hint' | 'guide';
  timestamp: number;
}
```

---

## 四、核心流程

### 4.1 用户核心流程

```mermaid
flowchart TD
    START["用户访问首页"] --> VISIT{首次访问?}
    VISIT -->|是| GUIDE["进入新手引导示例局"]
    VISIT -->|否| CHOOSE["选择/随机题目"]
    GUIDE --> LEARN["体验完整流程"]
    LEARN --> CHOOSE
    CHOOSE --> GAME["进入对局页,展示汤面"]
    GAME --> ASK["用户提问/猜答案/要提示"]
    ASK --> AI["AI 分类输入并回复"]
    AI --> CHECK{推理是否成功?}
    CHECK -->|未成功| ASK
    CHECK -->|猜对| WIN["结算页:恭喜推理成功!"]
    CHECK -->|主动揭晓| REVEAL["结算页:揭晓真相"]
    WIN --> NEXT["推荐下一题/随机/返回题单"]
    REVEAL --> NEXT
    NEXT --> CHOOSE
```

### 4.2 最小 API 接口设计

| 接口 | 方法 | 描述 | 请求参数 | 返回字段 |
|------|------|------|----------|----------|
| `/api/cases` | GET | 获取精选题单列表 | `?difficulty=easy` | `[{caseId, title, difficulty, tags, estimatedMinutes}]` |
| `/api/game/start` | POST | 开始一局新游戏 | `{caseId}` | `{sessionId, surface, title, difficulty}` |
| `/api/game/message` | POST | 发送用户消息（提问/猜答案/要提示） | `{sessionId, message, type: question|guess|hint_request}` | `{reply, replyType, hintLevel, gameStatus}` |
| `/api/game/reveal` | POST | 公布答案/结束游戏 | `{sessionId}` | `{solution, summary, keyPoints, recommendNext}` |

### 4.3 接口错误与降级策略

| 场景 | 后端处理 | 前端反馈 |
|------|----------|----------|
| 题卡不存在 | 返回 404 或业务错误码 | 提示“题目不存在或已下线”，返回题单页 |
| sessionId 无效 | 返回 400 或业务错误码 | 提示“当前对局已失效”，建议重新开始 |
| AI 超时 | 返回可识别错误状态 | 提示“AI 回复超时，请稍后重试” |
| AI 返回不合规 | 后端进行格式兜底或返回默认回复 | 前端显示友好提示，允许继续提问 |
| 服务异常 | 返回统一错误结构 | 提示“服务暂时不可用，请稍后再试” |

建议所有接口统一返回以下结构：

- 成功：`{ success: true, data: ... }`
- 失败：`{ success: false, errorCode, message }`

### 4.4 状态持久化策略

V1 采用轻量状态持久化方案：

- 使用 `localStorage` 保存是否完成新手引导
- 使用 `localStorage` 保存最近一次未结束对局的基础信息
- 不做跨设备同步
- 不做登录态绑定

---

## 五、AI Prompt 设计

> 本项目不采用单一自由 Prompt，而采用“结构化题卡 + 输入分类 + 回复规则”的组合式 Prompt 方案。以下内容直接承接源 PRD 中的 AI 主持机制设计。

### 5.1 结构化题卡

不让模型"纯即兴主持"，采用**"结构化题卡 + AI 表达"**的模式。每道题维护一份结构化题卡：

```json
{
  "caseId": "case_001",
  "title": "最后的晚餐",
  "surface": "一个男人在餐厅点了一份海龟汤，喝了一口后就自杀了。为什么？",
  "solution": "男人曾在海难中被困荒岛，同伴告诉他吃的是海龟肉...",
  "facts": [
    "男人曾经历过海难",
    "海难中有同伴死亡",
    "荒岛上同伴给他吃的并非海龟肉",
    "喝到真正的海龟汤后他意识到了真相"
  ],
  "allowedAnswers": [
    "男人意识到荒岛上吃的是人肉"
  ],
  "hintLevels": [
    "L1：这和男人过去的一段经历有关",
    "L2：男人曾在极端环境下生存过",
    "L3：他在荒岛上吃的东西不是他以为的那样"
  ],
  "tone": "轻悬疑",
  "difficulty": "入门",
  "tags": ["经典", "情感"],
  "estimatedMinutes": 5
}
```

### 5.2 输入分类（Intent Classification）

对局时先对用户输入进行分类，再生成对应回复：

| 输入类型 | 识别规则 | AI 回复策略 |
|----------|----------|-------------|
| `question` （提问） | 用户提出 是/否 类问题 | 基于 `facts` 和 `solution` 回答"是 / 否 / 无关"，必要时补 1 句自然引导 |
| `guess` （猜答案） | 用户尝试还原真相 | 与 `allowedAnswers` 语义匹配：完全正确 → 恭喜；接近 → "接近了，差在 X"；错误 → 温和否定 + 鼓励继续 |
| `hint_request` （要提示） | 用户请求提示 | 按 `hintLevels` 顺序给出下一级提示，已到最高级则提示"已无更多提示，可继续提问或直接揭晓" |
| `invalid` （无效输入） | 无法识别为上述类型 | 引导用户改成更具体的 是/否 问法，给出示例 |

### 5.3 AI 回复规则

| 规则 | 详细说明 |
|------|----------|
| **一致性** | 同一对局内，AI 对相同或相似问题的回答必须一致，不得自相矛盾 |
| **粒度控制** | 回答仅针对所问内容，不主动泄露额外信息，不自行补充设定 |
| **引导但不剧透** | 可以说"你可以从另一个角度想想"，不能说"答案和XX有关" |
| **自动升级提示** | 连续 5+ 轮无实质推进（重复提问或都是"无关"），AI 主动建议"需要提示吗？" |
| **温度控制** | 语气保持友好、轻悬疑风格，不冷漠也不过于热情 |
| **拒绝脱轨** | 如果用户尝试聊无关话题，温和引导回游戏："这和谜题无关哦，请继续提问吧～" |

### 5.4 AI 会话上下文管理

```text
System Prompt（题卡注入）
    ↓
用户输入
    ↓
输入分类（question / guess / hint_request / invalid）
    ↓
基于题卡 + 分类规则生成回复
    ↓
追加到聊天历史
    ↓
返回给用户
```

- 每轮对话需携带完整聊天历史，确保上下文一致性
- 题卡信息作为 System Prompt 的一部分注入，用户不可见
- 模型输出前应有一层规则校验，防止泄露汤底关键词

---

## 六、测试方案

### 6.1 功能测试

| 测试项 | 预期结果 |
|--------|----------|
| 新手首次进入，不看外部说明也能完成示例题 | 示例局全流程可走通 |
| 玩家输入标准 是/否 问题时 | AI 回复稳定且不自相矛盾 |
| 玩家输入模糊或复合问题时 | AI 引导用户改成更具体的 是/否 问法 |
| 玩家直接猜答案时 | AI 能区分"正确 / 接近 / 错误"并给出对应反馈 |
| 连续多轮未推进时 | 提示逐级增强但不直接剧透 |
| 同一道题重复游玩时 | 核心事实判断保持一致 |
| 桌面与手机浏览器下 | 对局页可正常滚动、输入、查看历史消息 |
| 首发题目内容 | 均符合"轻悬疑"边界，无过度恐怖/暴力内容 |

### 6.2 性能测试

| 测试项 | 标准 |
|--------|------|
| AI 回复响应时间 | < 3 秒（P95） |
| 页面首屏加载时间 | < 2 秒 |
| LCP（最大内容绘制） | < 2.5 秒 |
| 单局最大轮次 | 支持至少 50 轮对话不卡顿 |

### 6.3 兼容性测试

| 测试项 | 覆盖范围 |
|--------|----------|
| 桌面端浏览器 | Chrome、Edge、Firefox、Safari |
| 移动端浏览器 | iOS Safari、Chrome / Android Chrome、微信内置浏览器 |
| 屏幕尺寸 | 375px - 1440px 响应式适配 |
