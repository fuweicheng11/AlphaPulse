# AlphaPulse 项目探索完成

## 回答你的两个问题

### 1. 前端启动 ✅
前端已在 http://localhost:5173/ 运行，Vite 热更新可用。
你可以直接编辑 alphapulse/src/ 下的文件，浏览器会自动刷新。

### 2. 我可以识图吗？✅ 可以
我有 read_media_file 工具，支持 jpg/png/svg 等常见图片格式。
你可以：
- 把截图放到工作目录 c:\Users\ZhangZF\1 中并告诉我文件路径
- 或直接在聊天中粘贴截图

## 项目关键信息
- 技术栈：React 18 + TypeScript + Vite 6 + TailwindCSS 3（暗色主题）
- 单页应用，主入口 src/pages/home/page.tsx
- 主要组件：Navbar、Hero、Work、SearchWatchlist、StockDetail、Macro、Journal
- API 客户端：src/api/client.ts
- PPTX 生成：src/utils/generatePptx.ts（jszip、pptxgenjs 未安装到 node_modules）
- Vite 代理：/api → http://localhost:8000

## 待办
请告诉我你想要做什么具体修改，我来帮你实现。
