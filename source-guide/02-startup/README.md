# 02 · 为什么是插件架构：从配置到 Agent 工厂

[课程目录](../../README.md) · 上一章：[先弄懂：Agent 到底在做什么](../01-first-agent/README.md) · 下一章：[读 README：一步一步跟完调用链](../03-tool-loop/README.md)

你在桌面上用图形界面，在服务里通过 SDK 调用。两种入口都可能具备模型和会话能力，但不必挂载完全相同的一组界面插件。先理解『它装了什么』，再理解『它怎么执行』。

![Profile、配置与 Cordis 装配](overview.png)

![插件怎么拼成一个运行时：02-boot](../figures/02-boot.png)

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

## 为什么把核心也做成插件？

设想同一个产品要支持三类需求：Web 版需要实时预览，SDK 版要让别的应用嵌入，测试环境则想换成假模型和测试工具。把它们都塞进一个固定主程序，就容易长出一堆运行模式分支。Harness 的做法是：**把调用方依赖的接口和提供接口的实现拆开，在启动时按配置装配，把资源清理也交给提供该能力的生命周期。** 这能解释这套架构解决了什么问题；不是对作者未公开动机的猜测。

用 Spring 作类比：业务调用一个接口，你可以给开发和测试环境注入不同的实现。但是 Cordis 在这里还管理事件、作用域和可撤销的注册；**不是把 YAML 当注解，也不是所有插件能同时替换同一个服务**。

## 源码剖面一：先算出要挂载哪些插件，再启动它们

| 顺序 | 固定版本源码 | 这一步做什么 |
|---|---|---|
| 1 | [prepareProfile / composeProfile](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/apps/cli/src/profile-boot.ts#L193-L234) | 加载所选 Profile；准备空的根配置，并在导入插件前确定包的解析方式 |
| 2 | [readProfilePatches](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/boot/app-boot/src/profile-context.ts#L75-L86) | 把 Bundle、Profile、Home、命令行补丁按顺序放进列表，必要时加入遥测开关的补丁 |
| 3 | [runProfile](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/apps/cli/src/profile-boot.ts#L281-L349) | 调用 boot，向宿主 Context 注入启动上下文、包解析能力和命令行事实；挂载后再提交 ready，失败时清理已分配资源 |
| 4 | [boot](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/boot/app-boot/src/index.ts#L1353-L1420) | 把这些配置交给装配层，加载插件树 |

**为什么根配置是空的？** 装配的来源是这组有顺序的补丁。如果把已经装配的行再写回根配置，下次启动又套一遍同样的 Bundle，就可能重复插入。这也解释了为什么查看最终树和手改根文件不是一回事。

**例子：只改一个参数，为什么别的配置没了？** 当两个补丁命中同一个声明 ID 时，不要假设会递归合并任意嵌套字段。先看最终树的那一行，再确认你是否把原来还要用的配置一起保留。这个问题发生在装配层，不在模型层。

## 源码剖面二：调用方不直接 new 默认 Agent

![AgentFactory：装配层挂载默认 AgentLoop，调用方经过 ctx.agents 调用工厂](../figures/13-agent-factory.png)

1. [AgentFactory 契约](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent/src/index.ts#L199-L225) 位于公共 Agent 包。在 [AgentRegistry.create / resume](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent/src/index.ts#L440-L480)，注册表先取当前工厂，再把创建或恢复委托给它。调用方看到的是契约，不需要知道默认实现从哪个包导入。
2. [AgentLoop 初始化](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/index.ts#L284-L331) 注入所需服务，然后把自己注册成工厂，同时注册模型选择与 Inbox 投影。它就是一项默认提供者，不是所有地方都必须直接引用的入口。
3. [setFactory](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent/src/index.ts#L410-L437) 发现工厂槽位已有实例会报错，注册还绑定了清理动作。**能替换**不等于**同时挂两个默认实现**，更不等于能把正在运行的会话无损热迁移。替换实现还要兑现创建、恢复、取消与资源释放等契约。

换个具体需求：如果只想给一个 Agent 加「查保单」工具，注册工具就够了；如果希望把一个会话交给另一套原生 Agent 来运行，要先分清是在装另一个后端、委派一次任务，还是在替换同一个工厂槽位。这三种集成不是一回事。

## Claude Code、Codex 为什么看起来不一样？

它们**也支持插件**。差别是公开给第三方的扩展接口位于不同层，不能把「插件」理解成一项非有即无的功能。

| 产品或框架 | 官方公开的接口能做什么 | 不能从这些接口推导出什么 |
|---|---|---|
| DeepSeek Harness | Profile 装配运行时，插件提供服务或工厂；上游源码里默认 Agent 工厂本身就在实现层 | 安装任意组合就兼容；现有 Session、审批与客户端事件仍有契约 |
| Claude Code | [插件清单](https://code.claude.com/docs/en/plugins/manifest-reference)公开技能、代理、钩子和 MCP 等扩展；也可通过 SDK 在自己的应用里集成 | 安装普通插件，就能把 Claude Code 宿主的默认执行循环整体掉换 |
| Codex | [插件文档](https://developers.openai.com/plugins/concepts/plugins)公开技能、MCP 等能力；[App Server](https://openai.com/index/unlocking-the-codex-harness/)能让外部界面驱动原生 Thread、Turn 和事件 | 通过协议驱动 Codex，就变成能在 Codex 宿主里替换核心循环。修改开源源码与发行版本提供插件扩展点是两条路 |
| LangChain / LangGraph | 前者在 create_agent 入口配置工具和中间件，后者直接表达你自己应用的节点、状态和边 | 它们的编排 API 就是某个已有桌面产品的运行时插件接口 |

**同一道题：把 Codex 聊天入口放进另一个 UI。** App Server 路线是这个 UI 去启动或连接 Codex，用协议开会话、收事件，Codex 仍负责原生执行。Harness 的插件路线则是在其宿主侧注册一项能力或后端适配，再和 Codex 对接。可以组合使用，但两边各自负责哪段生命周期必须说清。

**为什么设计不一样？** 公开资料能确认扩展边界，不能替两家公司断言内部动机。工程上，保持核心不被插件换掉，更容易维持稳定交互、权限和兼容性；允许装配核心实现，则更适合多运行面、实验和替换，但要求开发者负责作用域、兼容与清理。二者的取舍不是「能不能写得出来」。

**小练习：** Web 能读项目文件而测试组合不行，先查模型还是配置？先看两个组合在该 Agent 作用域实际暴露的工具，再查模型是否选错工具。

**上游源码参考：** [固定版本的源码或说明](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/architecture.md)。
