# SIGNAGE 3D · 商业广告标识 Web3D 实景定制与物理光追平台

> 基于 **Vue 3 + TypeScript + Three.js + WebGL GPU 物理路径追踪** 的开源商业广告标识与门头实景可视化定制平台。支持中英文立体字实时挤出、图片智能抠图建模、SVG 矢量上墙、31 套真实商业街景门头库、多角度 AI 实景重绘与 4K 提案套图一键导出。

[![License: MIT](https://img.shields.io/badge/License-MIT-f0b95b.svg)](LICENSE)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-4ade80.svg)](https://chinagaofuquan-wq.github.io/signage-3d-studio/)
[![Vue 3](https://img.shields.io/badge/Vue-3.5-42b883.svg)](https://vuejs.org/)
[![Three.js](https://img.shields.io/badge/Three.js-0.171-000000.svg)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178c6.svg)](https://www.typescriptlang.org/)

**在线免费体验地址 Live Demo**：👉 [https://chinagaofuquan-wq.github.io/signage-3d-studio/](https://chinagaofuquan-wq.github.io/signage-3d-studio/)

---

## 核心特性 Highlights

### 1. 多源 3D 标识参数化建模
- **立体发光字（双独立图层）**：支持任意中英文主品牌文字 + 英文副标/宣传语实时矢量化挤出 3D（自动支持复杂汉字多层嵌套镂空），内置 25 款中英文商业字体并支持导入本地 `.ttf / .otf / .woff2` 自定义品牌字体；主标与副标均可 **60fps 独立无极缩放与上下左右平移**。
- **图片转 3D 参数建模**：上传 PNG / JPG / WebP 标志图片，自动智能抠图（自动去底 / 去白底 / 去黑底 / Alpha 通道），支持阈值、反转、平滑度、倒角圆润度与物理宽度调节，可选 **保留原图彩色灯箱（吸塑/UV 标牌）** 或 **纯轮廓套用 5 大发光工艺**。
- **SVG 矢量 Logo 导入**：直接导入 AI / Figma / CorelDRAW 转曲导出的 `.svg` 文件，60fps 无极缩放与上下左右微调，自动套用全部金属材质与发光工艺。
- **外部 3D 模型 & 户外精神堡垒**：支持导入 `.glb / .gltf / .obj` 模型（内置 Draco 解码支持），以及现代商业广场大型发光精神堡垒落地导视。

### 2. 5 大真实商业标识工艺 × 6 种拉丝金属质感
- **工艺**：背发光不锈钢字（带离墙支脚螺柱 + 真实墙面漫反射光晕）、正面无边树脂发光字、斜边精雕迷你双面字、透明亚克力柔性霓虹灯、精工实心金属立体字。
- **材质**：拉丝香槟金、拉丝不锈钢、镜面黑钛金、拉丝玫瑰金、烤漆哑光白、工业哑光黑；支持字壳厚度、离墙距离、LED 色温/任意色值、发光亮度、开灯/关灯对比与 **60fps 无极缩放**。

### 3. 31 套真实商业街景门头库 + 自定义实拍上墙
- **31 套空白招牌真实商业街景**（按 7 大业态分组 + 关键词检索）：覆盖安福路精品咖啡、法式复古烘焙、新中式茶楼、川渝火锅夜市、网红茶饮步行街、广场快闪茶咖亭、日式原木料亭居酒屋、万象城级商场室内中庭铺位、一线商圈轻奢买手店、太古里独栋旗舰馆、高奢黑石珠宝腕表旗舰、侘寂美发沙龙、医美药房诊所、高端口腔眼科医疗诊所、网红宠物洗护生活馆、潮流健身房普拉提馆、现代教培艺术书店空间、法式浪漫花店婚纱馆、工业风酒吧、砖巷精酿酒馆、赛博电竞台球夜街会所、CBD 新能源/数码展厅、汽车美容双工位、精品酒店主入口、甲级写字楼园区入口、社区沿街底商、毛坯招商空铺、三开间宽幅商超、房产金融临街商务底商、十字街角独栋深蓝底商、现代科创产业园大门楼。
- **自定义现场实拍上墙**：上传客户真实门头/墙面照片，支持交互式框选招牌区域、三轴透视贴合（Yaw / Pitch / Roll），并自动模拟日间 / 黄昏 / 夜景压暗与 3D 发光融合。
- **标识场景（实景标牌 · 标志 · 导视 + 8 款常用 3D 标牌成品模型）**：与「真实街景」同款满屏高清实景照片上墙架构，内置 **8 款常用 3D 参数化标识标牌模型**（户外落地导视立牌、圆形悬挑侧招灯箱、方形悬挑门牌侧招、双杆悬吊导视吊牌、楼层索引导视看板、四角螺钉高级门牌、外摆 A 字迎宾水牌、园区多向指路指示牌），自动同步主副标文案、字体、6 种金属材质与灯光，可叠加到任意实景底图或自定义现场实拍照片中自由缩放与三轴透视摆放。
- **纯 3D 自由环绕环境**：同时内置 8 大行业 3D 商业门头与户外商业广场精神堡垒空间（带 360° 物理天空 HDRI）。

### 4. 双引擎渲染 + 4K 提案套图 + 多角度 AI 实景工坊
- **60fps 实时编辑 + GPU 物理路径追踪**：基于 `three-gpu-pathtracer` 与 `three-mesh-bvh`，一键切换浏览器端真实物理光追（真实全局光照 GI、金属反射与景深光圈 `f/1.8 ~ f/16`）。
- **4K 商业提案套图渲染中心**：支持 1080P / 2K / 4K 单图及 5 机位套图、日夜分屏对比板、自动叠加品牌参数提案底栏并打包 ZIP 下载。
- **多角度 AI 实景渲染工坊**：支持为多个机位独立调节 3D 相机角度、时段、开关灯与摄影风格，自动生成结构锁死的中英双语提示词，支持对接 **Gemini / Nano Banana API**、OpenAI 兼容接口、本地 Stable Diffusion WebUI 及本地桥接工作流。

### 5. 门头方案库与防丢失自动草稿
- 自动保存最近编辑现场与精确 3D 相机角度，页面刷新自动恢复；
- 支持命名保存多套客户方案（自动生成 3D 封面缩略图）、一键调用、覆盖更新、以及 `.signage.json` 工程文件导入导出。

---

## 快速开始 Quick Start

### 环境要求
- Node.js >= 18.0
- 现代浏览器（支持 WebGL2，推荐 Chrome / Edge）

### 安装与启动

```bash
# 1. 克隆仓库
git clone https://github.com/chinagaofuquan-wq/signage-3d-studio.git
cd signage-3d-studio

# 2. 安装依赖
npm install

# 3. 启动本地开发服务器（默认 http://127.0.0.1:5174）
npm run dev
```

### 生产构建

```bash
npm run build
npm run preview
```

---

## 项目结构 Project Structure

```text
web3d-signage/
├── public/
│   ├── draco/                  # Three.js Draco 3D 模型解码器
│   ├── street-scenes/          # 31 套真实商业街景空白门头底图
│   └── signage-scenes/         # 标识标牌/形象墙/门楼实景底图
├── scripts/
│   └── watch-ai-bridge.mjs     # 本地 AI 渲染队列实时监听脚本（可选）
├── src/
│   ├── components/
│   │   ├── ControlPanel.vue        # 右侧可折叠定制面板（字体/缩放/工艺/街景）
│   │   ├── AiRenderModal.vue       # 多角度 AI 实景渲染工坊
│   │   ├── RenderStudioModal.vue   # 1080P/2K/4K 商业套图渲染中心
│   │   ├── SchemeManagerModal.vue  # 门头方案保存与随时调用管理库
│   │   └── PhotoRegionModal.vue    # 现场实拍招牌区交互式框选弹窗
│   ├── services/
│   │   ├── aiPrompt.ts             # 结构锁死中英双语提示词自动生成
│   │   ├── aiRender.ts             # Gemini / Nano Banana / OpenAI / SD WebUI 接口适配
│   │   └── schemeStorage.ts        # 本地磁盘 + IndexedDB 双层方案持久化
│   ├── three/
│   │   ├── SignageEngine.ts        # 实时渲染 + GPU 物理路径追踪双模式引擎
│   │   ├── SignageBuilder.ts       # 5 大标识工艺、双图层文字、图片/SVG/堡垒构建
│   │   ├── ShapeVectorizer.ts      # 文字/SVG/图片智能抠图矢量化与嵌套镂空追踪
│   │   ├── EnvironmentBuilder.ts   # 3D 门头/大堂/户外广场/实拍上墙空间
│   │   ├── StreetSceneCatalog.ts   # 31 套真实商业街景门头库配置与坐标校准
│   │   ├── SignageSceneCatalog.ts  # 标识标牌/形象墙/门楼实景底图库配置
│   │   ├── SignageModels.ts        # 8 款常用 3D 标识标牌/导视成品模型库
│   │   ├── StorefrontPresets.ts    # 8 大业态 3D 门头预设
│   │   ├── FontCatalog.ts          # 25 款商业中英文字体预设目录
│   │   ├── PbrTextures.ts          # 程序化拉丝金属/岩板/大理石/格栅 PBR 贴图
│   │   ├── PhysicalSkyHDRI.ts      # 360° 物理天空浮点 HDRI 环境光
│   │   └── RenderStudio.ts         # 多视角高分出图、日夜分屏与提案底栏合成
│   ├── types/
│   │   └── signage.ts              # 完整 TypeScript 类型定义
│   └── App.vue                     # 主舞台与悬浮控制栏
├── vite.config.ts              # Vite 配置及本地方案/AI 桥接中间件
└── package.json
```

---

## AI 实景渲染配置说明

打开界面右上角 **「AI 实景渲染」**，支持以下直连通道（API Key 仅保存在用户本地浏览器 `localStorage`，不会上传到任何第三方服务器）：
- **Gemini / Nano Banana API**：支持 `gemini-nano-banana-2.1`、`gemini-3-pro-image`、`gemini-3.1-flash-image` 等官方图像模型（支持 1K / 2K / 4K）。
- **OpenAI 兼容图像接口**：支持 `gpt-image-1` 及兼容中转服务。
- **本地 Stable Diffusion WebUI**：连接本机 `http://127.0.0.1:7860` img2img 接口实现完全离线重绘。

---

## 开源协议 License

本项目基于 [MIT License](LICENSE) 开源，欢迎自由使用、二次开发与提交 PR。
