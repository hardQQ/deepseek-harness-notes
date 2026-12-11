"""Standalone teaching example, not an implementation of any Agent framework."""
POLICY_TEXT = "这是一个车险条款检索 Demo。"


def fake_model(messages):
    first = messages[0]["content"]
    if first == "你好":
        return {"role": "assistant", "content": "你好！"}
    if messages[-1]["role"] == "tool":
        tool_result = messages[-1]
        if tool_result["ok"]:
            return {"role": "assistant", "content": "项目摘要：" + tool_result["content"]}
        return {"role": "assistant", "content": "读取未获授权，没有读取文件。"}
    return {"role": "assistant", "tool": "read_readme", "call_id": "call-1"}


def run(text, allowed):
    messages = [{"role": "user", "content": text}]
    model_inputs, tool_executions = [], 0
    for _ in range(4):
        model_inputs.append([msg.copy() for msg in messages])
        reply = fake_model(messages)
        messages.append(reply)
        if "tool" not in reply:
            return model_inputs, tool_executions, messages
        assert reply["tool"] == "read_readme"
        tool_executions += int(allowed)
        messages.append({"role": "tool", "call_id": reply["call_id"], "ok": allowed,
                         "content": POLICY_TEXT if allowed else "denied"})
    raise RuntimeError("teaching loop exceeded its model-call budget")


inputs, calls, messages = run("请总结 README", True)
assert (len(inputs), calls) == (2, 1)
assert inputs[1][-1] == {"role": "tool", "call_id": "call-1", "ok": True, "content": POLICY_TEXT}
assert POLICY_TEXT in messages[-1]["content"]
print("PASS 1: 工具结果进入第二次模型请求")

inputs, calls, messages = run("你好", False)
assert (len(inputs), calls) == (1, 0)
print("PASS 2: 问候不执行工具")

inputs, calls, messages = run("请总结 README", False)
assert (len(inputs), calls) == (2, 0)
assert inputs[1][-1]["ok"] is False and POLICY_TEXT not in messages[-1]["content"]
print("PASS 3: 拒绝后工具未执行，模型看见拒绝结果")
