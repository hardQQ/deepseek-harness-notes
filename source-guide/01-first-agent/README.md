# 01 · 先弄懂：Agent 到底在做什么

[课程目录](../../README.md) · 下一章：[插件怎么拼成一个运行时](../02-startup/README.md)

给你一句需求：『读一下 README，用一句话告诉我这个项目干什么。』聊天模型如果没有读文件的能力，只能根据你贴出的文字回答。一个带工具的 Agent 可以先问模型下一步怎么做，执行读取，再把真实文件内容交回模型。重点不是它会聊天，而是它可以根据工具结果继续判断。

![模型、运行时和文件工具如何配合](overview.png)

![先弄懂：Agent 到底在做什么：01-overview](../figures/01-overview.png)

把它看成一次三方接力：

| 角色 | 在这个例子里做什么 | 不负责什么 |
|---|---|---|
| LLM | 决定要读 README，给出文件路径，看了结果再总结 | 不凭空读取磁盘 |
| 工具 | 接收路径，读取文件，返回文本或失败 | 不决定用户整件事是否完成 |
| Harness | 给模型可用工具，验证并执行调用，把结果送回模型 | 不把模型的建议直接当授权 |

把任务换成「你好」，就可能不调用任何工具。换成「比较 README 和 CONTRIBUTING 对安装的说法」，则可能有两次读取；工具调用的数量不能用来衡量回答是否正确。

### 同一个需求，三种写法的分工

- **DeepSeek Harness**：使用现成的运行时及其已注册的文件工具，观察它怎样跑完一次请求。
- **LangChain**：用 [create_agent](https://docs.langchain.com/oss/python/langchain/agents) 把模型和你提供的读文件工具装进 Agent，框架负责处理循环。
- **LangGraph**：如果产品规定一定先查 README，可以显式画出「读取 → 总结」两个节点；如果希望模型自己选，再加入模型、工具节点和条件边。LangGraph 能实现自主循环，不代表用了 LangGraph 就只能走固定流程。

## 读源码：把「运行时」定位到三处代码

**先问一个问题：文件内容是谁拿到的？** 模型给的不是 Java 或 Python 函数对象，而是带名称、参数和调用身份的结构化意图。Harness 必须把这条意图交给它实际注册的工具。可用工具、执行，以及结果进入下一次请求，是三个不同时间点。

| 断点 | 看哪个变量或调用 | 能排除什么误会 |
|---|---|---|
| [预处理与工具快照](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/agent.ts#L286-L311) | model.current()、ToolStep.capture() | 工具注册在别处，不代表本步一定会把它发给模型 |
| [助手输出转工具执行](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/agent.ts#L548-L585) | message.content 里的 tool-call、ctx.tools.execute | 模型说「已读」不等于工具真的执行 |
| [下一步的控制](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/agent.ts#L332-L385) | step 的返回值、inbox.nextStep | 一次工具完成，不代表整个 Turn 已经结束 |

**走两个对照样例。** 「你好」可能在第一个请求直接生成文字，过滤出来的工具调用数组是空；「概括本地 README」则可能先给出读取意图，Harness 执行并记录结果后，再把带有证据的历史交给模型。即使工具失败，模型也应该从失败结果解释原因，不能编造文件内容。

> **设计思想：把选择权和执行权分开。** 模型处理开放式问题；程序控制可用能力、授权和事实记录。后面读插件系统时，会看到这种分工又多出一层：调用方依赖服务接口，真正提供服务的实现可以换。

**小练习：** 判断「翻译我贴的这句话」和「翻译本地 README 第一段」哪个需要工具。答案：前者的材料已经在输入中；后者缺文件正文，需要读文件或让用户提供。

**上游源码参考：** [固定版本的源码或说明](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/architecture.md)。
