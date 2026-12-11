const records = new Map([
  ['agent', {
    definition: '能按照输入决定下一步、使用可用工具并继续处理结果的程序。',
    example: '模型提出读取 README，运行时执行，再由模型总结。',
  }],
  ['tool', {
    definition: '运行时向模型声明的一项可调用能力，包含参数与返回契约。',
    example: 'lesson_glossary 接收术语名，返回定义和例子。',
  }],
  ['session', {
    definition: '承载一段会话相关记录的身份，与单次执行不是一回事。',
    example: '在同一个 Session 中先问 Agent 是什么，再追问工具是什么。',
  }],
])

export function normalizeTerm(value) {
  if (typeof value !== 'string' || value.length > 80) {
    throw new TypeError('term must be a string of at most 80 characters')
  }
  const term = value.trim().toLowerCase()
  if (term === '') throw new TypeError('term must not be blank')
  return term
}

export function lookupTerm(value, includeExample = true) {
  const term = normalizeTerm(value)
  const record = records.get(term)
  return {
    term,
    found: record !== undefined,
    definition: record?.definition ?? '',
    example: includeExample ? record?.example ?? '' : '',
  }
}
