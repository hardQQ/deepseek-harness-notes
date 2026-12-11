# DeepSeek Harness 源码入门

![一个 Agent 如何用工具：模型提出读取请求，运行时调度文件工具](beginner/01-first-agent/overview.jpg)

给刚学 Agent、会一点 Python 或 Java 的同学。你不需要先懂 TypeScript、Cordis，也不用先开通模型 API。整套教程用同一个例子串起来：**让 Agent 读 README，然后用一句话总结**。每章按「例子 → 流程图或步骤 → 源码入口 → 框架对照 → 小练习」来读。

Harness 源码固定在 [da0d984（0.2.3-alpha.4）](https://github.com/deepseek-ai/deepseek-harness/commit/da0d9842537f4ce472691d53ad9467eaa5a0b0a8)。LangChain 和 LangGraph 对照使用链接中的 Python 官方文档，帮助理解同一个问题，不代表这些 API 可以互换。

| 章节 | 读完能做什么 |
|---|---|
| [01 · 先弄懂：Agent 到底在做什么](beginner/01-first-agent/README.md) | 分清模型、工具和运行时 |
| [02 · 插件怎么拼成一个运行时](beginner/02-startup/README.md) | 找到当前启动组合启用了哪些能力 |
| [03 · 读 README：一步一步跟完调用链](beginner/03-tool-loop/README.md) | 追踪哪一步开始第二次模型请求 |
| [04 · 模型每次到底看到了什么](beginner/04-context/README.md) | 核对模型是否真看见工具结果 |
| [05 · 工具执行：模型说要改，不代表已经改了](beginner/05-tool-safety/README.md) | 区分审批、并行与最终结算 |
| [06 · 流式显示和停止：屏幕上的字不是账本](beginner/06-streaming/README.md) | 分清实时预览与已提交记录 |
| [07 · 重启、续聊与分叉：到底恢复什么](beginner/07-resume/README.md) | 说明续聊、分叉和持久化差异 |
| [08 · 动手：用一组案例复核，不靠背概念](beginner/08-labs/README.md) | 跑一个不联网的 Agent 工具回路 |

**怎么开始：** 只想先跑起来，先读 01、03、08。正在做自己的 Agent，接着读 04、05、07。下面三个概念最容易混：

- **Tool Call**：模型提出要调用什么以及参数是什么。是否能执行，由运行时和工具授权决定。
- **Session / Thread**：用来定位跨多轮的会话或状态；不是单次执行 ID。
- **Step**：本文专指 Harness 的逻辑模型请求及其工具处理，不能直接套成 LangGraph 的 super-step。

**配图怎么读：** 各章开头的浅色主图帮助先抓重点；下方的线图保留具体状态与分支。代码和精确行为以锁定版本的上游源码为准。
