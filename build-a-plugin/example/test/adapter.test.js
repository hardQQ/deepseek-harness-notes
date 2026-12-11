import assert from 'node:assert/strict'
import test from 'node:test'
import { apply, inject } from '../index.js'

function capture(includeExample) {
  const registered = []
  apply({tools:{register: tool => registered.push(tool)}}, {includeExample})
  assert.equal(registered.length, 1)
  return registered[0]
}

test('declares the registry dependency and exposes the real generated schema', () => {
  assert.deepEqual(inject, ['tools'])
  const tool = capture(true)
  assert.equal(tool.name, 'lesson_glossary')
  assert.deepEqual(tool.parameters.required, ['term'])
  assert.equal(tool.parameters.properties.term.type, 'string')
})
test('the official wrapper rejects missing and wrong argument types', async () => {
  const tool = capture(true)
  const ctx = {signal: new AbortController().signal}
  for (const args of [{}, {term: 123}, {term: ' '}]) {
    await assert.rejects(tool.execute(args, ctx), {name:'ToolArgsError'})
  }
})
test('executes and renders the canonical result separately', async () => {
  const tool = capture(false)
  const args = {term:' SESSION '}
  const value = await tool.execute(args, {signal: new AbortController().signal})
  assert.equal(value.found, true)
  assert.equal(value.example, '')
  assert.deepEqual(tool.output.render(args, value), [{type:'text', text:value.definition}])
})
test('pre-aborted execution preserves the cancellation reason', async () => {
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(capture(true).execute({term:'agent'}, {signal:controller.signal}), {name:'AbortError'})
})
