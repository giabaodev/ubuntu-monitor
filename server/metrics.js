import { cpus, hostname, loadavg, release, uptime } from 'node:os'
import { readFile, statfs } from 'node:fs/promises'
import { setTimeout } from 'node:timers/promises'

export function cpuCounters(stat) {
  const [, user, nice, system, idle, iowait, irq, softirq, steal] =
    stat.trim().split('\n')[0].trim().split(/\s+/).map(Number)
  return {
    idle: idle + iowait,
    total: user + nice + system + idle + iowait + irq + softirq + steal,
  }
}

export function cpuUsage(previous, current) {
  const total = current.total - previous.total
  const idle = current.idle - previous.idle
  return total > 0 ? Math.max(0, Math.min(100, 100 * (total - idle) / total)) : 0
}

export function parseMemory(meminfo) {
  const values = Object.fromEntries(
    [...meminfo.matchAll(/^(\w+):\s+(\d+) kB$/gm)].map(([, key, value]) => [key, Number(value) * 1024]),
  )
  const total = values.MemTotal
  const available = values.MemAvailable
  return { total, used: total - available, available }
}

export async function collectMetrics(storagePath) {
  const previous = cpuCounters(await readFile('/proc/stat', 'utf8'))
  const [current, meminfo, disk] = await Promise.all([
    delayAndReadCpu(),
    readFile('/proc/meminfo', 'utf8'),
    statfs(storagePath),
  ])
  const processors = cpus()
  return {
    timestamp: Date.now(),
    host: {
      name: hostname(), kernel: release(), uptime: uptime(), load: loadavg(),
    },
    cpu: {
      usage: cpuUsage(previous, current),
      cores: processors.length,
      model: processors[0]?.model.trim() ?? null,
    },
    memory: parseMemory(meminfo),
    storage: {
      path: storagePath,
      total: disk.blocks * disk.bsize,
      used: (disk.blocks - disk.bfree) * disk.bsize,
      available: disk.bavail * disk.bsize,
    },
  }
}

async function delayAndReadCpu() {
  await setTimeout(250)
  return cpuCounters(await readFile('/proc/stat', 'utf8'))
}
