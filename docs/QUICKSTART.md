# AlphaPulse 启动指南

## 前端启动

```bash
cd c:\Users\ZhangZF\1\alphapulse
npm install jszip @types/jszip   # 安装缺失的 jszip
npm run dev                       # 启动 Vite 开发服务器
```

前端地址: http://localhost:5173/

## 后端启动

```bash
F:\Python\python.exe -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

后端地址: http://127.0.0.1:8000

## 识图能力

✅ 支持识图！可以：
- 发送设计稿图片给我查看和实现
- 我可以用 read_media_file 读取本地图片
- 可以用 takeScreenshot 截取浏览器页面

## 项目结构

```
alphapulse/
├── src/
│   ├── api/client.ts          # API 调用封装
│   ├── components/ui/         # 通用 UI 组件
│   ├── pages/home/
│   │   ├── page.tsx           # 主页
│   │   └── components/
│   │       ├── Hero.tsx       # 首屏（电影感视频开场）
│   │       ├── Navbar.tsx     # 导航栏（含 PPT 导出）
│   │       ├── Work.tsx       # 大盘数据展示
│   │       ├── SearchWatchlist.tsx  # 自选股搜索
│   │       ├── StockDetail.tsx      # 个股详情
│   │       ├── Macro.tsx      # 宏观经济面板
│   │       └── Journal.tsx    # 研报列表
│   ├── utils/generatePptx.ts  # PPT 导出（需要 jszip）
│   └── types/api.ts           # 类型定义
```
