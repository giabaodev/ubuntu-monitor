import { useEffect, useState } from 'react'
import { Activity, Clock3, Cpu, HardDrive, MemoryStick, RefreshCw, Server } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const POLL_INTERVAL = 3000
const HISTORY_DURATION = 5 * 60 * 1000
const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })
const time = new Intl.DateTimeFormat('vi-VN', { timeStyle: 'medium' })
const percentage = (used, total) => total > 0 ? used / total * 100 : 0

function bytes(value) {
  if (value == null) return '—'
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB']
  const index = Math.min(units.length - 1, Math.max(0, Math.floor(Math.log(value || 1) / Math.log(1024))))
  return `${number.format(value / 1024 ** index)} ${units[index]}`
}

function uptime(seconds) {
  if (seconds == null) return '—'
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor(seconds / 3600) % 24
  const minutes = Math.floor(seconds / 60) % 60
  return [days && `${days} ngày`, hours && `${hours} giờ`, `${minutes} phút`].filter(Boolean).join(' ')
}

function useMetrics() {
  const [snapshot, setSnapshot] = useState(null)
  const [history, setHistory] = useState([])
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(true)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const lifecycle = new AbortController()
    let timer

    async function poll() {
      try {
        const signal = AbortSignal.any([lifecycle.signal, AbortSignal.timeout(5000)])
        const response = await fetch('/api/metrics', { signal })
        if (!response.ok) {
          const body = await response.json().catch(() => null)
          throw new Error(body?.error || 'Máy chủ chưa sẵn sàng.')
        }
        const data = await response.json()
        if (lifecycle.signal.aborted) return
        setSnapshot(data)
        setHistory((samples) => [
          ...samples.filter((sample) => sample.timestamp < data.timestamp && sample.timestamp >= data.timestamp - HISTORY_DURATION),
          { timestamp: data.timestamp, cpu: data.cpu.usage, ram: percentage(data.memory.used, data.memory.total) },
        ])
        setError('')
      } catch (cause) {
        if (lifecycle.signal.aborted) return
        setError(cause.name === 'TypeError' || cause.name === 'TimeoutError'
          ? 'Không kết nối được với API.' : cause.message)
      } finally {
        if (!lifecycle.signal.aborted) {
          setRefreshing(false)
          timer = window.setTimeout(poll, POLL_INTERVAL)
        }
      }
    }

    poll()
    return () => {
      lifecycle.abort()
      window.clearTimeout(timer)
    }
  }, [revision])

  return {
    snapshot, history, error, refreshing,
    refresh() {
      setRefreshing(true)
      setRevision((value) => value + 1)
    },
  }
}

function Metric({ label, icon: Icon, value, description, usage, color }) {
  return (
    <Card className="metric">
      <CardHeader className="metric-header">
        <CardTitle className="metric-label">{label}</CardTitle>
        <span className={`metric-icon ${color}`}><Icon size={18} aria-hidden="true" /></span>
      </CardHeader>
      <CardContent>
        <div className="metric-value">{value}</div>
        <div className="metric-description">{description}</div>
        {usage != null && <progress className={color} aria-label={label} max="100" value={usage} />}
      </CardContent>
    </Card>
  )
}

function UsageChart({ history }) {
  const width = 800
  const height = 190
  const latest = history.at(-1)?.timestamp
  const start = latest - HISTORY_DURATION
  const x = (sample) => width * (sample.timestamp - start) / HISTORY_DURATION
  const y = (sample, key) => height * (1 - sample[key] / 100)
  function line(key) {
    return history.map((sample, index) => {
      const previous = history[index - 1]
      const command = previous && sample.timestamp - previous.timestamp < POLL_INTERVAL * 3 ? 'L' : 'M'
      return `${command}${x(sample)},${y(sample, key)}`
    }).join(' ')
  }

  return (
    <Card>
      <CardHeader className="chart-header">
        <div>
          <CardTitle>Sử dụng tài nguyên</CardTitle>
          <p className="muted chart-description">CPU và RAM trong 5 phút gần nhất</p>
        </div>
        <div className="legend"><span className="lime">CPU</span><span className="violet">RAM</span></div>
      </CardHeader>
      <CardContent>
        <div className="chart">
          <div className="y-labels">{[100, 75, 50, 25, 0].map((tick) => <span key={tick}>{tick}%</span>)}</div>
          <div className="plot">
            <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" role="img" aria-label="Biểu đồ phần trăm sử dụng CPU và RAM">
              {[0, .25, .5, .75, 1].map((tick) => (
                <line key={tick} x1="0" x2={width} y1={height * tick} y2={height * tick} className="grid-line" />
              ))}
              {['cpu', 'ram'].map((key) => (
                <path key={key} d={line(key)} className={key === 'cpu' ? 'lime' : 'violet'} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
              ))}
            </svg>
            {history.length < 2 && <span className="chart-empty">{history.length ? 'Đang thu thập số liệu…' : 'Chưa có số liệu'}</span>}
          </div>
          <div className="x-labels"><span>5 phút trước</span><span>Mẫu mới nhất</span></div>
        </div>
      </CardContent>
    </Card>
  )
}

export default function App() {
  const { snapshot, history, error, refreshing, refresh } = useMetrics()
  const { host, cpu, memory, storage } = snapshot || {}
  const cpuUsage = cpu?.usage
  const ramUsage = memory && percentage(memory.used, memory.total)
  const diskUsage = storage && percentage(storage.used, storage.total)
  const percentText = (value) => value == null ? '—' : `${number.format(value)}%`

  return (
    <>
      <header className="topbar">
        <div className="shell topbar-inner">
          <div className="brand"><span className="brand-icon"><Activity size={21} aria-hidden="true" /></span> Ubuntu Monitor</div>
          <span className={`status ${error ? 'offline' : snapshot ? 'online' : ''}`} role="status">
            {error ? 'Mất kết nối' : snapshot ? 'Đang theo dõi' : 'Đang kết nối'}
          </span>
        </div>
      </header>
      <main className="shell main">
        <div className="page-header">
          <div>
            <div className="host-label"><Server size={15} aria-hidden="true" /> {host?.name || 'Ubuntu Server'}</div>
            <h1>Tổng quan hệ thống</h1>
          </div>
          <div className="refresh">
            <span className="muted">{snapshot ? `Cập nhật lúc ${time.format(snapshot.timestamp)}` : 'Tự cập nhật mỗi 3 giây'}</span>
            <Button onClick={refresh} disabled={refreshing} aria-label="Làm mới số liệu">
              <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" /> Làm mới
            </Button>
          </div>
        </div>
        {error && <p className="error" role="alert">{error}{snapshot && ' Đang hiển thị mẫu gần nhất.'}</p>}
        <div className="metric-grid">
          <Metric label="CPU" icon={Cpu} value={percentText(cpuUsage)} description={cpu ? `${cpu.cores} luồng xử lý` : 'Mức sử dụng bộ xử lý'} usage={cpuUsage} color="lime" />
          <Metric label="Bộ nhớ RAM" icon={MemoryStick} value={percentText(ramUsage)} description={memory ? `${bytes(memory.used)} / ${bytes(memory.total)}` : 'Đã dùng / Tổng dung lượng'} usage={ramUsage} color="violet" />
          <Metric label="Ổ đĩa" icon={HardDrive} value={percentText(diskUsage)} description={storage ? `${bytes(storage.used)} / ${bytes(storage.total)}` : 'Đã dùng / Tổng dung lượng'} usage={diskUsage} color="orange" />
          <Metric label="Thời gian hoạt động" icon={Clock3} value={uptime(host?.uptime)} description="Từ lần khởi động gần nhất" color="blue" />
        </div>
        <div className="detail-grid">
          <UsageChart history={history} />
          <Card>
            <CardHeader><CardTitle>Thông tin máy chủ</CardTitle></CardHeader>
            <CardContent>
              <dl className="details">
                <div><dt>Hostname</dt><dd>{host?.name || '—'}</dd></div>
                <div><dt>Kernel</dt><dd>{host?.kernel || '—'}</dd></div>
                <div><dt>Bộ xử lý</dt><dd>{cpu?.model || '—'}</dd></div>
                <div><dt>Tải trung bình (1 / 5 / 15 phút)</dt><dd>{host?.load.map((load) => load.toFixed(2)).join(' / ') || '—'}</dd></div>
                <div><dt>Đường dẫn lưu trữ</dt><dd>{storage?.path || '—'}</dd></div>
                <div><dt>Dung lượng còn khả dụng</dt><dd>{bytes(storage?.available)}</dd></div>
              </dl>
            </CardContent>
          </Card>
        </div>
      </main>
    </>
  )
}
