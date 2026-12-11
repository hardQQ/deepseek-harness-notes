# 02 · 插件怎么拼成一个运行时

[课程目录](../README.md) · 上一章：[先弄懂：Agent 到底在做什么](../01-first-agent/README.md) · 下一章：[读 README：一步一步跟完调用链](../03-tool-loop/README.md)

你在桌面上用图形界面，在服务里通过 SDK 调用。两种入口都可能具备模型和会话能力，但不必挂载完全相同的一组界面插件。先理解『它装了什么』，再理解『它怎么执行』。

![Profile、配置与 Cordis 装配](overview.jpg)

![插件怎么拼成一个运行时：02-boot](../figures/02-boot.svg)

### 把 Profile、Bundle、Cordis 放在不同层

用一个教学配置想象：基础包提供模型、工具和会话；Web 包再提供网页入口。Profile 说「启动时依次用这几个包」，Bundle 才是那一组插件声明。最后 Cordis 根据合成的树加载插件。上游版本的顺序是 Bundle → Profile 补丁 → Harness Home 补丁 → 命令行补丁。

| 如果你想看 | 去哪里查 | 容易猜错的地方 |
|---|---|---|
| 这个启动组合到底装了什么 | 最终插件树 | 搜到一个包不表示启用了它 |
| 谁给模型发送请求 | ctx.llm 的适配器 | 模型注册表不是 Agent 循环 |
| 谁管理当前 Agent | ctx.agents | 公共契约不是具体 loop 实现 |
| 谁保存会话事件 | Session / SessionData | 内存运行不等于跨进程持久化 |

### 一条适合新手的源码路线

先看 [CLI 入口](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/apps/cli/src/bin.ts)，找到 profile 的分派；再看 [profile-boot.ts](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/apps/cli/src/profile-boot.ts#L201-L315)，跟补丁的来源和顺序；最后看 [核心包索引](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/README.md)，记录几个服务由谁实现。已有对应版本时，可以对比 dsh --profile web --dump-config 和 sdk-minimal 的输出。这里查看配置，不需要向模型发送请求。

**框架对照：** LangChain 的入门入口是给 create_agent 传 model、tools 和 middleware；LangGraph 的入门入口是定义 StateGraph 的节点、边和状态；Harness 的 Profile 则是在启动一套可替换插件组成的运行时。三者都能装配能力，但 Profile 不是节点图。

**小练习：** Web 能读项目文件而测试组合不行，先查模型还是配置？先看两个组合在该 Agent 作用域实际暴露的工具，再查模型是否选错工具。

**上游源码参考：** [固定版本的源码或说明](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/architecture.md)。
