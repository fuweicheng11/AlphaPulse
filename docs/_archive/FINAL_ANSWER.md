# 项目启动答案

## 1. 启动前端
```
cd c:\Users\ZhangZF\1\alphapulse
npm run dev
```
前端在 http://localhost:5173 启动。

## 2. 启动后端
```
cd c:\Users\ZhangZF\1\stock-ai
F:\Python\python.exe -m uvicorn api.main:app --host 0.0.0.0 --port 8000 --reload
```

## 3. 识图能力
可以识图。read_media_file 可读取分析本地图片。Browser Tools MCP 连接后可截图验证 UI。
