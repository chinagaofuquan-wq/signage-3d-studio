import * as THREE from 'three'
import type { SignageConfig } from '../types/signage'
import { DEFAULT_SIGNAGE_CONFIG } from './SignageBuilder'
import type { SignageEngine } from './SignageEngine'
import { STREET_SCENE_PRESETS } from './StreetSceneCatalog'
import { SIGNAGE_SCENE_PRESETS } from './SignageSceneCatalog'
import { detectBestVideoCodec } from './VideoStudio'

interface PromoTimelineAct {
  id: string
  title: string
  startSec: number
  voiceStartSec: number
  endSec: number
  durationSec: number
}

interface PromoSubtitle {
  index: number
  startSec: number
  endSec: number
  text: string
}

interface PromoTimelineManifest {
  totalDurationSec: number
  acts: PromoTimelineAct[]
  subtitles: PromoSubtitle[]
}

function loadImg(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`Failed to load ${url}`))
    img.src = url
  })
}

function easeInOutSine(x: number): number {
  const t = THREE.MathUtils.clamp(x, 0, 1)
  return -(Math.cos(Math.PI * t) - 1) / 2
}

function smoothstep(val: number, e0: number, e1: number): number {
  const t = THREE.MathUtils.clamp((val - e0) / Math.max(0.0001, e1 - e0), 0, 1)
  return t * t * (3 - 2 * t)
}

function cloneCfg(base: SignageConfig, patch: Partial<SignageConfig>): SignageConfig {
  return {
    ...base,
    ...patch,
    mainTextTransform: { ...base.mainTextTransform, ...(patch.mainTextTransform ?? {}) },
    subTextTransform: { ...base.subTextTransform, ...(patch.subTextTransform ?? {}) },
    image3d: { ...base.image3d, ...(patch.image3d ?? {}) },
    photoScene: { ...base.photoScene, ...(patch.photoScene ?? {}) }
  }
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function drawHudHeader(
  ctx: CanvasRenderingContext2D,
  w: number,
  badgeTag: string,
  title: string,
  sub: string,
  progress01: number
) {
  ctx.save()
  // 左上角品牌标识 + 幕次进度胶囊
  const x = 48
  const y = 38
  ctx.fillStyle = 'rgba(10, 13, 22, 0.72)'
  drawRoundRect(ctx, x, y, 420, 74, 16)
  ctx.fill()
  ctx.strokeStyle = 'rgba(240, 185, 91, 0.48)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  ctx.fillStyle = '#f0b95b'
  ctx.fillRect(x + 18, y + 15, 4, 44)

  ctx.fillStyle = '#f5d28a'
  ctx.font = '700 14px "Inter", "Microsoft YaHei", sans-serif'
  ctx.fillText(`SIGNAGE 3D  ·  ${badgeTag}`, x + 34, y + 30)

  ctx.fillStyle = '#ffffff'
  ctx.font = '700 22px "Microsoft YaHei", "PingFang SC", sans-serif'
  ctx.fillText(title, x + 34, y + 58)

  // 右上角实时参数状态浮标
  if (sub) {
    ctx.font = '600 18px "Microsoft YaHei", "PingFang SC", sans-serif'
    const sw = ctx.measureText(sub).width + 44
    const rx = w - 48 - sw
    ctx.fillStyle = 'rgba(12, 16, 28, 0.78)'
    drawRoundRect(ctx, rx, y + 12, sw, 46, 23)
    ctx.fill()
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    ctx.fillStyle = '#38bdf8'
    ctx.beginPath()
    ctx.arc(rx + 20, y + 35, 5, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = '#e0f2fe'
    ctx.fillText(sub, rx + 34, y + 41)
  }

  // 顶部极细香槟金进度条
  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  ctx.fillRect(0, 0, w, 4)
  ctx.fillStyle = '#f0b95b'
  ctx.fillRect(0, 0, w * THREE.MathUtils.clamp(progress01, 0, 1), 4)
  ctx.restore()
}

interface LiveControlSlider {
  label: string
  valueText: string
  ratio: number
  active?: boolean
}

function drawInteractivePanelHud(
  ctx: CanvasRenderingContext2D,
  w: number,
  panelTitle: string,
  sliders: LiveControlSlider[],
  buttonText?: string,
  buttonHighlight?: boolean
) {
  ctx.save()
  const pw = 360
  const rowH = 66
  const ph = 72 + sliders.length * rowH + (buttonText ? 76 : 16)
  const px = w - pw - 42
  const py = 128

  ctx.fillStyle = 'rgba(10, 14, 24, 0.84)'
  drawRoundRect(ctx, px, py, pw, ph, 18)
  ctx.fill()
  ctx.strokeStyle = 'rgba(240, 185, 91, 0.45)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  ctx.fillStyle = '#f5d28a'
  ctx.font = '700 18px "Microsoft YaHei", "PingFang SC", sans-serif'
  ctx.fillText(panelTitle, px + 22, py + 38)

  ctx.fillStyle = 'rgba(255,255,255,0.1)'
  ctx.fillRect(px + 20, py + 52, pw - 40, 1)

  let cursorX = -1
  let cursorY = -1

  sliders.forEach((s, idx) => {
    const ry = py + 72 + idx * rowH
    ctx.fillStyle = s.active ? '#ffffff' : '#cbd5e1'
    ctx.font = s.active
      ? '700 16px "Microsoft YaHei", sans-serif'
      : '500 15px "Microsoft YaHei", sans-serif'
    ctx.fillText(s.label, px + 22, ry + 16)

    ctx.textAlign = 'right'
    ctx.fillStyle = s.active ? '#f0b95b' : '#94a3b8'
    ctx.font = '700 16px ui-monospace, "Consolas", monospace'
    ctx.fillText(s.valueText, px + pw - 22, ry + 16)
    ctx.textAlign = 'left'

    const trackX = px + 22
    const trackY = ry + 34
    const trackW = pw - 44
    const ratio = THREE.MathUtils.clamp(s.ratio, 0, 1)
    const knobX = trackX + trackW * ratio

    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'
    drawRoundRect(ctx, trackX, trackY, trackW, 8, 4)
    ctx.fill()

    ctx.fillStyle = s.active ? '#f0b95b' : '#38bdf8'
    drawRoundRect(ctx, trackX, trackY, Math.max(8, trackW * ratio), 8, 4)
    ctx.fill()

    ctx.beginPath()
    ctx.arc(knobX, trackY + 4, s.active ? 9 : 7, 0, Math.PI * 2)
    ctx.fillStyle = s.active ? '#fffbeb' : '#e2e8f0'
    ctx.fill()
    if (s.active) {
      ctx.strokeStyle = '#f0b95b'
      ctx.lineWidth = 3
      ctx.stroke()
      cursorX = knobX + 4
      cursorY = trackY + 10
    }
  })

  if (buttonText) {
    const by = py + 72 + sliders.length * rowH + 8
    const bx = px + 22
    const bw = pw - 44
    const bh = 48
    const grad = ctx.createLinearGradient(bx, by, bx + bw, by)
    grad.addColorStop(0, buttonHighlight ? '#f59e0b' : '#9333ea')
    grad.addColorStop(1, buttonHighlight ? '#ef4444' : '#d97706')
    ctx.fillStyle = grad
    drawRoundRect(ctx, bx, by, bw, bh, 12)
    ctx.fill()
    if (buttonHighlight) {
      ctx.strokeStyle = '#fffbeb'
      ctx.lineWidth = 2.5
      ctx.stroke()
      cursorX = bx + bw * 0.62
      cursorY = by + bh * 0.58
    }
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ffffff'
    ctx.font = '700 17px "Microsoft YaHei", sans-serif'
    ctx.fillText(buttonText, bx + bw / 2, by + 30)
    ctx.textAlign = 'left'
  }

  // 绘制高颜值发光操作光标，直观呈现“正在实时拖动滑块/点击渲染”
  if (cursorX > 0 && cursorY > 0) {
    ctx.beginPath()
    ctx.arc(cursorX, cursorY, 18, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(240, 185, 91, 0.25)'
    ctx.fill()

    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = '#0f172a'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(cursorX, cursorY)
    ctx.lineTo(cursorX + 18, cursorY + 14)
    ctx.lineTo(cursorX + 9, cursorY + 16)
    ctx.lineTo(cursorX + 14, cursorY + 26)
    ctx.lineTo(cursorX + 9, cursorY + 28)
    ctx.lineTo(cursorX + 4, cursorY + 18)
    ctx.lineTo(cursorX, cursorY + 23)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }

  ctx.restore()
}

function drawCinemaSubtitle(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  text: string | null
) {
  if (!text) return
  ctx.save()
  ctx.font = '700 32px "Microsoft YaHei", "PingFang SC", sans-serif'
  const maxW = w - 180
  // 自动两行折行防止超宽
  const lines: string[] = []
  let cur = ''
  for (const ch of text) {
    if (ctx.measureText(cur + ch).width > maxW && cur.length > 0) {
      lines.push(cur)
      cur = ch
    } else {
      cur += ch
    }
  }
  if (cur) lines.push(cur)

  const lineH = 44
  const boxH = lines.length * lineH + 26
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width))
  const boxW = Math.min(w - 100, widest + 56)
  const bx = (w - boxW) / 2
  const by = h - boxH - 42

  ctx.fillStyle = 'rgba(7, 10, 18, 0.74)'
  drawRoundRect(ctx, bx, by, boxW, boxH, 14)
  ctx.fill()
  ctx.strokeStyle = 'rgba(240, 185, 91, 0.35)'
  ctx.lineWidth = 1.2
  ctx.stroke()

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#f8fafc'
  ctx.shadowColor = 'rgba(0,0,0,0.85)'
  ctx.shadowBlur = 8
  lines.forEach((line, idx) => {
    ctx.fillText(line, w / 2, by + 13 + lineH * idx + lineH / 2)
  })
  ctx.restore()
}

function drawAiLaserComparison(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  beforeImg: HTMLImageElement,
  afterImg: HTMLImageElement,
  wipe01: number,
  label: string
) {
  // 轻微 Ken Burns 电影推进缩放 (1.0 -> 1.045)
  const scale = 1.0 + 0.045 * wipe01
  const dw = w * scale
  const dh = h * scale
  const dx = (w - dw) / 2
  const dy = (h - dh) / 2

  // 底层：3D 结构底图
  ctx.drawImage(beforeImg, dx, dy, dw, dh)

  // 右侧/扫过区域：AI 单反实景精修大图
  const splitX = Math.round(w * THREE.MathUtils.clamp(wipe01, 0, 1))
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, splitX, h)
  ctx.clip()
  ctx.drawImage(afterImg, dx, dy, dw, dh)
  ctx.restore()

  // 香槟金发光激光扫描线
  if (splitX > 2 && splitX < w - 2) {
    ctx.save()
    const grad = ctx.createLinearGradient(splitX - 36, 0, splitX + 12, 0)
    grad.addColorStop(0, 'rgba(240, 185, 91, 0)')
    grad.addColorStop(0.75, 'rgba(240, 185, 91, 0.45)')
    grad.addColorStop(1, 'rgba(255, 244, 214, 0.98)')
    ctx.fillStyle = grad
    ctx.fillRect(splitX - 36, 0, 48, h)

    ctx.fillStyle = '#fffbeb'
    ctx.fillRect(splitX - 2, 0, 4, h)
    ctx.restore()
  }

  // 左右对比角标
  ctx.save()
  ctx.font = '700 18px "Microsoft YaHei", sans-serif'
  if (splitX > 260) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)'
    drawRoundRect(ctx, 48, 132, 238, 40, 20)
    ctx.fill()
    ctx.strokeStyle = 'rgba(240, 185, 91, 0.65)'
    ctx.stroke()
    ctx.fillStyle = '#fde68a'
    ctx.fillText('✨ AI 单反级实景精修', 70, 158)
  }
  if (splitX < w - 280) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)'
    drawRoundRect(ctx, w - 278, 132, 230, 40, 20)
    ctx.fill()
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)'
    ctx.stroke()
    ctx.fillStyle = '#e2e8f0'
    ctx.fillText('📐 3D 实时透视底图', w - 256, 158)
  }
  if (label) {
    ctx.fillStyle = 'rgba(10, 13, 22, 0.74)'
    drawRoundRect(ctx, w / 2 - 220, 132, 440, 40, 20)
    ctx.fill()
    ctx.textAlign = 'center'
    ctx.fillStyle = '#f8fafc'
    ctx.fillText(label, w / 2, 158)
  }
  ctx.restore()
}

function drawOutroEndCard(ctx: CanvasRenderingContext2D, w: number, h: number, localT: number) {
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.42, 60, w * 0.5, h * 0.5, w * 0.7)
  grad.addColorStop(0, '#1e2436')
  grad.addColorStop(0.5, '#0d111a')
  grad.addColorStop(1, '#05070c')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)

  // 动态香槟金科技光环
  ctx.save()
  ctx.strokeStyle = 'rgba(240, 185, 91, 0.16)'
  ctx.lineWidth = 2
  const r1 = 260 + Math.sin(localT * Math.PI * 2) * 18
  ctx.beginPath()
  ctx.arc(w / 2, h * 0.44, r1, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)'
  ctx.beginPath()
  ctx.arc(w / 2, h * 0.44, r1 + 95, 0, Math.PI * 2)
  ctx.stroke()

  const alpha = smoothstep(localT, 0, 0.18)
  ctx.globalAlpha = alpha
  ctx.textAlign = 'center'

  ctx.fillStyle = '#f0b95b'
  ctx.font = '700 22px "Inter", "Microsoft YaHei", sans-serif'
  ctx.fillText('OPEN SOURCE  ·  MIT LICENSE  ·  READY IN BROWSER', w / 2, h * 0.28)

  ctx.fillStyle = '#ffffff'
  ctx.font = '800 88px "Inter", "Microsoft YaHei", sans-serif'
  ctx.shadowColor = 'rgba(240, 185, 91, 0.35)'
  ctx.shadowBlur = 28
  ctx.fillText('SIGNAGE 3D', w / 2, h * 0.41)
  ctx.shadowBlur = 0

  ctx.fillStyle = '#cbd5e1'
  ctx.font = '600 32px "Microsoft YaHei", "PingFang SC", sans-serif'
  ctx.fillText('广告标识实景展示 · GPU 物理光追 · 多角度 AI 渲染平台', w / 2, h * 0.495)

  // 6 大核心能力徽章
  const tags = [
    '5大发光字工艺',
    'SVG/图片一键转3D',
    '31套商业街景',
    '8款立体导视模型',
    'GPU物理光线追踪',
    '多角度AI实景精修'
  ]
  ctx.font = '600 20px "Microsoft YaHei", sans-serif'
  const chipW = 240
  const chipH = 48
  const gap = 20
  const totalW = tags.length * chipW + (tags.length - 1) * gap
  const startX = (w - totalW) / 2
  tags.forEach((tag, i) => {
    const cx = startX + i * (chipW + gap)
    const cy = h * 0.585
    ctx.fillStyle = 'rgba(240, 185, 91, 0.12)'
    drawRoundRect(ctx, cx, cy, chipW, chipH, 24)
    ctx.fill()
    ctx.strokeStyle = 'rgba(240, 185, 91, 0.48)'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.fillStyle = '#fde68a'
    ctx.fillText(tag, cx + chipW / 2, cy + 31)
  })

  // GitHub 开源地址大按钮
  const urlBoxW = 780
  const urlBoxX = (w - urlBoxW) / 2
  const urlBoxY = h * 0.70
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'
  drawRoundRect(ctx, urlBoxX, urlBoxY, urlBoxW, 64, 32)
  ctx.fill()
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)'
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.fillStyle = '#7dd3fc'
  ctx.font = '700 26px ui-monospace, "Consolas", monospace'
  ctx.fillText('github.com/chinagaofuquan-wq/signage-3d-studio', w / 2, urlBoxY + 41)
  ctx.restore()
}

/**
 * 全自动 7 幕炫技宣传大片导演引擎（1920×1080 实操画面录制并自动回传本地保存）
 */
export async function runAutomatedFullPromoDirector(
  engine: SignageEngine,
  onStatus?: (msg: string) => void
): Promise<{ ok: boolean; outPath?: string; error?: string }> {
  const width = 1920
  const height = 1080
  const aspect = width / height

  onStatus?.('正在加载 7 幕配音时间轴与 AI 精修对比大片...')
  const manifestRes = await fetch('/promo-assets/timeline.json')
  const manifest = (await manifestRes.json()) as PromoTimelineManifest

  const [ai1Before, ai1After, ai2Before, ai2After, ai3Before, ai3After, ai4After] =
    await Promise.all([
      loadImg('/promo-assets/ai1-before.jpg'),
      loadImg('/promo-assets/ai1-after.jpg'),
      loadImg('/promo-assets/ai2-before.jpg'),
      loadImg('/promo-assets/ai2-after.jpg'),
      loadImg('/promo-assets/ai3-before.jpg'),
      loadImg('/promo-assets/ai3-after.jpg'),
      loadImg('/promo-assets/ai4-after.jpg')
    ])

  const outCanvas = document.createElement('canvas')
  outCanvas.width = width
  outCanvas.height = height
  const ctx = outCanvas.getContext('2d', { alpha: false })!

  const codec = detectBestVideoCodec('auto')
  const baseCfg = cloneCfg(DEFAULT_SIGNAGE_CONFIG, {
    mainText: '星辰咖啡',
    subText: 'STARLIGHT COFFEE',
    timeOfDay: 'night',
    powerOn: true
  })

  // 预先准备好关键街景与标识场景配置
  const streetIds = [
    'street-cafe',
    'street-chinese',
    'street-jewelry',
    'street-dental',
    'street-esports',
    'street-corner-finance'
  ]
  const streetPresets = streetIds
    .map((id) => STREET_SCENE_PRESETS.find((s) => s.id === id)!)
    .filter(Boolean)

  const wayfindingModels: Array<{
    model: SignageConfig['signageModel']
    sceneId: string
    label: string
  }> = [
    { model: 'totem-wayfinding', sceneId: 'signage-park-gate', label: '户外落地导视立牌 / 精神堡垒' },
    { model: 'blade-round', sceneId: 'signage-office-podium', label: '圆形悬挑侧招灯箱' },
    { model: 'hanging-sign', sceneId: 'signage-mall-atrium', label: '商场双杆悬吊导视吊牌' },
    { model: 'directory-wall', sceneId: 'signage-luxury-black-wall', label: '楼层索引导视看板' },
    { model: 'lawn-sign', sceneId: 'signage-plaza-monolith', label: '园区多向指路指示牌' }
  ]

  const craftSteps: Array<{
    craft: SignageConfig['craft']
    finish: SignageConfig['shellFinish']
    led: string
    label: string
  }> = [
    { craft: 'back-lit', finish: 'brushed-gold', led: '#ffd28a', label: '不锈钢背发光字 · 拉丝香槟金' },
    { craft: 'front-lit', finish: 'black-titanium', led: '#5ce1e6', label: '无边正面发光字 · 赛博冰蓝' },
    { craft: 'mini-lit', finish: 'brushed-steel', led: '#fff4d6', label: '斜边迷你双面字 · 精工拉丝钢' },
    { craft: 'neon', finish: 'matte-black', led: '#ff6bcb', label: '亚克力柔性霓虹灯 · 霓虹粉紫' },
    { craft: 'back-lit', finish: 'rose-gold', led: '#ffd89b', label: '拉丝玫瑰金背发光 · 商业旗舰' }
  ]

  // 状态缓存，避免同帧重复加载贴图或重建网格
  let activeStageKey = ''
  let activeCfg: SignageConfig = baseCfg

  async function ensureSceneState(stageKey: string, nextCfg: SignageConfig, photoUrl?: string) {
    if (activeStageKey === stageKey) return
    activeStageKey = stageKey
    activeCfg = nextCfg
    if (photoUrl) {
      await engine.loadCustomPhotoScene(photoUrl)
    }
    engine.applyConfig(nextCfg, false)
  }

  // 初始化第 1 幕场景
  const firstStreet = streetPresets[0]
  await ensureSceneState(
    'act1_0',
    cloneCfg(baseCfg, {
      sceneType: 'photo-scene',
      craft: craftSteps[0].craft,
      shellFinish: craftSteps[0].finish,
      ledColor: craftSteps[0].led,
      photoScene: {
        ...baseCfg.photoScene,
        streetSceneId: firstStreet.id,
        photoDataUrl: firstStreet.imageUrl,
        boxX: firstStreet.boxX,
        boxY: firstStreet.boxY,
        boxWidth: firstStreet.boxWidth,
        yawDeg: firstStreet.yawDeg,
        pitchDeg: firstStreet.pitchDeg,
        rollDeg: firstStreet.rollDeg,
        nightDarken: firstStreet.nightDarken
      }
    }),
    firstStreet.imageUrl
  )

  engine.beginVideoRecordingSession(width, height, activeCfg, true)

  try {
    const stream = outCanvas.captureStream(30)
    const recorderOpts: MediaRecorderOptions = { videoBitsPerSecond: 18_000_000 }
    if (codec.mimeType) recorderOpts.mimeType = codec.mimeType
    const recorder = new MediaRecorder(stream, recorderOpts)
    const chunks: BlobPart[] = []
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data)
    }
    const donePromise = new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || codec.mimeType || 'video/mp4' }))
      recorder.onerror = () => reject(new Error('MediaRecorder 编码异常'))
    })

    // 预画第 0 帧
    ctx.fillStyle = '#06080f'
    ctx.fillRect(0, 0, width, height)
    recorder.start(250)

    const totalSec = manifest.totalDurationSec
    const startMs = performance.now()

    while (true) {
      const elapsedSec = (performance.now() - startMs) / 1000
      if (elapsedSec >= totalSec) break

      const globalP = elapsedSec / totalSec
      const act =
        manifest.acts.find((a) => elapsedSec >= a.startSec && elapsedSec < a.endSec) ??
        manifest.acts[manifest.acts.length - 1]
      const actT = THREE.MathUtils.clamp(
        (elapsedSec - act.startSec) / Math.max(0.01, act.durationSec),
        0,
        1
      )
      const activeSub =
        manifest.subtitles.find((s) => elapsedSec >= s.startSec && elapsedSec <= s.endSec)?.text ??
        null

      let hudSub = ''
      let hudTag = act.id.toUpperCase()
      let hudTitle = act.title

      if (act.id === 'act1') {
        // 第 1 幕：5 大发光字工艺 + LED 流光秒切 + 丝滑环绕推近
        const stepIdx = Math.min(craftSteps.length - 1, Math.floor(actT * craftSteps.length))
        const st = craftSteps[stepIdx]
        hudTag = 'ACT 01 · 实时定制'
        hudTitle = '五大发光工艺 · 毫秒级实时切换'
        hudSub = st.label
        await ensureSceneState(
          `act1_${stepIdx}`,
          cloneCfg(activeCfg, {
            craft: st.craft,
            shellFinish: st.finish,
            ledColor: st.led,
            powerOn: true,
            timeOfDay: 'night'
          })
        )
        const m = engine.getShowcaseSceneMetrics(activeCfg, aspect)
        const e = easeInOutSine(actT)
        const target = new THREE.Vector3(0, m.photoWallHeight / 2, 0).lerp(m.signCenter, 0.35 + 0.55 * e)
        const dist = THREE.MathUtils.lerp(m.coverDist * 0.92, m.coverDist * 0.58, e)
        const az = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(-10, 10, e))
        const pos = new THREE.Vector3(
          target.x + Math.sin(az) * dist,
          target.y + 0.12,
          target.z + Math.cos(az) * dist
        )
        const glCanvas = engine.renderVideoRecordingFrame(pos, target, 1.0, 1.0, activeCfg)
        ctx.drawImage(glCanvas, 0, 0, width, height)
      } else if (act.id === 'act2') {
        // 第 2 幕：实时无极放大/缩小 + 独立位置微调 + 3D 字厚拉伸 + 点击一键渲染！
        hudTag = 'ACT 02 · 实时无极调参'
        hudTitle = '放大缩小 · 位置字厚微调 · 一键渲染'

        // 0.00~0.42: 整体缩放 0.58x -> 1.42x -> 1.05x（清晰直观看到招牌实时放大缩小！）
        // 0.42~0.72: 上下微调 + 3D 立体字厚拉伸 (2cm -> 8cm)
        // 0.72~1.00: 锁定黄金比例，光标点击「✨ 一键 AI 实景渲染」
        let liveScale = 1.05
        let liveYOffset = 0
        let depthStep = 5
        let activeSliderIdx = 0
        let clickRenderBtn = false

        if (actT < 0.22) {
          liveScale = THREE.MathUtils.lerp(0.62, 1.42, easeInOutSine(actT / 0.22))
          activeSliderIdx = 0
        } else if (actT < 0.42) {
          liveScale = THREE.MathUtils.lerp(1.42, 1.04, easeInOutSine((actT - 0.22) / 0.20))
          activeSliderIdx = 0
        } else if (actT < 0.64) {
          liveScale = 1.04
          liveYOffset = Math.sin(((actT - 0.42) / 0.22) * Math.PI) * 0.22
          activeSliderIdx = 1
        } else if (actT < 0.84) {
          liveScale = 1.04
          depthStep = actT < 0.72 ? 3 : actT < 0.78 ? 6 : 9
          activeSliderIdx = 2
        } else {
          liveScale = 1.04
          depthStep = 6
          activeSliderIdx = -1
          clickRenderBtn = true
        }

        hudSub = clickRenderBtn
          ? '比例已锁定 · 正在点击「一键 AI 实景渲染」'
          : `实时缩放 ${liveScale.toFixed(2)}× · 字厚 ${depthStep}cm · 60fps 零卡顿`

        const nextAct2Cfg = cloneCfg(activeCfg, {
          craft: 'back-lit',
          shellFinish: 'brushed-gold',
          ledColor: '#ffd28a',
          depthCm: depthStep,
          standoffCm: 4,
          scale: liveScale,
          mainText: '运和地产',
          subText: 'YUN HE REAL ESTATE',
          mainTextTransform: {
            scale: 1,
            offsetX: 0,
            offsetY: liveYOffset
          }
        })
        await ensureSceneState(`act2_${depthStep}`, nextAct2Cfg)
        // 60fps 实时更新无极缩放与位移（免重建网格！）
        activeCfg = nextAct2Cfg
        engine.applyConfig(nextAct2Cfg, false)

        const m = engine.getShowcaseSceneMetrics(activeCfg, aspect)
        const e = easeInOutSine(actT)
        const target = m.signCenter.clone()
        const dist = Math.min(m.coverDist * 0.62, 5.4)
        const az = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(-8, 8, e))
        const pos = new THREE.Vector3(
          target.x + Math.sin(az) * dist,
          target.y,
          target.z + Math.cos(az) * dist
        )
        const glCanvas = engine.renderVideoRecordingFrame(pos, target, 1.0, 1.0, activeCfg)
        ctx.drawImage(glCanvas, 0, 0, width, height)

        drawInteractivePanelHud(
          ctx,
          width,
          '🎛️ 实时尺寸与工艺微调',
          [
            {
              label: '整体无极缩放 (放大/缩小)',
              valueText: `${liveScale.toFixed(2)}×`,
              ratio: (liveScale - 0.5) / 1.1,
              active: activeSliderIdx === 0
            },
            {
              label: '主标识上下微调',
              valueText: `${liveYOffset >= 0 ? '+' : ''}${liveYOffset.toFixed(2)}m`,
              ratio: 0.5 + liveYOffset * 1.6,
              active: activeSliderIdx === 1
            },
            {
              label: '3D 立体字厚拉伸',
              valueText: `${depthStep} cm`,
              ratio: (depthStep - 1) / 10,
              active: activeSliderIdx === 2
            }
          ],
          clickRenderBtn ? '✨ 正在渲染多角度实景大片...' : '✨ 调好尺寸 · 一键 AI 渲染',
          clickRenderBtn
        )
      } else if (act.id === 'act3') {
        // 第 3 幕：31 套真实商业街景 · 6 大行业闪电蒙太奇快切
        const idx = Math.min(streetPresets.length - 1, Math.floor(actT * streetPresets.length))
        const sp = streetPresets[idx]
        hudTag = 'ACT 03 · 31套真实街景'
        hudTitle = '跨行业门头实景 · 一键透视上墙'
        hudSub = `街景 ${idx + 1}/6 · ${sp.name}`
        await ensureSceneState(
          `act3_${sp.id}`,
          cloneCfg(baseCfg, {
            sceneType: 'photo-scene',
            mainText: '星辰旗舰',
            subText: 'STARLIGHT FLAGSHIP',
            craft: idx % 2 === 0 ? 'back-lit' : 'front-lit',
            shellFinish: idx % 2 === 0 ? 'brushed-gold' : 'brushed-steel',
            ledColor: idx === 4 ? '#5ce1e6' : '#ffd28a',
            timeOfDay: 'night',
            powerOn: true,
            photoScene: {
              ...baseCfg.photoScene,
              streetSceneId: sp.id,
              photoDataUrl: sp.imageUrl,
              boxX: sp.boxX,
              boxY: sp.boxY,
              boxWidth: sp.boxWidth,
              yawDeg: sp.yawDeg,
              pitchDeg: sp.pitchDeg,
              rollDeg: sp.rollDeg,
              nightDarken: sp.nightDarken
            }
          }),
          sp.imageUrl
        )
        const segT = (actT * streetPresets.length) % 1
        const m = engine.getShowcaseSceneMetrics(activeCfg, aspect)
        const target = new THREE.Vector3(0, m.photoWallHeight / 2, 0).lerp(m.signCenter, 0.25 + 0.45 * segT)
        const dist = THREE.MathUtils.lerp(m.coverDist * 0.96, m.coverDist * 0.72, segT)
        const pos = new THREE.Vector3(target.x, target.y, target.z + dist)
        const glCanvas = engine.renderVideoRecordingFrame(pos, target, 1.0, 1.0, activeCfg)
        ctx.drawImage(glCanvas, 0, 0, width, height)
      } else if (act.id === 'act4') {
        // 第 4 幕：全新标识场景 · 8 款参数化立体导视模型巡礼
        const idx = Math.min(wayfindingModels.length - 1, Math.floor(actT * wayfindingModels.length))
        const wm = wayfindingModels[idx]
        const scPreset =
          SIGNAGE_SCENE_PRESETS.find((s) => s.id === wm.sceneId) ?? SIGNAGE_SCENE_PRESETS[0]
        hudTag = 'ACT 04 · 标识导视系统'
        hudTitle = '8 款参数化立体导视标牌巡礼'
        hudSub = wm.label
        await ensureSceneState(
          `act4_${wm.model}`,
          cloneCfg(baseCfg, {
            sceneType: 'lobby',
            signageSceneStyle: scPreset.id,
            signageModel: wm.model,
            mainText: '未来科创园',
            subText: 'FUTURE TECH PARK',
            craft: 'front-lit',
            shellFinish: 'black-titanium',
            ledColor: '#ffd480',
            timeOfDay: 'night',
            powerOn: true,
            photoScene: {
              ...baseCfg.photoScene,
              streetSceneId: scPreset.id,
              photoDataUrl: scPreset.imageUrl,
              boxX: scPreset.boxX,
              boxY: scPreset.boxY,
              boxWidth: scPreset.boxWidth,
              yawDeg: scPreset.yawDeg,
              pitchDeg: scPreset.pitchDeg,
              rollDeg: scPreset.rollDeg,
              nightDarken: scPreset.nightDarken
            }
          }),
          scPreset.imageUrl
        )
        const segT = (actT * wayfindingModels.length) % 1
        const m = engine.getShowcaseSceneMetrics(activeCfg, aspect)
        const target = new THREE.Vector3(0, m.photoWallHeight / 2, 0).lerp(m.signCenter, 0.35 + 0.45 * segT)
        const dist = THREE.MathUtils.lerp(m.coverDist * 0.92, m.coverDist * 0.65, segT)
        const az = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(-8, 8, segT))
        const pos = new THREE.Vector3(
          target.x + Math.sin(az) * dist,
          target.y,
          target.z + Math.cos(az) * dist
        )
        const glCanvas = engine.renderVideoRecordingFrame(pos, target, 1.0, 1.0, activeCfg)
        ctx.drawImage(glCanvas, 0, 0, width, height)
      } else if (act.id === 'act5') {
        // 第 5 幕：3D 商业建筑空间 · 一镜到底「白昼 → 黄昏 → 蓝调夜景 + 通电亮灯」
        hudTag = 'ACT 05 · 昼夜光影与光追'
        hudTitle = '白昼到蓝调夜景 · 通电瞬间亮灯'
        hudSub =
          actT < 0.28
            ? '晴朗白昼 · 真实金属 PBR 反射'
            : actT < 0.65
              ? '暖金黄昏 · LED 背光通电渐亮'
              : '深邃夜景 · 全局光晕与物理光追 GI'
        await ensureSceneState(
          'act5_storefront',
          cloneCfg(baseCfg, {
            sceneType: 'storefront',
            storefrontStyle: 'cafe',
            wallMaterial: 'dark-slate',
            mainText: 'SIGNAGE 3D',
            subText: 'PHYSICAL PATH TRACING STUDIO',
            craft: 'back-lit',
            shellFinish: 'brushed-gold',
            ledColor: '#ffd28a',
            powerOn: true,
            timeOfDay: 'night'
          })
        )
        const m = engine.getShowcaseSceneMetrics(activeCfg, aspect)
        const e = easeInOutSine(actT)
        const target = m.signCenter.clone()
        const az = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(-32, 24, e))
        const el = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(-4, 4, e))
        const dist = THREE.MathUtils.lerp(10.8, 6.2, e)
        const pos = new THREE.Vector3(
          target.x + Math.sin(az) * Math.cos(el) * dist,
          Math.max(1.0, target.y + Math.sin(el) * dist),
          target.z + Math.cos(az) * Math.cos(el) * dist
        )
        const dayNightPhase = smoothstep(actT, 0.16, 0.72)
        const ledDimmer = smoothstep(actT, 0.36, 0.74)
        const glCanvas = engine.renderVideoRecordingFrame(pos, target, dayNightPhase, ledDimmer, activeCfg)
        ctx.drawImage(glCanvas, 0, 0, width, height)
      } else if (act.id === 'act6') {
        // 第 6 幕：王炸压轴 · 3D 底图 ➔ AI 单反实景精修「激光扫描对比」
        hudTag = 'ACT 06 · AI 实景精修'
        hudTitle = '3D 精准透视 ➔ 单反级商业实景大片'
        if (actT < 0.38) {
          const lt = actT / 0.38
          hudSub = '视角 1/4 · 现代建筑门头蓝调夜景透视'
          drawAiLaserComparison(ctx, width, height, ai1Before, ai1After, easeInOutSine(lt), '100% 锁定文字轮廓 · 赋予真实玻璃与环境光影')
        } else if (actT < 0.68) {
          const lt = (actT - 0.38) / 0.30
          hudSub = '视角 2/4 · 微距拉丝金属与离墙螺柱特写'
          drawAiLaserComparison(ctx, width, height, ai2Before, ai2After, easeInOutSine(lt), '微距工艺级精修 · 真实金属拉丝与漫射光晕')
        } else if (actT < 0.86) {
          const lt = (actT - 0.68) / 0.18
          hudSub = '视角 3/4 · 商业门头正视夜景精修'
          drawAiLaserComparison(ctx, width, height, ai3Before, ai3After, easeInOutSine(lt), '多角度一键联出 · 客户提案直接过稿')
        } else {
          const lt = (actT - 0.86) / 0.14
          hudSub = '视角 4/4 · 新中式茶楼雨夜地面倒影大片'
          const sc = 1.0 + 0.05 * lt
          ctx.drawImage(ai4After, (width - width * sc) / 2, (height - height * sc) / 2, width * sc, height * sc)
        }
      } else {
        // 第 7 幕：荣耀开源定版片尾
        hudTag = 'OPEN SOURCE'
        hudTitle = '完全开源免费 · 浏览器即开即用'
        hudSub = 'GitHub · MIT License'
        drawOutroEndCard(ctx, width, height, actT)
      }

      if (act.id !== 'act7') {
        drawHudHeader(ctx, width, hudTag, hudTitle, hudSub, globalP)
      }
      drawCinemaSubtitle(ctx, width, height, activeSub)

      // 幕间柔和 0.18s 黑场呼吸转场
      const cutFade =
        actT < 0.025 ? 1 - actT / 0.025 : actT > 0.975 ? (actT - 0.975) / 0.025 : 0
      if (cutFade > 0.01) {
        ctx.fillStyle = `rgba(5, 7, 12, ${(cutFade * 0.72).toFixed(3)})`
        ctx.fillRect(0, 0, width, height)
      }

      onStatus?.(`正在自动导演录制 ${Math.round(globalP * 100)}% · ${act.title}`)
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
    }

    recorder.stop()
    stream.getTracks().forEach((tr) => tr.stop())
    const blob = await donePromise

    onStatus?.('录制完成，正在保存 1080P 原片到本地工作区...')
    const ext = codec.extension
    const saveRes = await fetch(`/api/promo-save?ext=${ext}`, {
      method: 'POST',
      body: blob
    })
    const saveJson = (await saveRes.json()) as { ok: boolean; outPath?: string; error?: string }
    return saveJson
  } finally {
    engine.endVideoRecordingSession()
  }
}
