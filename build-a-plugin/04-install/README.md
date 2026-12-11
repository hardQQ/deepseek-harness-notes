# 04 · 打包、安装、卸载

[教程目录](../README.md) · [下一章：测试排错](../05-verify/README.md)

三个验收点分别是：**包里有文件 → Profile 里有声明 → Web 能加载**。只有最后在聊天中看到调用，才能再确认模型实际选中了工具。

## 1. 准备版本与隔离环境

需要平台支持的 Node.js 24.x（至少 24.22.3）、npm、pnpm，及官方 CLI 0.2.3-alpha.4。安装示例：

~~~bash
npm install -g @deepseek-ai/dsh@0.2.3-alpha.4
dsh --version
pnpm --version
~~~

以下命令针对 macOS/Linux 的 shell。保持同一个终端，从本教程目录进入 example，再使用新的 DSH_HOME，以免改动你平常使用的 Web/Desktop 环境：

~~~bash
cd example
export DSH_HOME="$(mktemp -d)"
dsh --profile glossary-lab --from-default-profile web --dump-config > /dev/null
~~~

**只初始化一次。** `--from-default-profile` 会替换同名自定义 Profile；后续重启或升级不要再带它，否则安装清单和 Profile 配置会被重置。不需要把自己的现用 Profile 指到这里。

## 2. 把包安装到专用 Profile

~~~bash
npm pack --dry-run
npm pack
dsh plugin --profile glossary-lab add "$PWD/dsh-lesson-glossary-0.1.0.tgz"
dsh --profile glossary-lab --dump-config | grep -A4 'id: lesson-glossary'
~~~

包里应有 package.json、index.js、glossary.js、cordis.patch.yml。并不需要发布到 npm。本地测试源码不在分发白名单内。包的 engines.dsh 固定为本教程验证的版本，换其他版本需要单独验证，而不是放宽范围蒙混过关。

## 3. 启动，观察工具确实被调用

~~~bash
dsh --profile glossary-lab --host 127.0.0.1 --port 3080 --no-open
~~~

用终端打印的本机访问地址打开 Web 页面；如果地址带一次启动的访问令牌，不要把完整地址发给别人。如果要发实际聊天请求，按官方界面配置自己的模型凭据；真实请求可能产生费用。不要把密钥填进公开仓库或教程 YAML。

在支持普通工具调用的会话里输入：**「请调用 lesson_glossary 查询 session，把工具返回的定义和例子告诉我。」** 找到调用记录，再试一个不存在的术语。关闭浏览器不等于卸载插件；先停止实验服务，再执行：

~~~bash
dsh plugin --profile glossary-lab remove dsh-lesson-glossary
dsh --profile glossary-lab --dump-config | grep 'id: lesson-glossary'
~~~

最后一条预期没有输出，grep 返回 1 表示未匹配。这里只移除实验 Profile 的安装，不触碰你的其它配置。

**精读上游：** [Bundle 安装与配置顺序](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/docs/user/develop/basic/publish.md)、[CLI 参数](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/apps/cli/reference/README.md)。
