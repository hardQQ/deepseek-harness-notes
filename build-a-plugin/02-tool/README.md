# 02 · 写第一个模型可调用的工具

[教程目录](../README.md) · [下一章：配置与边界](../03-config/README.md)

我们先写真正有意义、又能完全离线验证的一步：查术语。

1. [glossary.js](../example/glossary.js) 把输入去空格、转小写，再查一个固定 Map。业务函数不知道模型、会话或 UI。
2. [index.js](../example/index.js) 的 apply 通过 ctx.tools.register 和 defineTool 把函数变成能被运行时识别的工具。工具描述告诉模型**什么时候选它**，不是访问控制。
3. parameters 用 Harness 的 Schema DSL 声明必需字符串 term。比如 `{ "term": " SESSION " }` 是合法输入；`{"term": 42}` 不合法。字符串全空格虽然满足类型，仍须由业务逻辑拒绝。
4. execute 返回结构化的 `{term, found, definition, example}`，output.render 再构造面向模型的文本。这让程序可以用 found 判断查到没，不必解析一段自然语言。

## 一次调用走什么路径？

~~~text
用户问 “Session 是什么？”
模型建议 lesson_glossary({ term: "session" })
Harness 校验并调用 execute
工具返回定义；render 生成给模型看的文本
Harness 把结果交回模型，模型才能根据工具结果作答
~~~

模型可能直接回答，尤其当问题没要求用工具。验收时明确指定工具名，并在会话中找相应工具调用和结果，不能仅凭最后一句答得对就断定工具跑过。

**框架对照：** LangChain 的 `@tool` 也把函数变为模型可调用能力，通常再通过 `create_agent(..., tools=[...])` 声明给某个 Agent；在 Harness 中，本例是由 Bundle 装配进选定 Profile，再由宿主作用域供 Agent 使用。两者共通的是函数描述、参数验证与结果；装配方式不是一回事。[LangChain Tools](https://docs.langchain.com/oss/python/langchain/tools)

**精读上游：** [defineTool](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/tools/src/schema.ts#L559-L607)、[ToolStep.capture](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/tools/src/step.ts#L7-L45)、[工具写作参考](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/cookbook/adding-a-tool.md)。
