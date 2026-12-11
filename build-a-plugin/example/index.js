import { defineTool, ToolArgsError } from '@deepseek-ai/dsh-tools'
import Schema from '@deepseek-ai/schemastery'
import { lookupTerm, normalizeTerm } from './glossary.js'

export const name = 'lesson-glossary'
export const inject = ['tools']
export const Config = Schema.object({
  includeExample: Schema.boolean().default(true),
})

export function apply(ctx, config) {
  ctx.tools.register(defineTool({
    name: 'lesson_glossary',
    description: '从本地教学词表查术语。需要精确定义时使用；不联网，不读取文件。',
    parameters: {
      term: { type: 'string', required: true, description: '术语名，例如 agent、tool、session' },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          term: { type: 'string', required: true },
          found: { type: 'boolean', required: true },
          definition: { type: 'string', required: true },
          example: { type: 'string', required: true },
        },
      },
      render(_args, value) {
        const text = value.found
          ? [value.definition, value.example && '例子：' + value.example].filter(Boolean).join('\n')
          : '本地教学词表没有这个术语。'
        return [{ type: 'text', text }]
      },
    },
    async execute({ term }, exec) {
      exec.signal.throwIfAborted()
      let normalized
      try {
        normalized = normalizeTerm(term)
      } catch {
        throw new ToolArgsError(['term 必须非空且最多 80 个字符'])
      }
      return lookupTerm(normalized, config.includeExample)
    },
  }))
}
