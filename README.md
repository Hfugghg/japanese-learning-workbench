# 日语学习工作台（Japanese Learning Workbench）

面向系统化日语学习的开源学习平台，目标覆盖零基础至 JLPT N1，并结合结构化课程、主动练习、间隔复习与 AI 辅助教学。

## 项目状态

当前阶段：**规划与技术方案整理**。本仓库先沉淀产品方案、课程结构、技术架构和实施路线；后续按阶段逐步交付可运行功能。

## 核心方向

- **完整课程体系**：从假名入门到 N1，按学习阶段与知识领域双维度组织。
- **AI 辅助教学**：同时支持 Ollama 本地模型和云端 OpenAI-compatible API。
- **手写练习**：面向 iPad / Apple Pencil，支持描红、临摹、默写与笔迹反馈。
- **智能复习**：基于掌握程度安排复习，并保留学习记录。
- **工作台体验**：专业、清晰、模块化的 Workbench 风格界面。
- **静态部署优先**：以 GitHub Pages 为首选部署目标，支持 PWA 与离线能力逐步增强。

## 文档

- [项目总体方案](docs/PROJECT_PLAN.md)

## 技术方向

React、TypeScript、Vite、Tailwind CSS、React Router、Dexie / IndexedDB、Zod、Canvas、PWA、GitHub Actions。

## 重要安全原则

GitHub Pages 是静态托管环境。不得将云端 API Key 写入前端源码、仓库文件或构建产物。云端模型应由用户自行配置安全的代理服务，或仅在本地开发环境中使用；浏览器访问局域网 Ollama 时还需处理 HTTPS Mixed Content、CORS 与网络可达性问题。
