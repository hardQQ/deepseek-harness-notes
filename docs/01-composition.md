# 01 · 启动与插件装配

[目录](../README.md) · [下一章 →](02-turn.md)

## 从 `dsh` 追到运行实例

同一个 `dsh` 入口可以启动 Web、headless、SDK 或 ACP。入口先选 profile。一个 profile 声明 bundle 顺序并持有自己的配置，bundle 则提供一组插件声明。启动阶段依序叠加 bundle、profile patch、Harness home patch 和命令行 `--patch`，得到 Cordis 要加载的声明树。调试某个功能为什么存在时，先看最终树来自哪一层。 [架构与启动](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/architecture.md) · [CLI 入口](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/apps/cli/src/bin.ts) · [Profile 启动](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/apps/cli/src/profile-boot.ts) · [装配实现](https://github.com/deepseek-ai/deepseek-harness/tree/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/boot/app-boot)

Patch 的基本单位是插件声明的 ID。命中既有声明时，配置会整块替换。写覆盖配置前先查看原声明，否则容易在设置一个字段时意外丢失同一声明里的其他字段。预设内部也可以应用 patch。 [装配参考](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/boot/app-boot/README.md)

## 用 Cordis 连接能力

Cordis 的 context 让插件注册服务、订阅事件并绑定清理动作。模型适配器通过 `ctx.llm` 接入，工具通过 `ctx.tools` 注册，运行中的 Agent 从 `ctx.agents` 获取，会话从 `ctx.sessions` 获取。服务接口使调用者依赖稳定的契约，插件作用域则决定注册项对谁可见以及何时随插件释放。 [核心包索引](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/README.md)

![四个核心插件挂载到共享 Cordis context](../assets/composition.jpg)

*四个模块对应模型适配器、Agent 循环、工具注册表和会话存储。底座表示它们共享的 Cordis context。*

## Agent 接口与默认驱动

`core/agent` 提供 Agent 契约和注册表。`core/agent-loop` 的插件入口把自己注册为 Agent factory，创建默认驱动。调用侧走 `ctx.agents.create()` 或 `resume()`，得到控制生命周期的 handle。驱动负责运行 inbox、turn 与 step。因此 Web 接入一轮会话时，可以持有 Agent 接口并订阅事件，循环内部的调度代码仍由默认驱动所有。 [工厂注册](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/index.ts) · [Agent 契约](https://github.com/deepseek-ai/deepseek-harness/tree/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent)

## 沿配置做一次核对

已经装好对应版本的 `dsh` 时，运行 `dsh --profile web --dump-config` 查看最终声明，再和 `sdk-minimal` 的结果对照。后者有独立的 bundle。找出两边都需要的循环、模型和会话服务，再观察 Web 才需要的服务。 [bundle 源码](https://github.com/deepseek-ai/deepseek-harness/tree/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/bundle)
