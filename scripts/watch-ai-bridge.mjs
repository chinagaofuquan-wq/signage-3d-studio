import fs from 'node:fs'
import path from 'node:path'

const bridgeDir = path.resolve(process.cwd(), 'public', 'ai-bridge')
const shotsDir = path.join(bridgeDir, 'shots')
const heartbeatPath = path.join(bridgeDir, '.watcher-alive')
const progressPath = path.join(bridgeDir, 'progress.json')
const jobFiles = [
  { mode: 'batch', file: path.join(bridgeDir, 'batch-job.json') },
  { mode: 'single', file: path.join(bridgeDir, 'job.json') },
  { mode: 'rectify', file: path.join(bridgeDir, 'rectify-job.json') }
]

fs.mkdirSync(shotsDir, { recursive: true })

function readJobSafe(filePath) {
  if (!fs.existsSync(filePath)) return null
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'))
  } catch {
    return null
  }
}

function getLatestJob() {
  let latest = null
  for (const item of jobFiles) {
    const data = readJobSafe(item.file)
    if (data && typeof data.submittedAt === 'number') {
      if (!latest || data.submittedAt > latest.data.submittedAt) {
        latest = { mode: item.mode, data }
      }
    }
  }
  return latest
}

function hasValidResultsForJob(job) {
  const minMtime = job.data.submittedAt - 1500
  if (job.mode === 'rectify') {
    const resPath = path.join(bridgeDir, 'rectify-result.jpg')
    if (!fs.existsSync(resPath)) return false
    try {
      return fs.statSync(resPath).mtimeMs >= minMtime
    } catch {
      return false
    }
  }
  const files = fs.existsSync(shotsDir) ? fs.readdirSync(shotsDir) : []
  const shotIds =
    job.mode === 'batch' && Array.isArray(job.data.shots)
      ? job.data.shots.map((s) => s.id)
      : [job.data.shotId || 'default']

  for (const id of shotIds) {
    const matched = files.some((f) => {
      const m = f.match(/^(.+)-result\.(png|jpg|jpeg|webp)$/i)
      if (!m || m[1] !== id) return false
      try {
        return fs.statSync(path.join(shotsDir, f)).mtimeMs >= minMtime
      } catch {
        return false
      }
    })
    if (!matched) return false
  }
  return shotIds.length > 0
}

function touchHeartbeat() {
  try {
    fs.writeFileSync(heartbeatPath, String(Date.now()), 'utf-8')
  } catch {
    // ignore
  }
}

let triggered = false

function emitJobAndExit(job) {
  if (triggered) return
  triggered = true
  const { mode, data } = job
  const shotsSummary =
    mode === 'batch' && Array.isArray(data.shots)
      ? data.shots.map((s) => ({
          id: s.id,
          label: s.label,
          style: s.style,
          sourceImagePath: s.sourceImagePath,
          resultImagePath: s.resultImagePath
        }))
      : [
          {
            id: data.shotId || 'default',
            label: data.label || '当前视角',
            style: data.style,
            sourceImagePath: data.sourceImagePath,
            resultImagePath: data.resultImagePath
          }
        ]

  // 立即更新进度文件通知前端：Antigravity 监听已秒级接单！
  try {
    fs.writeFileSync(
      progressPath,
      JSON.stringify(
        {
          stage: 'received',
          submittedAt: data.submittedAt,
          totalShots: shotsSummary.length,
          completedShots: 0,
          message: `Antigravity 已秒级接单（${shotsSummary.length} 个角度），正在启动香蕉模型并发渲染...`,
          updatedAt: Date.now()
        },
        null,
        2
      ),
      'utf-8'
    )
  } catch {
    // ignore
  }

  console.log(
    JSON.stringify(
      {
        event: 'NEW_AI_RENDER_JOB',
        mode,
        submittedAt: data.submittedAt,
        preferredModel: data.preferredModel,
        imageSize: data.imageSize,
        totalShots: shotsSummary.length,
        shots: shotsSummary
      },
      null,
      2
    )
  )
  process.exit(0)
}

touchHeartbeat()

const ignorePending = process.argv.includes('--ignore-pending')
const initialJob = getLatestJob()
const baseline = initialJob ? initialJob.data.submittedAt : 0

if (!ignorePending && initialJob && !hasValidResultsForJob(initialJob)) {
  emitJobAndExit(initialJob)
}

console.log(JSON.stringify({ event: 'WATCHER_READY', baselineSubmittedAt: baseline }))

const hbTimer = setInterval(touchHeartbeat, 3500)

function checkNow() {
  if (triggered) return
  const latest = getLatestJob()
  if (latest && latest.data.submittedAt > baseline) {
    clearInterval(pollTimer)
    clearInterval(hbTimer)
    try {
      watcher?.close()
    } catch {
      // ignore
    }
    setTimeout(() => emitJobAndExit(latest), 40)
  }
}

// 1. 原生 fs.watch 毫秒级文件事件监听
let watcher = null
try {
  watcher = fs.watch(bridgeDir, (_evt, filename) => {
    if (filename === 'batch-job.json' || filename === 'job.json') {
      checkNow()
    }
  })
} catch {
  // fallback to interval only
}

// 2. 200ms 兜底轮询确保 Windows 文件事件绝不漏报
const pollTimer = setInterval(checkNow, 200)
