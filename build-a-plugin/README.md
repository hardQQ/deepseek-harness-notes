# 从零开发 DeepSeek Harness 插件

**把一个普通 JavaScript 函数，变成官方 Harness 里模型能调用的工具。**

| 适合谁 | 怎么学 | 学完能做什么 |
|---|---|---|
| 会一点 JavaScript、Python 或 Java，首次写 Harness 插件 | 先跑离线测试，再读代码、打包、安装 | 写自己的工具，区分参数、执行、返回和配置，并定位「装了却调用不了」 |

我们只做一件小事：输入 `session`，让 `lesson_glossary` 返回本地词表的定义和例子。不改 Harness 源码，不重写 Agent 循环，不读文件、不发网络请求，也不要求你提供 API Key 才能开始学。

![插件从 npm 包进入 Harness，以及工具结果如何回到模型](figures/plugin-flow.svg)

## 先跑起来

从本目录执行。需要 Node.js 24.22.3+（24.x）；这一步不用装依赖。

~~~bash
cd example
npm test
~~~

5 项本地词表测试应通过。要验证真实 Harness 的工具封装，再执行：

~~~bash
npm install --ignore-scripts
npm run test:adapter
~~~

想把它装进 Harness，直接跳到[第 4 章](04-install/README.md)。示例锁定 **DSH 0.2.3-alpha.4**，与[源码导读](../README.md)一致。它是教学用第三方示例，不是 DeepSeek 官方插件。

## 学习路线

| 章节 | 读完会做什么 |
|---|---|
| [01 · 插件、Bundle、Profile](01-contract/README.md) | 看懂一行配置怎么变成运行中的插件 |
| [02 · 写第一个工具](02-tool/README.md) | 把本地函数包装成模型可以调用的工具 |
| [03 · 加配置与边界](03-config/README.md) | 不改代码切换配置；区分查不到和执行失败 |
| [04 · 打包、安装、卸载](04-install/README.md) | 用独立 Profile 在官方 Harness 验证 |
| [05 · 测试、排错与下一步](05-verify/README.md) | 从注册、模型可见性、参数到结果逐层排查 |

源码从 [example/index.js](example/index.js) 开始；词表在 [example/glossary.js](example/glossary.js)。Hub、Web 专用面板、替换 AgentFactory 均不在本例范围。先学会加一项能力，再考虑接 Claude Code 或 Codex 原生会话。
