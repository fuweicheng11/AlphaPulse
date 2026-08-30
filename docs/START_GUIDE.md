# AlphaPulse 启动指南

## 前端启动
在终端中运行：
```bash
cd c:\Users\ZhangZF\1\alphapulse
npm run dev
```
Vite 开发服务器将在 http://localhost:5173 启动，已配置代理将 /api 请求转发到后端 8000 端口。

## 后端启动（如果需要）
```bash
cd c:\Users\ZhangZF\1\stock-ai
F:\Python\python.exe -m uvicorn api.main:app --host 0.0.0.0 --port 8000 --reload
```

## 关于识图能力
**可以识图。** 我的工具包括：
- `read_media_file` — 读取本地图片文件（返回 base64 + MIME 类型）
- `read_text_file` — 读取文件内容
- `search_files` — 搜索文件

当你连接 Browser Tools MCP 后，我还可以：
- `takeScreenshot` — 截取浏览器页面截图
- `getSelectedElement` — 获取选中的 DOM 元素
- `runAccessibilityAudit` — 运行无障碍审计

你可以让我分析截图中的 UI 布局、颜色、文字等。
