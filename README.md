<div align="center">

# DeepSeek Harness 源码入门

**沿一次工具调用，弄懂插件怎么装起来、Agent 怎么跑、会话怎么恢复。**

[先看插件化](source-guide/02-startup/README.md) · [跟读一次工具调用](source-guide/03-tool-loop/README.md) · [做一个离线实验](source-guide/08-labs/README.md)

<img src="source-guide/01-first-agent/overview.png" width="800" alt="中文流程图：模型提出读 README 的请求，Harness 调度文件工具，再把结果传回模型">

</div>

> **想动手写插件？** 读[从零开发 DeepSeek Harness 插件](build-a-plugin/README.md)，从一个本地工具做到打包安装。

## 适合谁看

学过一点 Python 或 Java、想从「会调用模型」走到「看懂 Agent 怎么运行」的同学。不必先懂 TypeScript 或 Cordis，也不用先开通模型 API。

## 怎么学

**先看例子和图，再沿链接看源码，最后做一题。** 第一次读建议走 **01 → 02 → 03 → 08**；想查工具审批、流式显示或会话恢复，可以按下表跳读。

## 看完能学到什么

- 讲清 **为什么把运行时做成插件**，顺着 Profile、Cordis 和 AgentFactory 找到装配过程。
- 追踪 **一次完整工具调用**，分清模型选择、运行时审批、工具执行和下一次请求。
- 分辨 **实时预览、会话日志、恢复状态**，并对照 LangChain、LangGraph、Claude Code 和 Codex 各自的设计边界。

## 章节地图

| 章节 | 看懂什么 |
|---|---|
| [01 · Agent 怎么用工具](source-guide/01-first-agent/README.md) | 模型、运行时、工具各自负责什么 |
| [02 · 为什么是插件架构](source-guide/02-startup/README.md) | 启动装配、工厂注册，以及 Claude Code / Codex 对照 |
| [03 · 跟完一次工具调用](source-guide/03-tool-loop/README.md) | Turn、Step、Attempt 和两个模型请求 |
| [04 · 模型每次看到了什么](source-guide/04-context/README.md) | 请求、工具定义与消息投影 |
| [05 · 工具执行与权限](source-guide/05-tool-safety/README.md) | 审批、并行和结果提交 |
| [06 · 流式输出与取消](source-guide/06-streaming/README.md) | 屏幕上的增量和正式记录的区别 |
| [07 · 续聊、分叉与恢复](source-guide/07-resume/README.md) | Session、写入所有权和状态恢复 |
| [08 · 动手练习](source-guide/08-labs/README.md) | 不联网跑通三条工具路径，再读上游测试 |

<sub>源码基线：[DeepSeek Harness da0d984（0.2.3-alpha.4）](https://github.com/deepseek-ai/deepseek-harness/commit/da0d9842537f4ce472691d53ad9467eaa5a0b0a8) · 教学笔记，非官方文档。</sub>
