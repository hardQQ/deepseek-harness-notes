# 08 · 动手：用一组案例复核，不靠背概念

[课程目录](../../README.md) · 上一章：[重启、续聊与分叉：到底恢复什么](../07-resume/README.md)

前面已经讲过术语，现在把它们落到四个可观察场景。先跑不联网的教学脚本，再看固定版本的上游测试；遇到陌生函数，从事件和图反查对应实现。

![三个离线练习的验收点](overview.png)

![动手：用一组案例复核，不靠背概念：11-debug](../figures/11-debug.png)

![动手：用一组案例复核，不靠背概念：12-extension](../figures/12-extension.png)

### 不调模型，也能先跑通本章

用 Python 3 执行 python 08-labs/mock_loop.py（从课程目录执行）。脚本模拟两个模型尝试、一次工具调用和最终回答，另覆盖直接回答和审批拒绝。它没有安装依赖、不读取真实 README、不消耗模型额度，目的是证明『工具结果进了第二次调用』。**它不是 Harness、LangChain 或 LangGraph 的实际输出。**

### 再读原项目测试

| 用例 | 读哪里 | 自己验证什么 |
|---|---|---|
| 工具结果传入下一次模型请求 | [loop.spec.ts](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/loop.spec.ts) | 每次调用的输入，不只看末尾的文字 |
| 压缩与请求重建 | [request-reconstruction.spec.ts](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/request-reconstruction.spec.ts) | 日志重建出来的请求与实际发送是否一致 |
| 停止执行 | [cancel.spec.ts](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/cancel.spec.ts) | 最终状态与未结算工具，而不是按钮反没反应 |
| 重启恢复 | [resume.spec.ts](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/resume.spec.ts) | 会话身份、持久化数据、重开的行为 |

按上游 [贡献指南](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/CONTRIBUTING.md) 准备工具链后，可从上游仓库执行 pnpm exec vitest run 并指定相应文件。本文验证了教学脚本和链接，没有声称运行这批上游测试。

### 综合题：查一张模拟保单

把 README 替换成训练用的 JSON，覆盖三条：① 普通问候不调工具；② 当前测试用户的模拟保单经业务工具查出；③ 别人的保单不返回。做 Harness 插件时看 ctx.tools 与会话结果，做 LangChain 时看 Agent 的工具定义和中间件，用 LangGraph 自定义时看授权是否在工具节点之前或工具内部硬性执行。不要拿提示词当权限边界。

**读完能说清什么？** 你可以用一句话讲给别人听：『模型选择动作，运行时检查并执行，业务工具提供可核验事实；会话日志和状态机制决定重启后能找回什么。』

## 加一个源码阅读实验：证明「模型选了」与「工具执行了」不同

从教学脚本运行结果出发，再对照 [真实调用位置](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/agent.ts#L548-L585) 与 [真实工具批次](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/tools/src/batch.ts#L138-L179)。教学脚本把三个角色分开：假模型产生动作，运行循环检查允许与否，工具结果送回模型。真实运行时增加了作用域、权限、日志和重试，但这三段职责可以一一观察。

| 你要验证的命题 | 最小验收证据 | 容易误判的替代指标 |
|---|---|---|
| 模型决定读取 | 第一次模型输出带工具名和调用 ID | 最终文本声称读过文件 |
| 运行时拒绝后没有执行 | 工具体计数仍为 0，模型收到拒绝 | 审批弹窗闪了一下 |
| 结果进入下一次模型请求 | 第二次请求包含对应调用 ID 与返回内容 | 聊天页面上出现过一张结果卡 |
| 两个工具并行但结果有序 | 工具体结束顺序与日志结果提交顺序分别记录 | 假设日志出现次序就是执行次序 |

### 带答案的复盘

**问：我能否用这个独立脚本证明 DeepSeek Harness 上游真的这样运行？** 不能。用教学脚本验证概念，用真实源码和 upstream tests 验证具体行为。公开发布时把「读代码得出的结论」「本仓库实跑结果」「未运行的上游测试」分开写。

**问：如果只想加一个『查天气』工具，要不要重写循环？** 不用。按前两章的原则从工具扩展点开始。只有在要改变根本的运行方式时，再讨论 AgentFactory 或自定义图。

**上游源码参考：** [固定版本的源码或说明](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/cookbook/extension-cookbook.md)。

[打开本章 Python 示例](mock_loop.py)
