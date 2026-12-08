import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import http from 'node:http'
import https from 'node:https'
import path from 'node:path'
import tls from 'node:tls'
import { execSync } from 'node:child_process'

interface BridgeShotPayload {
  id: string
  label: string
  baseImageDataUrl: string
  englishPrompt: string
  chinesePrompt: string
  negativePrompt: string
  style: string
  pose: {
    azimuthDeg: number
    elevationDeg: number
    distance: number
    heightOffset: number
  }
  config: Record<string, unknown>
}

function parseDataUrl(dataUrl: string): { ext: string; buffer: Buffer } {
  const match = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/)
  if (!match) {
    return { ext: 'png', buffer: Buffer.from(dataUrl, 'base64') }
  }
  const rawExt = match[1].toLowerCase()
  const ext = rawExt === 'jpeg' ? 'jpg' : rawExt
  return { ext, buffer: Buffer.from(match[2], 'base64') }
}

/**
 * 读取标准系统代理配置（环境变量优先，其次在 Windows 下读取系统 Internet Settings 启用状态）
 */
function detectSystemHttpProxy(): string | null {
  const envProxy =
    process.env.HTTPS_PROXY ||
    process.env.https_proxy ||
    process.env.HTTP_PROXY ||
    process.env.http_proxy ||
    process.env.ALL_PROXY
  if (envProxy && /^https?:\/\//i.test(envProxy.trim())) {
    return envProxy.trim()
  }
  if (process.platform === 'win32') {
    try {
      const out = execSync(
        'reg query "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings" /v ProxyEnable & reg query "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings" /v ProxyServer',
        { encoding: 'utf-8', timeout: 1500, stdio: ['ignore', 'pipe', 'ignore'] }
      )
      const enabled = /ProxyEnable\s+REG_DWORD\s+0x1\b/i.test(out)
      const m = out.match(/ProxyServer\s+REG_SZ\s+([^\r\n]+)/i)
      if (enabled && m?.[1]) {
        const raw = m[1].trim()
        const httpsPart = raw
          .split(';')
          .map((s) => s.trim())
          .find((s) => s.startsWith('https=') || s.startsWith('http=') || !s.includes('='))
        if (httpsPart) {
          const hostPort = httpsPart.includes('=') ? httpsPart.split('=')[1] : httpsPart
          if (hostPort && !hostPort.startsWith('socks')) {
            return /^https?:\/\//i.test(hostPort) ? hostPort : `http://${hostPort}`
          }
        }
      }
    } catch {
      // 未启用系统代理时静默回退直连
    }
  }
  return null
}

/**
 * 服务端代理转发外部 AI 接口请求（彻底解决浏览器 CORS 跨域拦截，并自动支持本地 HTTP/HTTPS 系统代理隧道）
 */
function forwardUpstreamRequest(opts: {
  targetUrl: string
  method: string
  headers: Record<string, string>
  body?: Buffer
  proxyUrl?: string | null
  timeoutMs?: number
}): Promise<{ status: number; headers: Record<string, string>; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const target = new URL(opts.targetUrl)
    const isHttps = target.protocol === 'https:'
    const targetPort = Number(target.port) || (isHttps ? 443 : 80)
    const timeoutMs = opts.timeoutMs ?? 120000
    const isLocalTarget =
      target.hostname === '127.0.0.1' || target.hostname === 'localhost'
    const activeProxy = !isLocalTarget ? opts.proxyUrl || detectSystemHttpProxy() : null

    const reqHeaders: Record<string, string | number> = { ...opts.headers }
    if (opts.body) {
      reqHeaders['Content-Length'] = opts.body.length
    }

    const handleIncoming = (res: http.IncomingMessage) => {
      const chunks: Buffer[] = []
      res.on('data', (c: Buffer | string) => chunks.push(typeof c === 'string' ? Buffer.from(c) : c))
      res.on('end', () => {
        const outHeaders: Record<string, string> = {}
        for (const [k, v] of Object.entries(res.headers)) {
          if (typeof v === 'string') outHeaders[k] = v
        }
        resolve({
          status: res.statusCode ?? 502,
          headers: outHeaders,
          body: Buffer.concat(chunks)
        })
      })
      res.on('error', reject)
    }

    if (activeProxy && isHttps) {
      let proxy: URL
      try {
        proxy = new URL(activeProxy)
      } catch {
        reject(new Error(`无效的本地代理地址：${activeProxy}`))
        return
      }
      const connectReq = http.request({
        host: proxy.hostname,
        port: Number(proxy.port) || 8080,
        method: 'CONNECT',
        path: `${target.hostname}:${targetPort}`,
        timeout: 15000
      })
      connectReq.on('connect', (res, socket) => {
        if (res.statusCode !== 200) {
          socket.destroy()
          reject(new Error(`本地代理 CONNECT 隧道握手失败（HTTP ${res.statusCode}）`))
          return
        }
        const tlsSocket = tls.connect({
          socket,
          servername: target.hostname
        })
        const upReq = https.request(
          {
            hostname: target.hostname,
            port: targetPort,
            path: target.pathname + target.search,
            method: opts.method,
            headers: reqHeaders,
            createConnection: () => tlsSocket,
            timeout: timeoutMs
          },
          handleIncoming
        )
        upReq.on('timeout', () => upReq.destroy(new Error('请求上游 AI 模型超时')))
        upReq.on('error', reject)
        if (opts.body) upReq.write(opts.body)
        upReq.end()
      })
      connectReq.on('timeout', () =>
        connectReq.destroy(new Error(`连接本地代理超时（${activeProxy}）`))
      )
      connectReq.on('error', reject)
      connectReq.end()
      return
    }

    const mod = isHttps ? https : http
    const upReq = mod.request(
      {
        hostname: target.hostname,
        port: targetPort,
        path: target.pathname + target.search,
        method: opts.method,
        headers: reqHeaders,
        timeout: timeoutMs
      },
      handleIncoming
    )
    upReq.on('timeout', () => upReq.destroy(new Error(`直连 ${target.hostname} 超时`)))
    upReq.on('error', reject)
    if (opts.body) upReq.write(opts.body)
    upReq.end()
  })
}

function aiBridgePlugin(): Plugin {
  const bridgeDir = path.resolve(process.cwd(), 'public', 'ai-bridge')
  const shotsDir = path.join(bridgeDir, 'shots')
  const progressPath = path.join(bridgeDir, 'progress.json')
  const schemesDir = path.resolve(process.cwd(), 'public', 'saved-schemes')
  const draftFilePath = path.join(schemesDir, '_autosave_draft.json')

  const ensureDirs = async () => {
    await fsp.mkdir(shotsDir, { recursive: true })
  }

  const ensureSchemesDir = async () => {
    await fsp.mkdir(schemesDir, { recursive: true })
  }

  const removeIfExists = async (filePath: string) => {
    try {
      await fsp.unlink(filePath)
    } catch {
      // ignore ENOENT
    }
  }

  const clearShotResultFiles = async (shotIds?: string[]) => {
    await ensureDirs()
    const files = await fsp.readdir(shotsDir)
    const targetSet = shotIds ? new Set(shotIds) : null
    const tasks: Array<Promise<void>> = [
      removeIfExists(path.join(bridgeDir, 'result.png')),
      removeIfExists(path.join(bridgeDir, 'result.jpg')),
      removeIfExists(path.join(bridgeDir, 'result.webp'))
    ]
    for (const file of files) {
      const m = file.match(/^(.+)-result\.(png|jpg|jpeg|webp)$/i)
      if (m && (!targetSet || targetSet.has(m[1]))) {
        tasks.push(removeIfExists(path.join(shotsDir, file)))
      }
    }
    await Promise.all(tasks)
  }

  const sanitizeConfigForJob = (cfg: Record<string, unknown>) => {
    const copy: Record<string, unknown> = { ...cfg }
    if (copy.image3d && typeof copy.image3d === 'object') {
      const img3d = { ...(copy.image3d as Record<string, unknown>) }
      delete img3d.imageDataUrl
      copy.image3d = img3d
    }
    if (copy.photoScene && typeof copy.photoScene === 'object') {
      const ps = { ...(copy.photoScene as Record<string, unknown>) }
      if (typeof ps.photoDataUrl === 'string' && ps.photoDataUrl.startsWith('data:')) {
        delete ps.photoDataUrl
      }
      copy.photoScene = ps
    }
    return copy
  }

  const readLatestSubmittedAt = (): number => {
    let latest = 0
    for (const name of ['batch-job.json', 'job.json']) {
      const p = path.join(bridgeDir, name)
      if (!fs.existsSync(p)) continue
      try {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf-8')) as { submittedAt?: number }
        if (typeof parsed.submittedAt === 'number' && parsed.submittedAt > latest) {
          latest = parsed.submittedAt
        }
      } catch {
        // ignore malformed json
      }
    }
    return latest
  }

  // 使用 Buffer.concat 避免大 JSON 字符串反复拷贝拼接卡顿
  const readJsonBody = (req: import('node:http').IncomingMessage): Promise<string> =>
    new Promise((resolve, reject) => {
      const chunks: Buffer[] = []
      req.on('data', (chunk: Buffer | string) => {
        chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
      })
      req.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')))
      req.on('error', reject)
    })

  return {
    name: 'signage-ai-bridge',
    closeBundle() {
      // 生产构建完成后自动清除 dist 中可能被复制的私密运行时目录，避免误发到公网静态站点
      const distDir = path.resolve(process.cwd(), 'dist')
      for (const dirName of ['ai-bridge', 'saved-schemes', 'promo-assets']) {
        const target = path.join(distDir, dirName)
        if (fs.existsSync(target)) {
          fs.rmSync(target, { recursive: true, force: true })
        }
      }
    },
    configureServer(server) {
      // 0a. 本地宣传片高清原片保存接口（供自动导演录屏直接落盘）
      server.middlewares.use('/api/promo-save', (req, res, next) => {
        if (req.method !== 'POST') return next()
        const ext = (req.url || '').includes('webm') ? 'webm' : 'mp4'
        const outDir = path.resolve(process.cwd(), '..', 'web3d-signage-promo')
        fs.mkdirSync(outDir, { recursive: true })
        const outPath = path.join(outDir, `raw_video.${ext}`)
        const ws = fs.createWriteStream(outPath)
        req.pipe(ws)
        ws.on('finish', () => {
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ ok: true, outPath, size: fs.statSync(outPath).size }))
        })
        ws.on('error', (err) => {
          res.statusCode = 500
          res.end(JSON.stringify({ ok: false, error: err.message }))
        })
      })

      // 0b. AI 门头视角一键拉正矫正接口（将斜拍门头照发给 Antigravity，拉正为标准正视空门头并返回）
      server.middlewares.use('/api/ai-bridge/rectify-photo', async (req, res, next) => {
        if (req.method !== 'POST') return next()
        try {
          fs.mkdirSync(bridgeDir, { recursive: true })
          const raw = await readJsonBody(req)
          const payload = JSON.parse(raw) as {
            photoDataUrl: string
            corners: Array<{ x: number; y: number }>
            yawDeg?: number
            pitchDeg?: number
            rollDeg?: number
            fileName?: string
          }
          const m = (payload.photoDataUrl || '').match(/^data:image\/(\w+);base64,(.+)$/)
          if (!m) {
            res.statusCode = 400
            res.end(JSON.stringify({ ok: false, error: '无效的照片数据，请先上传本地门头照片' }))
            return
          }
          const srcPath = path.join(bridgeDir, 'rectify-source.jpg')
          const resPath = path.join(bridgeDir, 'rectify-result.jpg')
          if (fs.existsSync(resPath)) fs.unlinkSync(resPath)
          fs.writeFileSync(srcPath, Buffer.from(m[2], 'base64'))

          const submittedAt = Date.now()
          const job = {
            submittedAt,
            mode: 'rectify',
            fileName: payload.fileName || '自定义门头照',
            corners: payload.corners,
            yawDeg: payload.yawDeg ?? 0,
            pitchDeg: payload.pitchDeg ?? 0,
            rollDeg: payload.rollDeg ?? 0,
            sourceImagePath: srcPath,
            resultImagePath: resPath
          }
          fs.writeFileSync(
            path.join(bridgeDir, 'rectify-job.json'),
            JSON.stringify(job, null, 2),
            'utf-8'
          )
          fs.writeFileSync(
            path.join(bridgeDir, 'rectify-status.json'),
            JSON.stringify({
              stage: 'queued',
              submittedAt,
              message: '已发送至 Antigravity AI，正在将斜拍门头矫正为正视空门头...'
            }),
            'utf-8'
          )
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ ok: true, submittedAt }))
        } catch (err) {
          res.statusCode = 500
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '提交矫正失败' }))
        }
      })

      server.middlewares.use('/api/ai-bridge/rectify-status', (req, res, next) => {
        if (req.method !== 'GET') return next()
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        const statusPath = path.join(bridgeDir, 'rectify-status.json')
        const resPath = path.join(bridgeDir, 'rectify-result.jpg')
        let status: Record<string, unknown> = { stage: 'idle' }
        if (fs.existsSync(statusPath)) {
          try {
            status = JSON.parse(fs.readFileSync(statusPath, 'utf-8')) as Record<string, unknown>
          } catch {
            // ignore
          }
        }
        const submittedAt = Number(status.submittedAt || 0)
        let ready = false
        let resultDataUrl: string | null = null
        if (submittedAt > 0 && fs.existsSync(resPath)) {
          try {
            if (fs.statSync(resPath).mtimeMs >= submittedAt - 1500) {
              ready = true
              const buf = fs.readFileSync(resPath)
              resultDataUrl = `data:image/jpeg;base64,${buf.toString('base64')}`
            }
          } catch {
            // ignore
          }
        }
        res.end(JSON.stringify({ ...status, ready, resultDataUrl }))
      })

      // 0. 外部 AI 模型同源服务端转发接口（消除浏览器 CORS 拦截 + 自动走 Windows 系统代理）
      server.middlewares.use('/api/ai-proxy', async (req, res, next) => {
        if (req.method !== 'POST') return next()
        try {
          const raw = await readJsonBody(req)
          const payload = JSON.parse(raw) as {
            targetUrl: string
            method?: string
            headers?: Record<string, string>
            body?: unknown
            bodyBase64?: string
            proxyUrl?: string
          }
          if (!payload.targetUrl || !/^https?:\/\//i.test(payload.targetUrl)) {
            res.statusCode = 400
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ ok: false, error: '无效的目标接口 URL' }))
            return
          }
          const outBody = payload.bodyBase64
            ? Buffer.from(payload.bodyBase64, 'base64')
            : payload.body !== undefined
              ? Buffer.from(
                  typeof payload.body === 'string' ? payload.body : JSON.stringify(payload.body),
                  'utf-8'
                )
              : undefined
          const upstream = await forwardUpstreamRequest({
            targetUrl: payload.targetUrl,
            method: payload.method || 'POST',
            headers: payload.headers || {},
            body: outBody,
            proxyUrl: payload.proxyUrl?.trim() || null
          })
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(
            JSON.stringify({
              ok: true,
              status: upstream.status,
              text: upstream.body.toString('utf-8')
            })
          )
        } catch (err) {
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(
            JSON.stringify({
              ok: false,
              networkError: true,
              error: err instanceof Error ? err.message : '转发请求失败'
            })
          )
        }
      })

      // 1. 单图提交接口
      server.middlewares.use('/api/ai-bridge/submit', async (req, res, next) => {
        if (req.method !== 'POST') return next()
        try {
          await ensureDirs()
          const raw = await readJsonBody(req)
          const body = JSON.parse(raw) as {
            shotId?: string
            label?: string
            preferredModel?: string
            imageSize?: string
            baseImageDataUrl: string
            englishPrompt: string
            chinesePrompt: string
            negativePrompt: string
            style: string
            config: Record<string, unknown>
          }

          const { ext, buffer } = parseDataUrl(body.baseImageDataUrl)
          const sourcePath = path.join(bridgeDir, `source-3d.${ext}`)
          const safeId = body.shotId ? body.shotId.replace(/[^a-zA-Z0-9_-]/g, '') : undefined

          // 新任务提交时立即清理旧成图，防止上次渲染结果残留
          await clearShotResultFiles(safeId ? [safeId] : undefined)

          const imageWrites: Array<Promise<void>> = [fsp.writeFile(sourcePath, buffer)]

          let shotSourcePath: string | undefined
          let shotResultPath: string | undefined
          if (safeId) {
            shotSourcePath = path.join(shotsDir, `${safeId}-source.${ext}`)
            shotResultPath = path.join(shotsDir, `${safeId}-result.png`)
            imageWrites.push(fsp.writeFile(shotSourcePath, buffer))
          }

          // 先确保所有参考底图落盘，再写入 job.json 触发监听零延迟唤醒
          await Promise.all(imageWrites)

          const submittedAt = Date.now()
          const jobMeta = {
            mode: 'single',
            submittedAt,
            preferredModel: body.preferredModel ?? 'gemini-nano-banana-2.1',
            imageSize: body.imageSize ?? '2K',
            shotId: safeId ?? 'default',
            label: body.label ?? '当前视角',
            sourceImagePath: shotSourcePath ?? sourcePath,
            resultImagePath: shotResultPath ?? path.join(bridgeDir, 'result.png'),
            style: body.style,
            englishPrompt: body.englishPrompt,
            chinesePrompt: body.chinesePrompt,
            negativePrompt: body.negativePrompt,
            config: sanitizeConfigForJob(body.config)
          }
          await Promise.all([
            fsp.writeFile(
              progressPath,
              JSON.stringify(
                {
                  stage: 'queued',
                  submittedAt,
                  totalShots: 1,
                  completedShots: 0,
                  message: `已提交「${jobMeta.label}」，正在即时唤醒 Antigravity...`,
                  updatedAt: submittedAt
                },
                null,
                2
              ),
              'utf-8'
            ),
            fsp.writeFile(path.join(bridgeDir, 'job.json'), JSON.stringify(jobMeta, null, 2), 'utf-8')
          ])

          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: true, submittedAt: jobMeta.submittedAt }))
        } catch (err) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(
            JSON.stringify({
              ok: false,
              error: err instanceof Error ? err.message : '保存渲染任务失败'
            })
          )
        }
      })

      // 2. 多角度批量提交接口（并发异步写盘，耗时 < 30ms）
      server.middlewares.use('/api/ai-bridge/submit-batch', async (req, res, next) => {
        if (req.method !== 'POST') return next()
        try {
          await ensureDirs()
          const raw = await readJsonBody(req)
          const body = JSON.parse(raw) as {
            preferredModel?: string
            imageSize?: string
            shots: BridgeShotPayload[]
          }

          // 批量新提交时清理所有旧成图，保证前端不会继续展示上次渲染的旧照片
          await clearShotResultFiles()

          const submittedAt = Date.now()
          const writeTasks: Array<Promise<void>> = []
          const jobShots = body.shots.map((shot) => {
            const safeId = shot.id.replace(/[^a-zA-Z0-9_-]/g, '')
            const { ext, buffer } = parseDataUrl(shot.baseImageDataUrl)
            const srcPath = path.join(shotsDir, `${safeId}-source.${ext}`)
            const outPath = path.join(shotsDir, `${safeId}-result.png`)
            writeTasks.push(fsp.writeFile(srcPath, buffer))

            return {
              id: safeId,
              label: shot.label,
              sourceImagePath: srcPath,
              resultImagePath: outPath,
              style: shot.style,
              pose: shot.pose,
              englishPrompt: shot.englishPrompt,
              chinesePrompt: shot.chinesePrompt,
              negativePrompt: shot.negativePrompt,
              config: sanitizeConfigForJob(shot.config)
            }
          })

          // 先确保全部角度参考底图写盘完成，再写入 batch-job.json 毫秒级唤醒监听
          await Promise.all(writeTasks)

          const batchJob = {
            mode: 'batch',
            submittedAt,
            preferredModel: body.preferredModel ?? 'gemini-nano-banana-2.1',
            imageSize: body.imageSize ?? '2K',
            totalShots: jobShots.length,
            shots: jobShots
          }
          await Promise.all([
            fsp.writeFile(
              progressPath,
              JSON.stringify(
                {
                  stage: 'queued',
                  submittedAt,
                  totalShots: jobShots.length,
                  completedShots: 0,
                  message: `已提交 ${jobShots.length} 个角度，正在即时唤醒 Antigravity...`,
                  updatedAt: submittedAt
                },
                null,
                2
              ),
              'utf-8'
            ),
            fsp.writeFile(
              path.join(bridgeDir, 'batch-job.json'),
              JSON.stringify(batchJob, null, 2),
              'utf-8'
            )
          ])

          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: true, submittedAt, totalShots: jobShots.length }))
        } catch (err) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(
            JSON.stringify({
              ok: false,
              error: err instanceof Error ? err.message : '保存多角度批量任务失败'
            })
          )
        }
      })

      // 3. 手动清空历史成图接口
      server.middlewares.use('/api/ai-bridge/clear', async (req, res, next) => {
        if (req.method !== 'POST') return next()
        try {
          await clearShotResultFiles()
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: true }))
        } catch (err) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '清理失败' }))
        }
      })

      // 4. 状态与多角度成图轮询接口（自动过滤早于最新提交时间的过期旧图）
      server.middlewares.use('/api/ai-bridge/status', (req, res, next) => {
        if (req.method !== 'GET') return next()
        if (!fs.existsSync(shotsDir)) fs.mkdirSync(shotsDir, { recursive: true })

        const latestSubmittedAt = readLatestSubmittedAt()
        const minValidMtime = latestSubmittedAt > 0 ? latestSubmittedAt - 1500 : 0

        const resultPath = path.join(bridgeDir, 'result.png')
        const rawResultMtime = fs.existsSync(resultPath)
          ? Math.floor(fs.statSync(resultPath).mtimeMs)
          : 0
        const resultUpdatedAt = rawResultMtime >= minValidMtime ? rawResultMtime : 0

        const shotResults: Record<string, { url: string; updatedAt: number }> = {}
        for (const file of fs.readdirSync(shotsDir)) {
          const match = file.match(/^(.+)-result\.(png|jpg|jpeg|webp)$/i)
          if (match) {
            const shotId = match[1]
            const mtime = Math.floor(fs.statSync(path.join(shotsDir, file)).mtimeMs)
            if (mtime >= minValidMtime) {
              shotResults[shotId] = {
                url: `/ai-bridge/shots/${file}?t=${mtime}`,
                updatedAt: mtime
              }
            }
          }
        }

        const heartbeatPath = path.join(bridgeDir, '.watcher-alive')
        const watcherOnline =
          fs.existsSync(heartbeatPath) &&
          Date.now() - fs.statSync(heartbeatPath).mtimeMs < 12000

        let progress: Record<string, unknown> | null = null
        if (fs.existsSync(progressPath)) {
          try {
            const parsed = JSON.parse(fs.readFileSync(progressPath, 'utf-8')) as {
              submittedAt?: number
              [k: string]: unknown
            }
            if (!latestSubmittedAt || (parsed.submittedAt ?? 0) >= latestSubmittedAt - 1500) {
              progress = parsed
            }
          } catch {
            // ignore
          }
        }

        res.statusCode = 200
        res.setHeader('Content-Type', 'application/json')
        res.end(
          JSON.stringify({
            latestSubmittedAt,
            watcherOnline,
            progress,
            hasResult: resultUpdatedAt > 0,
            resultUpdatedAt,
            resultUrl: resultUpdatedAt > 0 ? `/ai-bridge/result.png?t=${resultUpdatedAt}` : null,
            shotResults
          })
        )
      })

      // 5. 方案库本地持久化接口（列出所有已保存方案摘要）
      server.middlewares.use('/api/schemes/list', async (req, res, next) => {
        if (req.method !== 'GET') return next()
        try {
          await ensureSchemesDir()
          const files = await fsp.readdir(schemesDir)
          const metas: Array<Record<string, unknown>> = []
          for (const file of files) {
            if (!file.endsWith('.json') || file.startsWith('_')) continue
            try {
              const parsed = JSON.parse(
                await fsp.readFile(path.join(schemesDir, file), 'utf-8')
              ) as Record<string, unknown>
              metas.push({
                id: parsed.id,
                name: parsed.name,
                createdAt: parsed.createdAt,
                updatedAt: parsed.updatedAt,
                thumbnailDataUrl: parsed.thumbnailDataUrl ?? null,
                sourceMode: parsed.sourceMode,
                sceneLabel: parsed.sceneLabel,
                craftLabel: parsed.craftLabel,
                brandLabel: parsed.brandLabel
              })
            } catch {
              // 忽略损坏文件
            }
          }
          metas.sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0))
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: true, schemes: metas }))
        } catch (err) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '读取方案列表失败' }))
        }
      })

      // 6. 读取单个完整方案（含 SVG / 实拍图 / 3D 镜头角度）
      server.middlewares.use('/api/schemes/get', async (req, res, next) => {
        if (req.method !== 'GET') return next()
        try {
          await ensureSchemesDir()
          const url = new URL(req.url || '', 'http://localhost')
          const rawId = url.searchParams.get('id') || ''
          const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '')
          if (!safeId) {
            res.statusCode = 400
            res.end(JSON.stringify({ ok: false, error: '缺少方案 ID' }))
            return
          }
          const targetPath = path.join(schemesDir, `${safeId}.json`)
          if (!fs.existsSync(targetPath)) {
            res.statusCode = 404
            res.end(JSON.stringify({ ok: false, error: '方案不存在' }))
            return
          }
          const content = await fsp.readFile(targetPath, 'utf-8')
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: true, scheme: JSON.parse(content) }))
        } catch (err) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '读取方案失败' }))
        }
      })

      // 7. 保存或覆盖命名方案到本地硬盘
      server.middlewares.use('/api/schemes/save', async (req, res, next) => {
        if (req.method !== 'POST') return next()
        try {
          await ensureSchemesDir()
          const raw = await readJsonBody(req)
          const body = JSON.parse(raw) as { id?: string; [k: string]: unknown }
          const safeId = String(body.id || `scheme-${Date.now().toString(36)}`).replace(/[^a-zA-Z0-9_-]/g, '')
          const payload = { ...body, id: safeId }
          await fsp.writeFile(
            path.join(schemesDir, `${safeId}.json`),
            JSON.stringify(payload, null, 2),
            'utf-8'
          )
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: true, id: safeId }))
        } catch (err) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '保存方案失败' }))
        }
      })

      // 8. 删除方案
      server.middlewares.use('/api/schemes/delete', async (req, res, next) => {
        if (req.method !== 'POST') return next()
        try {
          await ensureSchemesDir()
          const raw = await readJsonBody(req)
          const body = JSON.parse(raw) as { id?: string }
          const safeId = String(body.id || '').replace(/[^a-zA-Z0-9_-]/g, '')
          if (safeId) {
            await removeIfExists(path.join(schemesDir, `${safeId}.json`))
          }
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: true }))
        } catch (err) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '删除方案失败' }))
        }
      })

      // 9. 自动草稿读写（防刷新/重启丢失现场）
      server.middlewares.use('/api/schemes/draft', async (req, res, next) => {
        if (req.method === 'GET') {
          try {
            if (!fs.existsSync(draftFilePath)) {
              res.statusCode = 200
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ ok: true, draft: null }))
              return
            }
            const content = await fsp.readFile(draftFilePath, 'utf-8')
            res.statusCode = 200
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ ok: true, draft: JSON.parse(content) }))
          } catch {
            res.statusCode = 200
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ ok: true, draft: null }))
          }
          return
        }
        if (req.method === 'POST') {
          try {
            await ensureSchemesDir()
            const raw = await readJsonBody(req)
            await fsp.writeFile(draftFilePath, raw, 'utf-8')
            res.statusCode = 200
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ ok: true }))
          } catch (err) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : '保存草稿失败' }))
          }
          return
        }
        return next()
      })
    }
  }
}

export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [vue(), aiBridgePlugin()],
  server: {
    port: 5174,
    host: '127.0.0.1'
  }
})
