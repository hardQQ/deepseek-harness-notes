# 04 · 工具的执行边界

[← 上一章](03-context.md) · [目录](../README.md) · [下一章 →](05-session.md)

## 从注册到在模型侧可见

工具注册同时需要描述、参数 schema 和实现。模型只会获得当前 Agent、当前 step 的可见工具 schema。循环捕获 `ToolStep` 视图，把请求发出的工具定义和执行所用的工具关联起来，减少插件动态装卸时发生的选择漂移。 [工具注册实现](https://github.com/deepseek-ai/deepseek-harness/tree/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/tools) · [默认循环](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/agent.ts#L286-L313)

## 三个阶段承接策略

调用到达工具管线后经过 `tools/pre-execute`、`tools/execute`、`tools/post-execute`。上层可以在执行前应用策略，中间委派给实现，返回后调整准备反馈给模型的结果。源码把它们实现为由监听器通过 `next()` 委派的 waterfall。可扩展的前置策略之后还有同步 guard。一旦 guard 返回拒绝原因，调度在这里收束。 [执行管线](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/tools/src/pipeline.ts)阅读某个工具时，沿调用 ID 查 `tool/call` 和 `tool/result`，再查中间有哪些插件参加。 [工具管线](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/tools/README.md)

## 并行批次与独占调用

模型在一步里提出多个调用时，明确允许并行的工具进入有并发上限的池子。遇到独占调用，调度器等待前面的并行批次，独占调用结束后才继续调度后面的批次。假设两个独立读取之后是一个修改，然后还要读回结果，修改位置就是顺序屏障。批次收尾按模型给出的顺序提交结果，即使实际完成顺序发生变化。 [调度器](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/tools/src/batch.ts) · [工具 schema 顺序测试](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/tool-order.spec.ts)

![两路并行调用汇合后通过独占执行点，再继续处理后续调用](../assets/tools.jpg)

*左侧两个读取可以同时推进。它们都收尾后，中段的独占调用才开始。独占调用结束后，调度器处理剩余调用。*

## 工具语义与执行环境

模型侧工具可以依赖文件系统、子进程等服务。沙箱 provider 是执行环境的能力之一，审批与可见性也各有相应扩展点。设计自己的工具时，可以把语义放在工具插件，把文件路径、工作目录及运行环境限制放在拥有实际操作的提供者。这样同一工具可随组合使用不同执行环境，策略仍由实际执行层落实。 [能力接口与提供者](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/architecture.md)

**自测** · 两个读取和一个依赖读取结果的修改适合怎样声明执行顺序？
