import assert from 'node:assert/strict'
import test from 'node:test'
import { cpuCounters, cpuUsage, parseMemory } from './metrics.js'

test('CPU usage uses the aggregate delta and counts I/O wait as idle', () => {
  const before = cpuCounters('cpu  10 0 5 20 3 0 0 0 2 0\ncpu0 10 0 5 20 3 0 0 0')
  const after = cpuCounters('cpu  12 0 7 24 5 0 0 0 3 0')
  assert.equal(cpuUsage(before, after), 40)
  assert.equal(cpuUsage(after, after), 0)
})

test('RAM usage subtracts the kernel estimate of available memory', () => {
  const memory = parseMemory('MemTotal:  1000 kB\nMemFree:  100 kB\nMemAvailable:  650 kB\n')
  assert.deepEqual(memory, { total: 1024000, used: 358400, available: 665600 })
})
