# 03 · 加配置与边界

[教程目录](../README.md) · [下一章：打包安装](../04-install/README.md)

同一个词表，教学环境希望显示例子，简洁模式只显示定义。不复制插件代码，改配置即可。

[Bundle](../example/cordis.patch.yml) 默认设置 includeExample 为 true，[插件 Config](../example/index.js) 也声明了默认值和布尔校验。如果要做实验，在本教程专用目录之外写一个单独的 `hide-example.yml`：

~~~yaml
- id: lesson-glossary
  config:
    includeExample: false
~~~

安装后，从第 4 章 shell 环境运行 `dsh --profile glossary-lab --patch ./hide-example.yml --dump-config`，先确认最终配置，再运行同样带 `--patch` 的启动命令。注意：后写入的补丁替换目标行的整块 config；别假设嵌套字段会自动深度合并。

## 一张表区分三种「没有结果」

| 输入或事件 | 正确结果 | 原因 |
|---|---|---|
| `term: "不存在"` | 成功返回 found=false | 查无词条属于正常业务分支 |
| `term: "   "` | 抛 ToolArgsError | 输入无效，没查词表 |
| 执行前已取消 | 保留 AbortError | 取消不是「查无词条」，也不是建议重试 |

**工具描述不是权限。** 本例从设计上不提供路径、命令或网络参数，所以它不具备这些能力。如果将来把词表换成保险业务查询，把授权和租户范围放进服务层，给工具最小访问能力；不要只写「请不要越权」就当完成了检查。

**精读上游：** [配置指南](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/user/develop/basic/config.md)、[Schema 与错误](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/tools/src/schema.ts#L461-L479)。
