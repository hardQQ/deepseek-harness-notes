<p align="center">
  <img src="assets/composition.jpg" width="820" alt="四个独立插件模块装配在共享的 Cordis 底座上">
</p>

<h1 align="center">DeepSeek Harness 源码导读</h1>

<p align="center">写过一个 Agent 之后，读懂 DeepSeek 如何把它做成可扩展、可恢复的运行时。</p>

<p align="center">
  <img alt="中文源码导读" src="https://img.shields.io/badge/中文-源码导读-087f8c?style=flat-square">
  <img alt="上游版本 0.2.3-alpha.4" src="https://img.shields.io/badge/上游-0.2.3--alpha.4-27365a?style=flat-square">
</p>

<p align="center">
  <a href="docs/01-composition.md">从启动读起</a> · <a href="docs/02-turn.md">跟一次工具调用</a> · <a href="docs/06-lab.md">做源码练习</a>
</p>


> **刚开始学 Agent？** 从 [8 章源码入门教程](beginner/README.md) 开始：每章一个目录，跟一次工具调用入门，并配有 LangChain / LangGraph 对照。下方保留原来的速读路线。

---

如果你已经写过“请求模型 → 执行工具 → 把结果喂回模型”的循环，这份导读从三个实际问题出发：工具如何接入？用户能在执行中插话吗？进程重启后，Agent 如何拿回足够的上下文？

## 阅读路线

| 章节 | 读完能回答 |
| :--- | :--- |
| [01 · 启动与插件装配](docs/01-composition.md) | CLI 如何从 profile 组装出一个 Agent 运行时？ |
| [02 · 追踪一次 Turn](docs/02-turn.md) | 一条用户消息如何推进两次模型请求？ |
| [03 · 模型、Prompt 与上下文](docs/03-context.md) | 每次请求究竟带了哪些内容？ |
| [04 · 工具的执行边界](docs/04-tools.md) | 工具何时被选择、检查、并行或拦截？ |
| [05 · 会话、流式输出与恢复](docs/05-session.md) | UI 预览、会话日志、模型历史如何各司其职？ |
| [06 · 源码练习](docs/06-lab.md) | 怎样用测试确认自己对运行时的理解？ |

**第一次读**建议先走 01 → 02 → 05，再根据你想改的模块回看 03 或 04。每章有固定提交的源码入口和一个读完就能回答的问题。

## 上游与署名

本文以 DeepSeek AI 官方仓库的 [`da0d984`（0.2.3-alpha.4）](https://github.com/deepseek-ai/deepseek-harness/commit/da0d9842537f4ce472691d53ad9467eaa5a0b0a8) 为版本基线。这是独立学习笔记，正文使用原创讲解。插图由 GPT Image 生成，精确的流程和事件以正文、源码为准。

README 的章节导航参考 [Build Your Own X](https://github.com/codecrafters-io/build-your-own-x)，入口的简洁结构参考 [nanoGPT](https://github.com/karpathy/nanoGPT)。
