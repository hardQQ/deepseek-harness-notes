# DeepSeek Harness 源码详解：从一次工具调用读懂运行时

**阅读基线：上游 da0d984（0.2.3-alpha.4），不是最新版本说明。** 示例中的「读取 README」是为了串联源码的教学场景，不是一次真实运行的采样。本文区分源码确认、故障推论和建议实验。若你熟悉 Spring，可以把 Cordis 的服务注册理解为依赖注入的近亲，但别把它等同于 Spring 容器：这里注册也跟插件作用域的生命周期一起撤销。

## 阅读地图

| 想弄懂什么 | 先读哪节 | 看源码时抓住什么 |
|---|---|---|
| 为什么换个 profile 能换一套运行时 | 01 | 最终声明树和真正挂载是两个阶段 |
| 一句话为什么触发两次模型请求 | 02、03 | Turn、Step、Attempt 三层不要混 |
| Prompt、工具定义和历史从哪里来 | 04 | 快照、提交与投影是不同动作 |
| 审批、调度和报错怎么进入模型 | 05 | 工具体、授权检查、写入日志分层 |
| 为什么 UI 看见了，重启后却不一定能续 | 06、07 | 流式预览不是已提交历史 |
| 怎么验证、怎么写自己的插件 | 08、09 | 用测试和最小观察点，不先改循环 |

![图 1：全局责任地图](figures/01-overview.svg)

## 01 · 启动：从命令行到插件树

入口不是一写死就无法替换的 Agent。先看 [CLI 入口](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/apps/cli/src/bin.ts)、[profile 装配](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/apps/cli/src/profile-boot.ts#L201-L315) 和 [app-boot](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/boot/app-boot/README.md)。

1. 启动入口确定 profile，例如 Web 或 SDK。Profile 是一套启动组合，不只是环境变量集合。它声明依次应用哪些 bundle，后者才提供一组插件声明。
2. 从空声明列表出发，依次应用 bundle、profile 的补丁、Harness home 的补丁和命令行补丁。匹配已有行时，要按行的补丁规则读，不能想当然地把每个嵌套字段当成深度合并。
3. 装配器加载最终声明树，插件在各自的 Cordis Context 注册服务、订阅事件并持有可释放的副作用。想找某个实现，先找实际启用的声明，再找注册代码；只全局搜一个包名，容易跳进未启用的实现。
4. Model 是调用能力（ctx.llm），Tools 是工具注册和执行入口（ctx.tools），Agent Registry 是 live Agent 的契约（ctx.agents），Agent Loop 是默认执行实现（ctx.agentLoop），Sessions 是会话服务（ctx.sessions）。尤其别把 ctx.agents 写成循环函数本身：调用方只依赖接口，工厂可以换。

| 现象 | 首先查哪里 |
|---|---|
| 同一个工具在 Web 能用，在另一个入口消失 | 两个 profile 最终的插件声明和作用域 |
| 修改配置后启动行为没变 | 行 ID、补丁先后、实际使用的 profile |
| 调用方拿得到 Agent，却找不到默认循环的内部字段 | 公共 Agent 契约与具体实现的边界 |
| 插件禁用后还有旧监听器 | 注册该监听器的 Context 及其释放路径 |

![图 2：配置如何成为运行时](figures/02-boot.svg)

**跟读办法：** 在已装对应版本的测试环境先运行 dsh --profile web --dump-config，再和 sdk-minimal 对照。后者不用 dsh-base，不适合当成 Web 减去界面后的逐项子集。找出两份输出里模型、Agent 和会话从哪里挂载；记录的是具体实现，不是仅比较包数量。

## 02 · 从一句话追踪两个模型请求

场景：用户问「读一下 README，用一句话总结」。如果第一轮模型要求读文件、第二轮直接给摘要，最短路径如下。先跳到 [turn()](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/agent.ts#L315-L421)，再跟到 [step()](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/agent.ts#L423-L597)。

| 时点 | 典型动作 | 要找的证据 |
|---|---|---|
| 接到输入 | 输入可等待认领，此时不等于已经发给模型 | Inbox 与 turn/start |
| 第一个 Step 入口 | 预处理决定本步是否接纳输入；只有开始 Step 才出现相应边界 | agent/pre-step、step/start |
| 请求准备 | 准备适配器并提交本次接纳的消息，再从日志导出历史 | request/header 在需要时记录；查 user/message 和实际请求 |
| 模型要求读文件 | 生成为工具调用；助手消息先结算再进入工具调度 | assistant/message、tool/call |
| 读完文件 | 调度器提交对应调用的结果 | 通过同一调用 ID 追 tool/result |
| 第二个 Step | 从更新后的日志重新取历史，模型看到工具结果并作答 | 下一步的请求和 assistant/message |
| Turn 收尾 | 若没有后续工作，运行停止钩子并记录 turn/end | 读 reason，别只看最终有无文字 |

![图 3：一次工具调用的时间线](figures/03-turn.svg)

**不要把示例当定律。** 同一个模型调用可返回多个工具请求；有工具不一定只走两次模型请求；第二次还可能要求别的工具。反过来，问候语可只走一次。查不清是谁执行工具时，看清职责：模型给出调用意图和参数，Harness 用本次可见工具定义去调度，模型不直接执行本地函数。

## 03 · 正常路径之外：Step、重试、插话与取消

- **Turn 是一次推进边界，不是一次模型调用。** 打开 Turn 之后，首次输入被拦截，或者被改写成空，能出现没有 Step 的 Turn。
- **Step 是一个逻辑请求及其工具处理。** 如果适配器失败并符合请求错误处理策略，可能在同一个 Step 再尝试，而不是新开一个 Step。统计调用成本时拆开「Step 数」「实际模型尝试数」「工具调用数」。
- **Inbox 不是对话历史。** 收到输入、认领、正式进入请求，分别是不同事实。原请求进行中新增的内容，不会神奇地改掉已经冻结的请求。能否进入下一 Step，要沿 Inbox 的目标与认领路径跟读。
- **取消是结算路径，不是让模型理解“别做了”。** Turn 绑定取消信号；在准备期、模型流中、工具执行中停下，留下的事件和可见文本不同。异常收尾会尽力处理未结算工具调用。已经发生的外部写入不因取消而自动撤销。
- **下一步是否继续、这一步是否成功、业务是否完成，是三问。** 没有新 Tool Call 通常意味着可以沿收尾路径检查是否还有输入；不能据此声称外部任务成功。

![图 4：Turn、Step、Attempt 的边界](figures/04-boundaries.svg)

![图 5：取消或失败发生在哪个阶段](figures/05-stop.svg)

入口：[Inbox 状态和投影](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/inbox.ts#L94-L194)、[Agent Loop 生命周期说明](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/README.md)、[取消测试](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/cancel.spec.ts)、[请求错误测试](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/request-error.spec.ts)。调试时至少记 turn、step、attempt 和 toolCallId，切忌只统计 HTTP 请求数量。

## 04 · 模型到底看到了什么：从候选上下文到实际请求

把请求拆成两部分：**本次使用什么模型和工具**，以及**哪些消息实际进入模型历史**。两个部分不应由「界面上展示了什么」反推。

1. **捕获配置。** 预处理阶段选定模型路由，捕获该 Step 的 ToolStep；它固定本步可见工具的定义和 Schema。工具在执行中被注册或更新时，先查本次 Step 捕获的视图，而不是假定立即生效。
2. **组装与接纳。** 系统提示来自系统提示组件和已接纳的状态，候选输入经 agent/pre-step 接纳、拒绝或改写。运行期信息有自己的注入与日志投影规则，不等于把整个 Agent State 序列化发给模型。
3. **准备适配器再写入。** prepareCall 处理适配器拥有的字段和默认值，并绑定本次调用的适配器。准备期取消和已经进入模型流的取消不能按同一个日志形状理解。具体判断看调用前后哪些事件已写，别只看日志里有没有用户输入。
4. **从日志导出历史。** 用会话历史投影构造请求；请求包络变化（如模型或工具列表变化）与单纯系统提示追加不是同一回事。完整 request/header 不必每次重复写。排查重复对话或遗漏上下文，要对照请求包络、投影结果及真正传给适配器的请求。
5. **上下文压缩不是删掉历史事实。** 本文关心的是压缩影响下一次模型所见，以及日志能否解释变化；不要根据 UI 中旧文本是否仍可见来判断模型是否还能看到原始文本。上游重建测试中有针对 compaction 改写重发的场景。

![图 6：实际模型请求的组装与投影](figures/06-context.svg)

跟读：[ToolStep](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/tools/src/step.ts)、[系统提示模块](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/subsystems/system-prompt.md)、[适配器准备位置](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/agent.ts#L598-L659)、[请求重建测试](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/request-reconstruction.spec.ts#L475-L580)。尤其值得读「从日志完整重建请求」那组断言：它检验的是给适配器的请求，而不是聊天气泡是否长得一样。

## 05 · 工具执行：审批与调度不是模型的一句话

工具路径从 [executeToolBatch](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/tools/src/batch.ts#L54-L115) 进入，再看 [ToolExecutionPipeline.prepare](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/tools/src/pipeline.ts#L295-L350)、[dispatch 和 complete](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/tools/src/pipeline.ts#L411-L526)。

1. **解析与识别。** 批处理入口读模型的工具参数和调用标识。区分「参数无法解析」「名称不在本步工具表」和「真正进入工具体后抛错」。处理办法不同，不能都归因于模型胡说。
2. **准入。** 进入前置事件链；遇到需批准的调用，先走审批；拒绝、取消或无法取得审批时，不应执行工具体。单调 guard 还能进一步拒绝，不能把前一个拒绝改成许可。部分文件写入还有位于底层能力的独立边界。
3. **执行与收尾。** 实现入口被执行阶段包裹，超时等横切逻辑可放在这一层。工具返回之后仍有投影、后置钩子及最终归一化；记录给模型的最终结果，不等于工具 body 原封不动返回的对象。
4. **批次调度。** 可并行调用在有上限的池中推进，遇到独占调用，先等前面的并行批次结束；独占完成后再推进后面的调用。单个调用的真实结束顺序可能不同于最后提交结果的顺序。

![图 7：准入、审批、执行、结算](figures/07-tool-pipeline.svg)

![图 8：并行完成与独占屏障](figures/08-batch.svg)

**小例子：** 模型给出「读 A，读 B，独占修改 C，再读回 C」。假定读 B 先完成，修改 C 也不能提早启动；最终阅读会话中的工具结果时，不要用墙钟时间猜模型看到的排序。若审批拒绝修改，找对应的 tool/result，而不是从 UI 有一张 pending 工具卡推断真的写过文件。

**边界练习：** 如果写 C 使用外部 API，返回途中进程退出，工具已执行与结果已落日志之间可能有窗口。给自己的业务工具加请求幂等键、回查或人工核验是工程设计选择，并不是 Harness 自动替你保证恰好一次。

## 06 · 流式预览、已提交日志与 UI 投影

[AssistantStreamAttempt](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/assistant-stream.ts) 把产生中的输出与最后结算连起来；[Agent Loop 的提交位置](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/agent.ts#L468-L556) 决定何时正式记录。

| 你看到的东西 | 来源 | 可以证明什么 |
|---|---|---|
| 正在增长的文字 | agent/assistant-stream 的实时分块 | 有增量到达；不等于已经耐久提交 |
| 成功结算的助手消息 | assistant/message 包含归并后的流记录 | 有助手消息事实可用于会话投影 |
| 失败或未采纳的尝试记录 | assistant/attempt | 能用于排查；不能把它作为模型正式历史 |
| 刷新后看到的对话 | 已提交事件折叠出的界面投影 | 当前界面重建出了什么；不保证和模型投影完全相同 |

![图 9：实时事件与可回放记录两条路径](figures/09-stream.svg)

对 committed end 来说，先有持久提交，再发相应结束帧。硬退出发生在结算之前，屏幕已经显示的片段不必然能找回来。排查「刷新后少半句」时先核对是连接中断、未结算还是投影出了问题，不要先从 SSE 或 WebSocket 猜错误原因。

## 07 · Resume、Fork 到底恢复什么

**Resume** 回到同一个 Session 的已有记录：Agent Loop 通过 SessionData 打开已有会话，根据已存事件重建，并处理允许修复的中断尾部。**Fork** 用选定的事件前缀构造一个新 Session，因此后续分支行为不会继续写到同一个会话身份。两者都不是恢复原来的 JS 调用栈，更不是自动重新触发已发生的外部动作。

![图 10：Resume 与 Fork 的区别](figures/10-resume.svg)

| 出问题的时机 | 正确排查顺序 |
|---|---|
| 新启动找不到旧聊天 | 先查是否按同一会话 ID、同一持久化来源打开，再查是否配置成每次新建 |
| 能看到旧气泡，模型不按旧内容继续 | 对照模型历史投影，不拿 UI 作为模型请求的证据 |
| 日志有 tool/call 没有已提交结果 | 区分框架结算、硬退出和外部系统状态；先核对副作用，别盲重试 |
| 子会话好像继承了不该有的内容 | 查父会话前缀边界、队列和未打开 Step 的认领规则 |
| 关闭后再开报占用 | 查 write handle 是否完成 close 和释放；生命周期不止是删除 registry 项 |

跟读：[Session 接口](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/session/src/session.ts)、[SessionData](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/session-data)、[Resume 测试](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/resume.spec.ts)、[Fork 测试](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/fork-source.spec.ts)。后端如何存父前缀是实现差异；不能把某一个持久化提供者的物理存储行为当公共保证。

## 08 · 四个可以自己复核的源码实验

以下为复现路线，不是本文宣称已实跑的结果。先 checkout 到本文基线，按 [上游贡献说明](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/CONTRIBUTING.md) 准备 Node、pnpm 和依赖。不要在真实业务仓库或有付费副作用的工具上做故障实验。

| 实验 | 输入或测试文件 | 记录什么 | 看到不同结果先查什么 |
|---|---|---|---|
| A：两个模型请求 | 查看 [loop.spec.ts](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/loop.spec.ts) 和 mock adapter；构造先 tool-call 后文本 | turn/start、两次模型输入、工具结果能否在第二次请求里找到 | mock 是否真的返回工具调用；中间是否被拒绝 |
| B：请求重建 | 运行 [request-reconstruction.spec.ts](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/request-reconstruction.spec.ts)，对照 compaction 和新序列测试 | 实际投递请求与日志重建是否一致 | 不要把 request/header 的次数当成调用总数 |
| C：取消 | 运行 [cancel.spec.ts](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/cancel.spec.ts)，观察不同阶段的取消 | turn/end 原因、是否出现消息或尝试、已开的工具是否结算 | 取消在哪一阶段发生，是否保留输入队列 |
| D：退出和恢复 | 运行 [resume.spec.ts](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/resume.spec.ts)；先读恢复和写句柄测试 | Session ID、恢复后历史、失败时写句柄是否释放 | 持久化实现、会话标识、写入是否真正完成 |

依赖已准备好时，可先小范围执行：

~~~bash
pnpm exec vitest run \
  packages/core/agent-loop/tests/loop.spec.ts \
  packages/core/agent-loop/tests/request-reconstruction.spec.ts \
  packages/core/agent-loop/tests/cancel.spec.ts \
  packages/core/agent-loop/tests/resume.spec.ts
~~~

![图 11：从症状选择第一处观测点](figures/11-debug.svg)

## 09 · 读完之后，自己的插件应该接在哪里？

| 目标 | 优先考虑 | 尽量不要 |
|---|---|---|
| 接另一个模型 API | 适配器层、ctx.llm | 把供应商分支硬写进每轮循环 |
| 增加一个查保单能力 | 工具定义、Schema、服务端授权和结果 | 靠提示词限制越权，或让模型直接访问数据库 |
| 替换为一个独立会话后端 | 公共 Agent 契约、生命周期及会话绑定 | 把「可续聊的原生会话」伪装成单次工具调用 |
| 增加运行中观察 | 对应的 agent/* 或能力事件 | 把短暂 UI 状态无差别写入会话历史 |
| 要让一个事实重启后仍可使用 | 明确的 Session 事件和需要的投影 | 只放在进程内变量、实时消息或前端缓存 |

![图 12：改动目标与扩展入口](figures/12-extension.svg)

**动手题：** 设计一个查保单工具，只用合成数据。先让它成为一个会被模型选到的合法工具，再写一个被拒绝的用例，验证没有读到别人的数据；最后在工具返回后观察第二次模型请求。这样可以同时验证工具选择、授权、日志和历史重建，而不是只验证「前端出现了一个回答」。

### 阅读索引

- [锁定的上游提交](https://github.com/deepseek-ai/deepseek-harness/commit/da0d9842537f4ce472691d53ad9467eaa5a0b0a8)
- [官方架构总览](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/architecture.md)
- [工具执行管线](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/tool-execution-pipeline.md)
- [生命周期与时序](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/agent-lifecycle.md)
- [扩展指南](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/cookbook/extension-cookbook.md)

图为重新绘制的教学示意；涉及精确流程与版本行为时，以链接中的源码和测试为准。
