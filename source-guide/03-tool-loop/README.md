# 03 · 读 README：一步一步跟完调用链

[课程目录](../../README.md) · 上一章：[插件怎么拼成一个运行时](../02-startup/README.md) · 下一章：[模型每次到底看到了什么](../04-context/README.md)

用户发一句话，不代表只会调用模型一次。下面不用猜模型在『想什么』，只跟踪输入、调用、结果和下一次请求。

![用户提问到模型生成摘要](overview.jpg)

![读 README：一步一步跟完调用链：03-turn](../figures/03-turn.svg)

![读 README：一步一步跟完调用链：04-boundaries](../figures/04-boundaries.svg)

### 把整轮拆成可观测的六步

1. 接到用户输入，运行时先进入 Turn；输入要经过预处理，不是每条排队输入立即送进模型。
2. 第一次模型请求带上会话历史和工具描述。模型可返回类似 read_file(path="README.md") 的调用意图。
3. Harness 记录助手输出，随后调度工具。工具自己读取文件，模型没有文件系统句柄。
4. 调用结果以对应的调用 ID 写进会话。假设读回「这是一个车险条款检索 Demo」。
5. 下一次模型请求的历史带上了刚才的工具结果，因此模型有材料写一句话总结。
6. 在没有需要继续处理的工作时收尾。不能把「没有新 tool call」等同于『外部任务成功』。

### Turn、Step、Attempt 看一个反例就懂

整段处理是一个 Turn。典型的工具回路里，可以有一个「模型要求读文件」的 Step，再有一个「模型给出总结」的 Step。如果第一次请求遇到可重试失败并在同一个逻辑请求中重试，它增加的是 Attempt，不一定新增 Step。而首次输入被拒绝，甚至可以有 Turn 边界而没有 Step。读 [turn()](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/agent.ts#L315-L421) 和 [step()](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/agent.ts#L423-L597) 时，分别标记三个计数器。

### 对照：同一条请求在另两套 API 里怎么跑

| 方式 | 谁决定要不要再查工具 | 最容易看到什么 |
|---|---|---|
| Harness | 模型决定调用意图，默认 loop 按工具结果和待处理输入推进 | Session 事件、Step、工具结算 |
| LangChain create_agent | 模型配合框架内置的工具回路 | 用户消息、AI 消息、工具返回、下一条 AI 消息 |
| LangGraph StateGraph | 由你定义条件边；条件可以检查模型是否返回了工具调用 | 这次走了哪个节点和哪条边 |

不要把 Harness Step 等同于 LangGraph super-step；后者是图运行的执行轮次，可能有多个并行节点，也可以没有模型节点。[LangGraph 图 API](https://docs.langchain.com/oss/python/langgraph/graph-api)

### 两段最小代码：为什么这里一套是自主选择，另一套是固定流程？

两个例子都使用同一段模拟 README。下面的框架代码需要安装对应 Python 包并配置一个支持工具调用的模型；这里的模型名需替换，本仓库不带密钥，例子也没有在真实模型上运行。

**LangChain：让模型决定是否读。** 用模型工具回路，应用不写「每条消息都先读 README」的规则。

~~~python
from langchain.agents import create_agent
from langchain_core.tools import tool

@tool
def read_readme() -> str:
    """读取示例项目的 README。"""
    return "这是一个车险条款检索 Demo。"

agent = create_agent(model, tools=[read_readme])  # model 为已配置的聊天模型
result = agent.invoke({
    "messages": [{"role": "user", "content": "读 README，给一句话总结"}]
})
print(result["messages"][-1].content)
~~~

**LangGraph：明确规定先读后答。** 这里故意不给模型工具决定权。程序先取正文，再交给模型，便于看清楚定义边和模型选工具的区别。

~~~python
from typing import TypedDict
from langgraph.graph import StateGraph, START, END

class State(TypedDict, total=False):
    question: str
    body: str
    answer: str

def read(state: State):
    return {"body": "这是一个车险条款检索 Demo。"}

def answer(state: State):
    msg = model.invoke([
        ("system", "只根据提供的项目正文，用一句话回答。"),
        ("human", f"问题：{state['question']}\n正文：{state['body']}"),
    ])
    return {"answer": msg.content}

flow = StateGraph(State)
flow.add_node("read", read)
flow.add_node("answer", answer)
flow.add_edge(START, "read")
flow.add_edge("read", "answer")
flow.add_edge("answer", END)
print(flow.compile().invoke({"question": "这个项目做什么？"})["answer"])
~~~

拿「你好」当反例：第一段的模型可以直接回答；第二段仍然会执行 read，因为程序把边写死了。若你要的是自主 LangGraph，把第一步改成模型节点，再用条件边决定去工具节点还是结束。**对比的是这两段程序选择了什么控制方式，不是两个框架能力的上限。**

## 跟着源码走一遍：从 Inbox 到下一次请求

**第一站：认领不是提交。** [preStep](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/agent.ts#L286-L311) 从 Inbox 认领输入、读取模型选择、捕获工具视图并组装提示。agent/pre-step 可以拒绝或改写。进入 [turn](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/agent.ts#L315-L385) 再看它什么时候写 step/start：这是运行时状态边界，不是收到 UI 消息就立刻写的。

**第二站：模型先给动作，工具后执行。** [step](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/agent.ts#L423-L479) 用预处理产出的决定准备请求。模型流结束后，[输出结算与工具分支](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/src/agent.ts#L548-L585) 先提交助手消息，再过滤其中的 tool-call，交给 ctx.tools.execute。工具结果存在，但没有要求立即结束时，这里返回空的结束理由，让外层继续推进。

**第三站：结束有多个出口。** 没有工具调用可以得到 completed；输出打到 token 上限有独立原因；工具也能通过 concludesTurn 说明这批工作不需再问模型。外层还会再查下一步 Inbox，必要时触发 turn-stopping 钩子；最终在收尾路径写 turn/end。所以业务成功另须用业务结果判定。

| 改一个条件 | 你预计看到什么 |
|---|---|
| 首次输入被拦截 | 有 Turn 边界，但可以没有 step/start |
| 适配器返回可重试错误，恢复策略准许重试 | 同一 Step 里的另一次尝试；不会因此把原用户消息重复接纳 |
| 读文件时用户另发一句补充 | 查 Inbox 接纳时机，已冻结的旧请求不会被原地改写 |
| 模型回复「搞定」但业务查询返回错误 | 可以结束 Turn，但业务失败仍需显式说清 |

对照 [错误恢复测试](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/tests/request-error.spec.ts#L38-L133)：错误恢复不是「捕获所有异常然后重试」。测试特意区分请求失败、中间件自身失败与取消优先级。

**小练习：** 若第一次模型请求重试一次，随后执行一个工具，再由第二个 Step 返回总结，这个例子的计数是 1 Turn、2 Step、3 次模型尝试、1 次工具执行。

**上游源码参考：** [固定版本的源码或说明](https://github.com/deepseek-ai/deepseek-harness/blob/da0d9842537f4ce472691d53ad9467eaa5a0b0a8/packages/core/agent-loop/README.md)。
