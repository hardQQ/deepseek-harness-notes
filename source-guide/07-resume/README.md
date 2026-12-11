# 07 · 重启、续聊与分叉：到底恢复什么

[课程目录](../../README.md) · 上一章：[流式显示和停止：屏幕上的字不是账本](../06-streaming/README.md) · 下一章：[动手：用一组案例复核，不靠背概念](../08-labs/README.md)

第一次说『以后总结请用三行』，关闭进程再打开同一个会话，模型是否还能遵循？这取决于你有没有打开同一个持久会话，以及这条信息是否仍进入模型上下文，不由侧边栏的聊天标题决定。

![续聊延续原身份，分叉产生新会话](overview.jpg)

![重启、续聊与分叉：到底恢复什么：10-resume](../figures/10-resume.svg)

### Resume 和 Fork 用两条故事记住

- **Resume**：用同一个 Session 身份打开既有记录，重建运行状态。它不是在原来的 JS 调用栈上按继续。
- **Fork**：从选定的父会话事件前缀派生新的会话身份。例如从『已经读过 README』处另开分支，总结 A 面向产品、总结 B 面向开发。两支随后独立写入。
- **恢复不是撤销**：若外部报表已经提交而本地没记下结果，恢复后先核验外部状态。不能用聊天日志推断真实世界没有发生变化。

[Session 接口](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/session/src/session.ts)、[恢复测试](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/resume.spec.ts)、[分叉测试](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/fork-source.spec.ts)是三处入口。读测试时先找会话 ID，然后看数据提供者、写句柄释放和恢复后模型所见。

### 对照：Harness Session Log 和 LangGraph Checkpoint

| 要回答的问题 | Harness | LangGraph |
|---|---|---|
| 同一会话怎么找回 | Session 身份与持久化事件，做投影 | 配置 checkpointer，并用同一 thread_id 找到对应状态快照 |
| 恢复材料是什么 | 已保存的事件及其投影 | 图状态检查点以及运行器所需的持久记录 |
| 程序里表示什么 | 运行过程中发生的事实，可读事件时间线 | 有了某个检查点时，图状态是什么；不能直接把它当业务审计日志 |
| 多个会话共享一个用户偏好 | 不要从『会话可恢复』推导出『跨会话个性化』 | LangChain 短期记忆与图检查点有关；跨线程偏好可另用带用户命名空间的 Store |

参考 [LangGraph 持久化](https://docs.langchain.com/oss/python/langgraph/persistence) 和 [LangChain 长期记忆](https://docs.langchain.com/oss/python/langchain/long-term-memory)。Session ID 和 thread_id 可以做类比，不代表数据格式、保存粒度或重放语义相同。

## 源码剖面：续聊不是把旧聊天字符串塞回来

1. [AgentLoop.resume](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/index.ts#L792-L834) 先检查是否配置了持久化，再通过 SessionData 以写模式打开同一个 ID。先取得写入所有权有实际意义：否则两个恢复请求可能同时把不同结果写到同一条会话。
2. [resumeWith 和初始化](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/index.ts#L820-L850) 用恢复模式准备 Session，补齐未保存的后缀，再把已经取得的数据交给初始化事务。收到恢复请求不代表对象可以绕过初始化就对外服务。
3. [关闭资源的顺序](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/index.ts#L501-L538) 先取消或等待执行安静，再释放运行作用域、关闭数据句柄与拆除 registry 项。用「先从 Map 删除」模拟关闭，会让活跃请求还在跑，却失去负责它的资源。
4. Fork 则用新身份和指定父事件前缀创建，读 [Fork 数据与源前缀测试](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/fork-source.spec.ts) 对照。新分支能复用以前读过的内容，但不等于回滚父会话已经做过的外部动作。

**自己做报价 Agent 的启发：** 页面显示断线、Agent 状态恢复和保险公司是否已经受理，是三个状态。持久化会话可以回答「我们最后记下了什么」；核对外部业务请求要靠业务请求号、查询和幂等约束。LangGraph checkpointer 也不是外部副作用的回滚系统。

**小练习：** A 用户换个会话仍记得自己的偏好，B 用户不能读到 A 的偏好。这个验收不能只测『相同 thread_id 恢复成功』，还要测同一用户跨线程和不同用户隔离。

**上游源码参考：** [固定版本的源码或说明](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/README.md)。
