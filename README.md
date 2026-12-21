# 日语学习工作台（Japanese Learning Workbench）

面向系统化日语学习的开源学习平台。自编的第一版闭环已经能用。N5–N1 的词汇、汉字和语法使用有明确许可的外部资料，没有把版权不明的词表抄进来。

完成到哪一步，以 [docs/STATUS.md](docs/STATUS.md) 为准。

## 现在能用什么

- 工作台首页、自编五十音和首批 N5 讲解、练习、复习
- N5–N1 词表：OpenJLPT 的词汇、汉字、语法，以及 Hanabira 的语法讲解
- 汉字笔顺：KanjiVG，逐笔显示
- 假名手写：描红、临摹、默写、撤销、重做、保存和回放
- AI 教师：Ollama 或 OpenAI 兼容接口，密钥只留在浏览器里
- 学习记录导出与导入
- 安装为 PWA 后，应用壳可以离线打开

## 本地运行

```bash
npm install
npm test
npm run dev
```

生产构建：

```bash
npm run build
npm run preview
```

在线地址：[https://hfugghg.github.io/japanese-learning-workbench/](https://hfugghg.github.io/japanese-learning-workbench/)

GitHub Pages 的来源要选 GitHub Actions。工作流在 `.github/workflows/pages.yml`。

## 资料许可

使用或再发布词表、语法或笔顺时，要遵守各自的许可证，不能把这些数据和自编内容混成一个不署名的文件。

- OpenJLPT，CC BY-SA 4.0：[NOTICE](public/data/openjlpt/NOTICE.md)
- Hanabira 语法，CC BY 4.0：https://hanabira.org
- KanjiVG 笔顺，CC BY-SA 3.0，© Ulrich Apel：https://kanjivg.tagaini.net/

## 模型连接

- Ollama：地址一般是 `http://127.0.0.1:11434`。浏览器直连需要服务允许这个网页的来源。
- OpenAI 兼容接口：地址要带版本前缀，例如 `https://api.openai.com/v1`。不要把密钥写进仓库。

## 文档

- [项目总体方案](docs/PROJECT_PLAN.md)
- [完成状态](docs/STATUS.md)
