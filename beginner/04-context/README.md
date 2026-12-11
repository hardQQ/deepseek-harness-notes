# 04 · 模型每次到底看到了什么

[课程目录](../README.md) · 上一章：[读 README：一步一步跟完调用链](../03-tool-loop/README.md) · 下一章：[工具执行：模型说要改，不代表已经改了](../05-tool-safety/README.md)

假设你说『用中文总结 README』，工具又返回 3 万字。如果把眼前的一切都交给模型，既浪费成本，也不好解释它漏掉了哪条信息。先分清请求的东西从哪来。

![指令、会话证据和工具定义进入请求](overview.jpg)

![模型每次到底看到了什么：06-context](../figures/06-context.svg)

### 把一个请求拆成三篮子

| 篮子 | 套进示例 | 遇到问题怎么查 |
|---|---|---|
| 指令 | 你希望它按什么规则做，及系统提示的有效内容 | 规则真的进了当前请求吗 |
| 对话证据 | 用户要求、助手提出的调用、工具结果等已接纳内容 | 正确结果是否进入模型历史投影 |
| 执行配置 | 本步选择的模型和可用工具 Schema 等 | 当前 Step 抓到的是不是正确的工具版本 |

**Hook 和持久事件不是一件事。** 实时 Hook 能观察或拦截这一次调用；会话事件才是之后可以读取的记录。Harness 在请求阶段捕获 ToolStep，准备适配器，提交接纳的内容，并按会话投影构造模型历史。不能拿界面上看到的每一条信息，替代真实模型请求。读 [ToolStep](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/tools/src/step.ts)、[请求准备](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/agent.ts#L598-L659)、[请求重建的测试](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/request-reconstruction.spec.ts)。

### 三套框架做「只给最相关条款」

- Harness：让检索工具把相关段落和引用返回，沿 tool/result 和请求投影追到实际输入。这里是示例设计，不表示 Harness 默认自带你的保险知识库。
- LangChain：把检索注册成工具；也可在 [middleware](https://docs.langchain.com/oss/python/langchain/middleware/overview) 中管理给模型的上下文。这两种做法分别对应『模型按需找』和『程序预先处理』。
- LangGraph：将检索结果存入你定义的 State 字段，在生成节点显式构造消息。State 里有字段不代表框架自动把每个字段发给模型。

**小练习：** 工具结果里有第 17 条，最终回答没引用，先检查「结果是否进入模型请求」，确认进入后再看回答提示或证据优先级。不要一上来就换 embedding 模型。

**上游源码参考：** [固定版本的源码或说明](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/subsystems/system-prompt.md)。
