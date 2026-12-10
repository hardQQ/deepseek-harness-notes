# 02 · 追踪一次 Turn

[← 上一章](01-composition.md) · [目录](../README.md) · [下一章 →](03-context.md)

## 从用户消息进入 inbox

想象用户问「读一下 README，告诉我项目怎么启动」。消息先进 Agent 的 inbox。默认循环打开 turn，认领先前积累的下一步输入和一个排队消息，再进入 `agent/pre-step`。这个扩展点可以接受、改写、拒绝输入。首批输入如果被拒绝或改写为空，日志可以有 turn 边界而没有 step。 [队列与认领](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/inbox.ts) · [默认循环](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/agent.ts#L286-L421)

![同一轮对话中的两次模型请求，中间穿过一次工具执行](../assets/turn.jpg)

*从第一个模型节点出发，Harness 调用工具、接收结果，再把包含结果的历史送入第二次模型请求。*

## Step 1 发起请求和执行读取

一个 step 包住一次逻辑模型请求及其工具调用。遇到适配器返回的可重试失败，循环会提交本次尝试的记录，再由 `agent/request-error` 的处理结果决定是否在同一个 step 内发起新尝试。循环固定工具视图和模型选择，组装请求所需的系统提示，绑定模型适配器，从日志推导历史后消费模型流。如果输出中出现读取 README 的工具调用，循环先将助手输出提交到会话，再调度工具，把执行结果追加到日志。模型提出读取意图，运行时把意图变成一次有结果的执行。 [默认循环](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/agent.ts#L423-L593)

```mermaid
sequenceDiagram
    participant U as 用户
    participant A as Agent Loop
    participant M as 模型适配器
    participant T as 工具执行
    participant S as 会话日志
    U->>A: 读 README 并总结
    A->>S: 接纳输入
    A->>M: Step 1 请求
    M-->>A: 工具调用
    A->>S: 提交助手输出和工具调用
    A->>T: 执行读取
    T-->>A: README 内容
    A->>S: 追加工具结果
    A->>M: Step 2 请求，历史含工具结果
    M-->>A: 总结
    A->>S: 提交助手输出，结束 turn
```

上图省去了请求准备、流式增量和错误分支，保留了正常路径上的关键顺序。

## Step 2 读取结果并决定收尾

工具执行后，循环还有一次模型请求要做。它用刚更新的历史发起下一 step，模型这时能读到 README 内容。如果模型直接返回总结，且没有待处理的下一步输入，就走 turn 停止钩子和结束边界。执行中插入的输入则由 inbox 和认领规则决定何时进入新的请求。 [Turn flow](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/architecture.md)

## 取消与失败分属不同阶段

如果取消发生在请求准备时，尚未提交的系统提示和接纳输入有各自的提交边界。流已经开始时，循环会检查是否收到可保留的内容。取消且有内容时，它提交带 `interrupted: true` 的 `assistant/message`。空的取消输出或失败输出可落为 `assistant/attempt`。将取消沿一个信号传播给模型与工具，并为每个阶段定义可见结果，是把单次调用变成可交互 Agent 的必要条件。 [取消测试](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/cancel.spec.ts)

**自测** · 一次用户输入为什么可能留下零个、一个或多个 step？
