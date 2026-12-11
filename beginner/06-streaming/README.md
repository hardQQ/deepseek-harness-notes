# 06 · 流式显示和停止：屏幕上的字不是账本

[课程目录](../README.md) · 上一章：[工具执行：模型说要改，不代表已经改了](../05-tool-safety/README.md) · 下一章：[重启、续聊与分叉：到底恢复什么](../07-resume/README.md)

一段总结正在往外冒字，你点了停止，刷新后文字变少了。这不一定是前端漏数据：当时看到的流片段和已经结算的会话记录属于不同阶段。

![预览与会话提交两条独立路径](overview.jpg)

![流式显示和停止：屏幕上的字不是账本：05-stop](../figures/05-stop.svg)

![流式显示和停止：屏幕上的字不是账本：09-stream](../figures/09-stream.svg)

### 三个时间点，分别能证明什么

1. **已经显示**：Web 收到了实时分块，可以立刻渲染；不表示当前消息已经作为正式历史落下。
2. **已经结算**：正常完成的消息走 assistant/message；部分失败或未采纳尝试可进入 assistant/attempt。后者的用途不同，不能直接当模型的正式历史。
3. **已经结束**：在会话事件里找 Turn 结束原因。观看端断开、主动取消、模型失败和业务失败，不能压成一个状态。

推荐从 [assistant-stream.ts](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/assistant-stream.ts) 跟到 [流结算处](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/agent.ts#L468-L556)。再看 [取消案例](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/cancel.spec.ts)：重点不是终端打印了什么，而是取消前执行到哪一步、写了哪些正式事件、关闭前哪些操作已经发生。

### LangChain / LangGraph 一样要把两类数据分开

同样是报告生成页面，可以用 [LangGraph streaming](https://docs.langchain.com/oss/python/langgraph/streaming) 的 messages 模式给用户看模型增量，用 updates 观察图状态更新，用业务任务状态说明报表到底完成没有。LangChain Agent 构建在 LangGraph 上，也支持按需观察不同流式内容；事件怎么传给浏览器、什么时候持久、断线后如何续传，要看具体应用，不是调用 stream 就全包。

**小练习：** 浏览器的连接突然断了，是否应该自动把任务状态改成失败？不能。先把『观看连接中断』和『业务任务当前状态』分开，通过任务 ID 查询服务端确认结果。

**上游源码参考：** [固定版本的源码或说明](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/architecture.md)。
