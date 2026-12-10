# 05 · 会话、流式输出与恢复

[← 上一章](04-tools.md) · [目录](../README.md) · [下一章 →](06-lab.md)

## 会话日志保存已发生的事实

Session 是追加式事件序列。一次正常请求会记录 turn、step、用户消息、助手消息以及工具调用和结果。日志可以用来重建喂给模型的历史，也可以折叠成面向界面的投影。恢复时尤其要区分已排队、已认领与已提交的输入，避免把界面上出现过的消息一概当成模型已看到的输入。 [Session 定义](https://github.com/deepseek-ai/deepseek-harness/tree/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/session) · [Inbox 源码](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/inbox.ts)

## 实时流与持久记录

当模型边生成边发送内容，循环发出进程内的 `agent/assistant-stream` start、chunk、end。界面可以立即显示增量。循环还会将归并后的完整输出提交为 `assistant/message`，或以 `assistant/attempt` 记录相应的未采纳尝试。对于 committed end，持久提交先于结束帧。恢复和请求重建以会话记录为输入。 [流与归并](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/assistant-stream.ts) · [流式提交实现](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/agent.ts)

![模型流进入两条路径，实时分块用于界面预览，已提交记录用于回放](../assets/replay.jpg)

*青色路径为 UI 提供即时预览，橙色路径为回放提供已提交记录。下方路径的提交发生在循环归并流之后。*

## Resume 与 Fork

恢复会话时，循环通过 SessionData 接口获得已有会话，结合现有日志和投影重新建立运行状态。Fork 则建立新会话，保留选定的父会话事件前缀。将会话存在哪里由持久化提供者决定。回放依赖稳定的事件和 reducer，因此变更事件格式时需要考虑旧记录继续参与投影。 [SessionData 层](https://github.com/deepseek-ai/deepseek-harness/tree/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/session-data) · [恢复测试](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/resume.spec.ts)

## 日志能证明到哪一步

日志可以帮助区分 tool call 是否已记录、结果是否已提交。若外部副作用刚成功而进程在写结果前退出，仅凭日志无法确定外部系统是否已完成。自己的 Agent 若需要处理这类重试，工具契约应明确外部操作的幂等键、去重或核对办法。 [会话与工具事件](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/architecture.md)

**自测** · 刷新后看到的最终文本和正在流式增长的文本，分别来自哪里的数据？
