# 🚀 AlphaPulse 前端

> 股票 AI 趋势预测分析平台 — 高端金融终端风格

## ⚡ 快速启动

```powershell
# 1. 安装依赖（首次）
npm install

# 2. 启动开发服务器
npm run dev          # → http://localhost:5173

# 3. 构建生产版本
npm run build
```

## 🛠️ 技术栈

| 类别 | 技术 |
|------|------|
| 框架 | React 18 + TypeScript |
| 构建 | Vite 6 |
| 样式 | Tailwind CSS 3 |
| 路由 | react-router-dom v6 |
| 国际化 | react-i18next（中/英） |
| 字体 | Space Grotesk · Inter · JetBrains Mono |
| 图标 | Remix Icon 4.5 · Font Awesome 6 |
| 后端 | FastAPI (localhost:8000) |

## 📐 页面结构（单页滚动）

```
┌─────────────────────────────┐
│  Navbar    玻璃拟态导航       │
├─────────────────────────────┤
│  Hero      全屏视频背景       │
├─────────────────────────────┤
│  Dashboard 四大 AI 功能卡片    │
├─────────────────────────────┤
│  Market    搜索 + 自选股行情   │
├─────────────────────────────┤
│  StockDetail  个股深度指标     │
├─────────────────────────────┤
│  Macro     宏观数据面板        │
├─────────────────────────────┤
│  Reports   研报 + 订阅         │
└─────────────────────────────┘
```

## 📁 目录结构

```
alphapulse/
├── index.html              # 入口 HTML
├── vite.config.ts          # Vite 配置（代理 /api→8000）
├── tsconfig.json           # TypeScript 配置
├── tailwind.config.js      # Tailwind 配置
├── postcss.config.js       # PostCSS 配置
└── src/
    ├── main.tsx            # React 入口
    ├── App.tsx             # 路由 + i18n Provider
    ├── index.css           # 全局样式
    ├── vite-env.d.ts       # Vite 类型声明
    ├── pages/
    │   ├── home/
    │   │   ├── page.tsx    # 主页布局
    │   │   └── components/
    │   │       ├── Hero.tsx             # 全屏视频 Hero
    │   │       ├── Work.tsx             # AI 功能卡片
    │   │       ├── SearchWatchlist.tsx  # 搜索 + 自选股
    │   │       ├── StockDetail.tsx      # 个股指标
    │   │       ├── Macro.tsx            # 宏观数据
    │   │       ├── Journal.tsx          # 研报订阅
    │   │       └── Navbar.tsx           # 导航栏
    │   └── NotFound.tsx
    ├── mocks/stocks.ts     # 30 只模拟股票数据
    ├── i18n/               # 国际化
    └── router/             # 路由配置
```

## 🔗 API 代理

Vite 自动将 `/api/*` 请求代理到 `http://localhost:8000`。启动后端即可对接：

```powershell
cd ..\stock-ai
F:\Python\python.exe api\main.py
```

当前组件使用 `mocks/stocks.ts` 模拟数据独立运行，无需后端。
