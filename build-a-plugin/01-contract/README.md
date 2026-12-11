# 01 · 插件、Bundle、Profile

[教程目录](../README.md) · [下一章：写工具](../02-tool/README.md)

你在一个独立的 Web Profile 里装了词表插件，原来的 Web Profile 不该因此多出一个工具。理解这种隔离，先把下面三个词分清。

| 对象 | 本例的位置 | 一句话 |
|---|---|---|
| Plugin | [index.js](../example/index.js) | 一个可被 Cordis 加载的模块，导出 apply 等约定 |
| Bundle | [package.json](../example/package.json) 和 [cordis.patch.yml](../example/cordis.patch.yml) | 要交给别人安装的 npm 包，附一层配置补丁 |
| Profile | CLI 创建的 glossary-lab | 宿主启动时选择的一套 Bundle 和配置 |

## 从启动到注册

1. 启动配置选中 Profile，找出它声明的 Bundle。
2. Bundle 的 package.json 通过 dsh.bundle.patch 指向 YAML。补丁把一个插件声明插进最终配置树。
3. Cordis 解析模块。模块声明 inject 为 tools，所以注册使用的是宿主提供的工具服务；不是自己再 new 一套 Agent。
4. 依赖就绪后调用 apply。插件向 ctx.tools 注册能力；模型真正发请求时，宿主再决定本步有哪些工具可见。
5. 插件作用域释放时，随作用域注册的工具也会撤销。写定时器或打开连接时，要有相应释放逻辑；本例没有这些资源。

**最容易混的名字：** npm 包名 `dsh-lesson-glossary` 用来解析模块；补丁行 ID `lesson-glossary` 用来覆盖配置；模型看到的工具名是 `lesson_glossary`。这三个名字的职责不同。

**源码去哪看：** [官方首个插件指南](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/user/develop/basic/index.md)、[Profile 合并](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/boot/app-boot/src/profile-context.ts#L75-L86)、[工具服务](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/tools/src/index.ts)。可回看[导读第 2 章](../../source-guide/02-startup/README.md)的 AgentFactory 图：加工具和换掉整个 Agent 实现不是一件事。
