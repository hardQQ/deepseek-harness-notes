# 06 · 源码练习

[← 上一章](05-session.md) · [目录](../README.md)

## 把本地源码固定到导读版本

```bash
git clone https://github.com/deepseek-ai/deepseek-harness.git
cd deepseek-harness
git checkout --detach da0d9842537f4ce472691d53ad9467eaa5a0b0a8
```

本章先做静态追踪。打开测试文件定位 fixture、触发动作和断言，再回到产生事件的实现。该提交要求 pnpm 11.28.5、Node.js 24.22.3 以上的 24.x 或 26.13.1 及以上。 [上游根配置](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/package.json)

## 练习一 · 模型到底收到什么

阅读 `request-reconstruction.spec.ts`。找一条有多次请求的测试，给每次请求写下生效的系统提示、工具 schema 和消息列表。再回头找日志里的 `request/header` 与 `request/context`，标出复用头部和写新头部的边界。完成标准是能解释插件或用户输入变化后，哪一段请求会跟着改变。 [重建测试](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/request-reconstruction.spec.ts#L99-L140)

## 练习二 · 推导工具时序

阅读 `batch.ts` 的 `runGroup()`，分别记录调度顺序和结果入日志顺序。把一个批次画成时间线，标出独占调用何时开始。另读 `tool-order.spec.ts`，观察 `request/header` 里工具 schema 的排序规则。这两处分别约束执行顺序和模型看见的声明顺序。 [调度实现](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/tools/src/batch.ts#L108-L235) · [声明顺序测试](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/tool-order.spec.ts)

## 练习三 · 追踪一次取消后恢复

把 `cancel.spec.ts` 和 `resume.spec.ts` 放在一起读。先标出取消发生在哪个 await 左右，再查看断言检查了哪些日志事件。最后写出你会如何在一个简化 Agent 中表示「等待发送」「已由循环认领」「模型已经收到」。把三个阶段分别画出来，能帮助你思考进程退出后应从哪里恢复。 [取消测试](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/cancel.spec.ts#L618-L653) · [恢复测试](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/resume.spec.ts#L1221-L1259)

## 回到自己的 Agent

选一个已有的只读工具，为它写一条假模型响应、一条预期工具结果，并断言第二次模型调用看得见该结果。再添加一个会话重启用例。先测试这条小路径，就能检验自己的实现是否定义了输入接纳、请求快照和持久提交三个边界。
