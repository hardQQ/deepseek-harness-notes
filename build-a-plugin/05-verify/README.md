# 05 · 测试、排错与下一步

[教程目录](../README.md)

## 先决定你要证明什么

| 验收层 | 本例怎么验证 | 不代表什么 |
|---|---|---|
| 业务函数 | [5 项离线词表测试](../example/test/glossary.test.js) | 不表示宿主已经挂载 |
| 适配契约 | [4 项适配测试](../example/test/adapter.test.js)：真实 defineTool，记录型注册表 | 不等于真实会话里模型会选中工具 |
| 安装与装配 | pack 后用 CLI 安装，dump-config 找到声明 | dump 自己没有运行工具 |
| 真正的会话调用 | 独立 Web Profile 中发测试消息，查工具调用及结果 | 答案看起来对，不一定是它调用的 |

测试命令从 example 目录执行：`npm test` 不用依赖；`npm run test:adapter` 需先安装依赖，不用模型密钥。

**实测记录：** Node.js 24.24.0、pnpm 11.25.0、DSH 0.2.3-alpha.4。5 项词表测试和 4 项适配测试通过；实际打包安装后，确认了配置覆盖、隔离 Web Profile 启动和卸载。未调用收费模型，模型选工具的演示由读者按上一章自主运行。

## 出现故障按层查

- **装完没配置行**：用的是不是同一个 DSH_HOME、Profile、CLI？包里有没有 dsh.bundle.patch？是不是又跑了 `--from-default-profile` 把 Profile 重置了？
- **有配置行却启动失败**：先看 CLI 报错的第一处模块解析、缺失服务或 Config 校验异常。确认固定版本，不要从关掉权限或放宽兼容检查开始。
- **能启动但模型没调用**：确认会话的工具配置与插件可见范围，试着在提示里点名工具，再查工具调用事件。模型可能乐于直接解释术语。
- **有调用但输出为空**：对照输入、found 和 render；再看 includeExample 配置。没有例子不等于没有查到。

## 留一道能测出来的练习

给工具新增一个中文别名「会话」。先加一条失败测试，再让别名归一为 session；验证大小写、空字符串和查无词条这些旧用例不变。下一个项目才把固定 Map 换成一个明确访问范围的业务服务。

**进阶路线：** 扩展的是工具就沿本例；想做 Web 交互卡片应另读[客户端展示扩展](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/cookbook/adding-a-tool.md#web-client-presentation)；想让另一套原生 Agent 承接会话，则先读[插件能力分层](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/user/develop/practice/index.md)与[本仓库 AgentFactory 导读](../../source-guide/02-startup/README.md)，别把持久原生对话塞进一次工具调用。
