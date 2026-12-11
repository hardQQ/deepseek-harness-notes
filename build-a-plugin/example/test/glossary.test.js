import assert from 'node:assert/strict'
import test from 'node:test'
import { lookupTerm } from '../glossary.js'

test('normalizes whitespace and case', () => {
  const value = lookupTerm('  AgEnT ')
  assert.equal(value.term, 'agent')
  assert.equal(value.found, true)
  assert.match(value.definition, /工具/)
})
test('returns an honest miss instead of inventing a result', () => {
  assert.deepEqual(lookupTerm('UNKNOWN'), {term:'unknown', found:false, definition:'', example:''})
})
test('can omit examples without changing the result shape', () => {
  const result = lookupTerm('tool', false)
  assert.equal(result.found, true)
  assert.equal(result.example, '')
})
test('rejects blank, non-string, and too-long terms', () => {
  for (const input of [' ', 12, 'a'.repeat(81)]) assert.throws(() => lookupTerm(input), TypeError)
})
test('a caller cannot mutate future lookup results', () => {
  const first = lookupTerm('session')
  first.definition = 'changed'
  assert.notEqual(lookupTerm('session').definition, first.definition)
})
