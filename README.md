# 🚀🚀🚀研途 · 科研工作者的本地科研助理🚀🚀🚀

> 一个完全运行在本地 Windows 桌面上的个人科研工作台：每日 SCI 精选、Zotero 式文献库、任务与项目、行业资讯、全球新闻、桌面宠物与 AI 问答。

[下载仓库 ZIP](https://github.com/davidw369/yantu-research-desk/archive/refs/heads/main.zip) · [功能截图](#界面预览) · [快速开始](#快速开始) · [常见问题](#常见问题)

> 本仓库**不包含任何 API 密钥**。AI 搜索需要用户自行填写 DeepSeek Key，密钥只保存在本机，不随源码上传。

---

## 功能总览

### 1. 今日概览
一屏展示今日精选文献、任务完成度、进行中项目、专注时长与资讯速览，并支持一键生成每日简报。

![今日概览](docs/screenshots/01-overview.svg)

### 2. 每日精选：SCI 期刊实时检索
- 输入中文或英文关键词，中文会自动英译后检索 OpenAlex。
- 支持「一年内 / 三年内 / 五年内 / 不限年份」与「被引最多 / 最新发表 / 相关度优先」排序。
- 每篇论文标注**期刊名称、JCR 分区、影响因子、收录库、学科**，并显示本地计算的**相关度百分比**与命中词。
- 支持一键翻译摘要、加入文献库、标记已读、换一批、AI 速读。

![每日精选](docs/screenshots/02-daily-picks.svg)

### 3. 我的文献（Zotero 式）
- 馆藏分类、标签、星级、阅读笔记、状态管理。
- 支持扫描整个文献文件夹批量导入 PDF，同名 `.json` / `.bib` / `.ris` 旁文件自动补题录。
- 支持 BibTeX / RIS 导入导出、DOI 检索、PDF 打开与内置阅读。
- 与 Zotero 通过 BibTeX / RIS 互通。

![我的文献](docs/screenshots/03-library.svg)

### 4. 每日任务与项目进度
- 任务支持优先级、备注、预计时长、完成状态，可为任务直接开启 25 分钟专注。
- 项目支持里程碑、进度自动回写、截止日期、状态与标签。

![每日任务](docs/screenshots/04-tasks.svg)

![项目进度](docs/screenshots/05-projects.svg)

### 5. 行业资讯与全球新闻（带图片）
- 行业资讯：输入关键词实时检索 Google 新闻，支持收藏与「只看收藏」。
- 全球新闻：按**政治 / 经济 / 军事 / 体育**四个板块展示热门资讯，同样支持收藏。
- 新闻缩略图自动缓存到本机 `images` 目录，断网后仍可查看已缓存图片。

![行业资讯](docs/screenshots/06-industry.svg)

![全球新闻](docs/screenshots/07-world-news.svg)

### 6. 科研小憩与桌面宠物
- 番茄钟、呼吸引导、灵感问题、名言。
- 一只**白色小绵羊**桌面宠物：可拖到桌面独立显示，透明无边框，能投喂、陪伴、打卡。
- 每日提醒默认包含吃饭 12:00、休息 15:30、锻炼 20:00，可自行增删；打卡只能在设定时间**前后 30 分钟**内完成。
- 打卡、投喂、陪伴获得经验，绵羊逐渐成长进化（小羊羔 → 学术导师羊），并配有不同的小配饰。
- 「隐藏文字」按钮可让桌面上只剩绵羊本体。

![科研小憩](docs/screenshots/08-break.svg)

![桌面宠物](docs/screenshots/11-desktop-pet.svg)

### 7. AI 搜索（DeepSeek）
- 侧栏「AI 搜索」或顶栏按钮进入，支持多轮对话与新建对话。
- 每个问题会自动在「项目进度」中生成同名项目与里程碑，便于追踪提问线索。
- 对话记录保存在本机 `data.json`，不上传。

![AI 搜索](docs/screenshots/09-ai-search.svg)

### 8. 设置与个性化
- 研究方向、每日精选篇数、时间范围、排序、IF 门槛、自动翻译。
- 6 套界面配色：浅色（靛蓝 / 青绿 / 暖橙 / 玫瑰）与深色（午夜 / 森野），即时生效并同步到宠物窗口。
- DeepSeek Key 输入框：**留空即不配置**，填写后只写入本机 `data.json`。

![设置](docs/screenshots/10-settings.svg)

---

## 快速开始

### 方式 A：直接下载 Release 中的 Windows 便携版（推荐）

1. 打开仓库的 **Releases** 页面。
2. 下载 `yantu-portable.zip` 并解压。
3. 双击 `yantu.exe` 即可运行，无需安装、无需登录。

首次把仓库推送到 GitHub 后，内置的 GitHub Actions 工作流会自动构建便携版，并创建/更新 `v1.0.0` Release，把 `yantu-portable.zip` 作为下载附件。通常几分钟内即可在 Releases 页面看到它；也可以在工作流页面手动触发 `Run workflow` 重新构建。

### 方式 B：下载仓库 ZIP 后从源码运行

需要 Windows 10/11 与 Node.js 20+。

```bat
:: 解压仓库后，在仓库根目录双击
setup.bat
```

脚本会安装依赖并启动桌面应用。也可以手动执行：

```bat
cd app
npm install
npm start
```

### 方式 C：自行构建便携版

```bat
scripts\build-portable.bat
```

构建完成后会在仓库根目录生成 `yantu-portable.zip`，里面是可以直接运行的 `yantu.exe`。

---

## 数据与隐私

| 内容 | 位置 |
| --- | --- |
| 全部业务数据 | `%APPDATA%/yantu-local/data.json` |
| PDF 附件 | `%APPDATA%/yantu-local/papers/` |
| 新闻缩略图 | `%APPDATA%/yantu-local/images/` |
| DeepSeek Key | 仅写入本机 `data.json` 的 `deepseek_api_key` 字段，或通过环境变量 `YANTU_DEEPSEEK_KEY` 提供 |

- 文献、任务、项目、资讯、对话、宠物养成数据全部保存在本机，不需要账号，不上传。
- 仓库源码中的 API Key 字段为空；请勿在 Issue、截图或提交中包含真实 Key。
- 如需清除密钥：打开「偏好设置 → AI 搜索密钥」，清空输入框并点「保存密钥」。
- 侧栏「打开数据目录」可快速定位上述文件。

### 在线数据来源

| 功能 | 来源 |
| --- | --- |
| SCI 论文检索 | [OpenAlex API](https://openalex.org/) |
| 期刊分区 / 影响因子 | 内置 JCR 2025 开放数据包（来自公开数据集，随程序本地匹配） |
| 摘要翻译 | 公共翻译服务，失败时自动回退 |
| 行业资讯 / 全球新闻 | Google 新闻 RSS / Bing 新闻 RSS |
| AI 搜索 | DeepSeek API（用户自行配置） |

需要联网才能检索文献、新闻、翻译摘要和调用 AI；已缓存的数据、PDF 与图片在离线时仍可阅读。

---

## 项目结构

```text
.
├── app/                       # Electron 应用源码
│   ├── main.js                # 主进程：数据读写、RSS、图片缓存、宠物窗口、API 代理
│   ├── preload.js             # 渲染进程安全桥接
│   ├── renderer.js            # 全部页面逻辑与交互
│   ├── index.html             # 主窗口结构
│   ├── styles.css             # 主题变量与响应式样式
│   ├── pet.html               # 透明桌面宠物窗口
│   ├── pet-preload.js         # 宠物窗口桥接
│   └── impact_factor_jcr.tsv.gz  # 由下载脚本获取，不入库
├── docs/screenshots/          # 本文档中的界面截图（SVG 封装）
├── scripts/
│   ├── download-data.ps1      # 下载 JCR 数据包
│   ├── build-portable.ps1     # 构建免安装便携版
│   └── build-portable.bat     # Windows 一键入口
├── .github/workflows/
│   └── release.yml            # 推送 main 后自动构建便携版并发布 Release
├── setup.bat                  # 下载源码后一键启动
├── publish-to-github.bat      # 将本目录一键推送到 GitHub（首次需登录）
└── README.md
```

---

## 常见问题

**Q：为什么便携版没有安装包？**  
A：NSIS 安装包在当前环境需要符号链接权限，因此优先提供免安装的便携目录；解压即用，功能完全一致。

**Q：AI 搜索提示未配置密钥？**  
A：打开「偏好设置 → AI 搜索密钥」填写 DeepSeek Key 并保存；或在启动前设置环境变量 `YANTU_DEEPSEEK_KEY`。仓库不会携带密钥。

**Q：论文检索结果不相关？**  
A：在「每日精选」输入框使用更具体的关键词（例如 `graph neural network` 或 `钙钛矿 太阳能电池`），并把排序切到「相关度优先」；程序会按关键词逐篇校验标题与摘要。

**Q：新闻没有图片？**  
A：部分来源本身不提供缩略图，此时会显示地球占位图。缓存目录中的已有图片不会因断网丢失。

**Q：忘记打卡时间？**  
A：打卡按钮只在设定时间前后 30 分钟内可用，按钮上会显示「提前 X 分钟」或「已超时 X 分钟」；撤销打卡不受时间限制。

---

## 许可与致谢

本项目代码以 MIT 许可证发布，见 [LICENSE](LICENSE)。

感谢 OpenAlex、JCR 开放数据项目、DeepSeek 以及各新闻 RSS 提供方。影响因子与分区数据内置于程序中，仅用于本地展示与筛选，具体投稿时请以期刊官方与最新 JCR 数据为准。
