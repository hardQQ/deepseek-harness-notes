# 03 · 模型、Prompt 与上下文

[← 上一章](02-turn.md) · [目录](../README.md) · [下一章 →](04-tools.md)

## 模型请求在适配器处落地

循环使用 `ctx.llm.prepareCall()` 在执行前绑定适配器并解析适配器所有的选项，例如模型路由支持的推理强度或默认输出预算。后续发请求沿用已经绑定的适配器。请求头记录模型、控制和工具等请求配置，`request/context` 记录语境窗口等另一些用于理解请求的元数据。适配器把运行时的消息、内容块、流式块与厂商协议互相转换。 [LLM 接口](https://github.com/deepseek-ai/deepseek-harness/tree/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/llm/llm) · [循环实现](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/agent.ts#L595-L702)

## Prompt 由多个来源组装

系统指令由 `ctx.systemPrompt` 聚合。循环捕获当前系统提示来源和工具视图，再把接纳的变化提交为会话事实。面向模型的系统指令、上一轮对话和工具 schema 具有不同职责。系统指令决定如何工作，会话历史表达已经发生的交互，工具 schema 描述这一步可以请求的动作。判断某段内容有没有进入模型请求时，可直接查这三个入口。 [系统提示包](https://github.com/deepseek-ai/deepseek-harness/tree/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/system-prompt) · [提示接纳测试](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/system-prompt-admission.spec.ts)

## 从日志派生请求

循环从已接纳事件还原实际发送的历史，并在发送前固定请求快照，避免观察者或重试期间的共享对象修改改变原请求。请求头可以在配置和工具表稳定时被后续请求继承。检查两次模型请求的差异时，先比较生效的请求头、系统提示以及历史切面。 [请求冻结测试](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/request-freeze.spec.ts) · [请求重建测试](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/request-reconstruction.spec.ts)

## 给正在运行的 Agent 添加上下文

`agent.inject()` 提供下一步输入的入口。在运行过程中收到辅助信息时，它会等待一次唤醒并由后续 step 接纳。这个边界让插件可以补充模型看得见的事实，同时保留请求何时吸收这些事实的记录。工作区指令是一个现成例子。上下文插件收集工作区指令，指令进入会话历史后，后续请求和回放都能获得相应内容。 [工作区指令插件](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/context/agent-instructions/README.md)

## 长会话如何缩小请求

自动压缩由 `compaction-basic` 提供。它使用 token 计量判断何时有上下文压力，选择较早的一段会话请求模型生成摘要，保留近期交互，并通过压缩事件影响后续历史的投影。压缩有额外模型成本。用它处理对话增长时，仍要单独预算系统指令、工具 schema 与体积特别大的单次工具结果。 [压缩实现与约束](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/compaction/compaction-basic/README.md) [模型可见内容与投影](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/architecture.md)

**自测** · 工具清单变化和系统提示变化分别影响哪一部分请求？
