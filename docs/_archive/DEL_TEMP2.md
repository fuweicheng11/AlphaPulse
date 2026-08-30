# AlphaPulse - 当前状态

## 启动前端
在终端执行：
```
cd c:\Users\ZhangZF\1\alphapulse
npm run dev
```

## 启动后端（如果需要）
```
cd c:\Users\ZhangZF\1\stock-ai
F:\Python\python.exe -m uvicorn api.main:app --host 0.0.0.0 --port 8000 --reload
```

## 识图能力：是的，可以识图
- read_media_file: 读取本地图片
- takeScreenshot: 浏览器截图
- getSelectedElement: 获取选中元素
