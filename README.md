# 日语学习工作台（Japanese Learning Workbench）

面向系统化日语学习的开源学习平台。当前可运行的是第一版闭环：认知识点、做练习、记下结果、按时间复习，并用你自己的模型做讲解。

## 现在能用什么

- 工作台首页：待复习、建议新学、最近记录
- 完整清音五十音，以及首批原创 N5 词汇和语法
- 四选一练习，作答写入本地记录
- 假名描红 / 临摹，支持清空、撤销和笔迹保存
- 到期复习：先回忆，再自评
- AI 教师：Ollama 或 OpenAI 兼容接口，可测试连接、流式讲解，并生成一道受结构校验的临时题
- 学习记录导出与导入

学习记录、笔迹和模型密钥都在浏览器本地（IndexedDB）。导出文件不包含密钥。

## 本地运行

```bash
npm install
npm test
npm run dev
```

开发地址是 Vite 的本地地址。生产构建：

```bash
npm run build
npm run preview
```

GitHub Pages 构建会把站点基路径设为 `/japanese-learning-workbench/`。工作流在 `.github/workflows/pages.yml`。仓库需要打开 GitHub Actions，并把 Pages 的来源设为 GitHub Actions。

## 模型连接

- Ollama：服务地址一般是 `http://127.0.0.1:11434`。网页若打不开它，通常是浏览器的跨域或混合内容限制，需要你在运行 Ollama 的机器上允许这个网页来源。
- OpenAI 兼容接口：地址要带版本前缀，例如 `https://api.openai.com/v1`。密钥只填在设置页。

## 文档

- [项目总体方案](docs/PROJECT_PLAN.md)

## 技术方向

React、TypeScript、Vite、Tailwind CSS、React Router、Dexie / IndexedDB、Zod。部署目标是 GitHub Actions + GitHub Pages。

## 还没做

浊音和拗音、N4–N1、听力阅读、手写识别、PWA，以及任何需要把密钥放进仓库的后端。

## 重要安全原则

GitHub Pages 是静态托管环境。不得将云端 API Key 写入前端源码、仓库文件或构建产物。云端模型应由用户自行配置；浏览器访问局域网 Ollama 时还需处理 HTTPS Mixed Content、CORS 与网络可达性。
