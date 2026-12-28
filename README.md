# 时光一角 · 照片展示墙

一面会往下长的软木板：把照片随手挂上去，点开就是照片背后的碎碎念。

纯前端单页应用，零构建依赖、零第三方运行时，数据全部保存在浏览器本地。

## 功能

- **照片墙**：拖拽换位置、右下角圆点改大小、顶部圆点旋转、点一下打开「碎碎念」
- **便签纸**：随意张贴，点开就能改字
- **添加照片**：顶栏按钮或直接把图片拖进页面，自动压缩（≤ 5MB）后存入 IndexedDB
- **背景音乐**：顶栏播放 / 暂停、静音、音量滑块；4 首 Web Audio 实时合成的小曲，设置里可切换
- **外观**：六套暖色背景主题、「减少动效」开关、可改墙名
- **撤销 / 重做**：最多 20 步（`Ctrl/⌘+Z` 撤销，`Ctrl/⌘+Shift+Z` 重做）
- **垃圾桶**：删掉的照片和便签可放回墙上或彻底删除
- **相册集**：新建相册、挑选照片、3D 翻书阅读（带纸页沙沙声）、整本导出为 ZIP（封面 + 每页 PNG）
- **导出海报**：把整面墙合成为一张 PNG 海报
- **挂件小窗**：`#widget` 独立小窗轮播展示照片
- **作品导览**：右下角浮窗，一键带你看遍各功能
- **PWA**：manifest + Service Worker，可离线访问、可安装到桌面

## 运行

需要浏览器；本地静态服务只需要 Node.js（仅用内置模块，没有任何 npm 依赖）：

- **Windows 一键启动**：双击 `启动.bat`，自动用本机 Node 在 `http://127.0.0.1:5177/` 起服务并打开默认浏览器，关闭黑色窗口即停止服务
- **命令行启动**：

```bash
npm start              # 等价于 node server.js，默认 http://localhost:5173
PORT=8080 npm start    # 自定义端口（cmd：set PORT=8080 && npm start；PowerShell：$env:PORT=8080; npm start）
```

也可以直接双击 `index.html` 打开，或用任意静态文件服务器（如 `npx serve`）。
通过 http(s) 访问时会注册 Service Worker 提供离线缓存；`file://` 下除离线缓存外其余功能均正常。

## 目录结构

```
.
├── index.html          # 页面结构：顶栏、各弹层、翻书阅读器、SVG 图标库
├── css/
│   └── style.css       # 全部样式：主题变量、基础重置、组件、响应式
├── js/
│   └── app.js          # 全部逻辑：状态与持久化、渲染、交互、音乐、导出
├── images/             # 示例墙的三张照片（海边 / 窗台 / 巷口）
├── manifest.json       # PWA 清单
├── sw.js               # Service Worker（离线缓存）
├── icon.svg            # PWA 图标
├── favicon.png         # 站点图标
├── 启动.bat            # Windows 双击启动：自动起本地服务并打开浏览器
├── server.js           # 零依赖静态服务器（npm start）
└── package.json
```

## 数据存储

| 存储 | 键 | 内容 |
| --- | --- | --- |
| localStorage | `photoWall:v2` | 墙名、照片/便签列表、垃圾桶、相册、设置（背景、音量、曲目、动效） |
| IndexedDB | `photoWall` → `photos` | 用户添加的本地照片（压缩后的 JPEG Blob） |

- 旧版 `photoWall:state` 数据会在首次加载时自动迁移
- 设置面板里的「恢复示例墙」可随时重置回初始状态

## 说明

- **字体**：`Ma Shan Zheng`（手写体）与 `Noto Serif SC`（衬线体）经 Google Fonts 加载；离线或加载失败时自动回落到系统楷体 / 宋体
- **挂件小窗**：`http://localhost:5173/#widget`
- **快捷键**：翻书阅读器内 `←` / `→` 翻页、`Esc` 关闭；全局 `Ctrl/⌘+Z` 撤销、`Ctrl/⌘+Shift+Z` 重做
- **浏览器**：建议使用较新的 Chrome / Edge / Safari / Firefox（依赖 Pointer Events、IndexedDB、Web Audio、Canvas）
