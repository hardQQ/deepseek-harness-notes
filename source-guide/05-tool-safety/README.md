# 05 · 工具执行：模型说要改，不代表已经改了

[课程目录](../../README.md) · 上一章：[模型每次到底看到了什么](../04-context/README.md) · 下一章：[流式显示和停止：屏幕上的字不是账本](../06-streaming/README.md)

用一个不触碰真实数据的例子：先并行读两个玩具文件，再请求修改本地草稿，最后把修改结果读回来。这个例子可以同时看懂权限和并发。

![运行时检查、授权和拒绝分支](overview.jpg)

![工具执行：模型说要改，不代表已经改了：07-tool-pipeline](../figures/07-tool-pipeline.svg)

![工具执行：模型说要改，不代表已经改了：08-batch](../figures/08-batch.svg)

### 从一次建议到一个可解释的结果

模型只发出『调用名称 + 参数』的意图。运行时还要查工具是否可用、参数是否可处理，再走前置策略和审批。需要审批时，未获批准不能执行工具体；通过审批也不意味着其它安全限制消失。工具执行后，还可能经过后置处理再提交模型看到的结果。

| 现象 | 工具体会运行吗 | 先找哪个证据 |
|---|---|---|
| 参数无法解析 | 不会按该非法输入正常执行 | 解析失败及归一化结果 |
| 用户拒绝修改草稿 | 不应运行该工具体 | 审批决策及 tool/result |
| 工具体读文件抛错 | 已进入工具体 | 工具错误与最终返回 |
| 调用已有外部副作用，响应丢失 | 可能已经执行 | 外部系统回查、幂等记录，不仅是本地日志 |

两次读取如果明确允许并行，调度器可以同时安排；独占修改要等前批完成。即便 B 比 A 更早返回，也不要用实际结束顺序去推断会话最终提交顺序。读 [批次调度](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/tools/src/batch.ts) 和 [工具执行管线](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/tools/src/pipeline.ts#L305-L526)。

### 框架对照：让人确认「修改草稿」

- **Harness**：在工具执行管线启用相应策略，沿前置检查、审批、独立 guard 看是否放行。
- **LangChain**：[Human-in-the-loop middleware](https://docs.langchain.com/oss/python/langchain/human-in-the-loop) 可以为指定工具调用配置人工决策，使用 checkpointer 以支持中断后的恢复。
- **LangGraph**：自定义图可用 [interrupt](https://docs.langchain.com/oss/python/langgraph/interrupts) 在真正写文件前暂停，再用 Command(resume=...) 继续。恢复时节点会从头开始重跑，已经执行过的副作用要考虑幂等，或者移到中断之后。暂停机制不代替鉴权。

## 源码剖面：审批、并发和提交为何不是一个函数？

[executeToolBatch](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/tools/src/batch.ts#L54-L98) 接住模型返回的调用批次。随后，[runGroup](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/tools/src/batch.ts#L117-L210) 把每条调用拆成有序准备、可重叠的执行和有序结算。三个同名「完成」时间点不一样。

| 函数或字段 | 在例子中做什么 |
|---|---|
| startCall(index) | 先为这次调用记账；调用 prepare 后，才决定派发工具体还是直接把拒绝或错误结果放进槽位 |
| pipeline.prepare | 验证及处理前置策略和审批等准入逻辑；模型给出的参数只是候选 |
| inFlight / slots | 允许并行工具体重叠；每个结果按模型原先的索引存入对应槽位 |
| commitReady() | 只沿模型顺序提交已连续可用的槽位；前面的 A 缺结果时，先完成的 B 不会抢先提交 |
| 下一个执行组 | 遇到独占调用先等待；不要把「写后再读」错误变成并行竞态 |

继续读 [prepare → dispatch → complete](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/tools/src/pipeline.ts#L305-L526)。这里不是单靠一个审批 Hook 控制所有风险；实际准入、调用和最终归一化有各自的位置，底层文件权限也不能靠模型一句「同意」代替。

**工程上为什么这么麻烦？** 并行有吞吐收益；有序结果让复盘和模型上下文更可解释；独占屏障挡住读写竞态。一个具体故障：B 的工具体先完成，A 还在等待。如果只看日志提交时间，可能误判 B 执行慢；分开记录「执行结束」和「结果提交」即可定位。

**小练习：** 审批拒绝以后，Agent 对用户说『文件已改好』，哪边有 bug？先确认业务操作有没有发生。如果确实没执行，那是模型或上层根据工具结果做了错误总结；不能把一句自然语言当作成功凭证。

**上游源码参考：** [固定版本的源码或说明](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/tool-execution-pipeline.md)。
