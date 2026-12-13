import JSZip from 'jszip'
import type { SignageConfig } from '../types/signage'
import type { SignageEngine } from './SignageEngine'

export type RenderResolutionKey = '1080p' | '2k' | '4k'
export type RenderQualityMode = 'pathtracing' | 'realtime'

export interface RenderShotItem {
  id: string
  fileName: string
  label: string
  subtitle: string
  dataUrl: string
  width: number
  height: number
}

const RESOLUTION_MAP: Record<RenderResolutionKey, { w: number; h: number; label: string }> = {
  '1080p': { w: 1920, h: 1080, label: '1080P 高清' },
  '2k': { w: 2560, h: 1440, label: '2K 商业提案' },
  '4k': { w: 3840, h: 2160, label: '4K 超清印刷' }
}

const CRAFT_LABEL: Record<SignageConfig['craft'], string> = {
  'back-lit': '不锈钢背发光字',
  'front-lit': '无边正面发光字',
  'trim-lit': '不锈钢包边发光字',
  'blister-lit': '立体吸塑发光字',
  'mini-lit': '斜边迷你双面字',
  neon: '亚克力柔性霓虹灯',
  'pvc-letter': 'PVC雕刻立体字',
  'crystal-letter': '高透亚克力水晶字',
  'metal-solid': '精工实心金属字'
}

const FINISH_LABEL: Record<SignageConfig['shellFinish'], string> = {
  'brushed-gold': '拉丝香槟金',
  'brushed-steel': '拉丝不锈钢',
  'black-titanium': '镜面黑钛金',
  'rose-gold': '拉丝玫瑰金',
  'matte-white': '哑光烤漆白',
  'matte-black': '工业哑光黑'
}

import { STOREFRONT_STYLES } from './StorefrontPresets'
import { getStreetScenePresetById } from './StreetSceneCatalog'
import { getSignageScenePresetById } from './SignageSceneCatalog'
import { getSignageModelPresetById } from './SignageModels'

const SCENE_LABEL: Record<SignageConfig['sceneType'], string> = {
  storefront: '商业门头实景',
  lobby: '标识导视场景',
  outdoor: '户外商业广场',
  'photo-scene': '客户现场实拍上墙'
}

const WALL_LABEL: Record<SignageConfig['wallMaterial'], string> = {
  'dark-slate': '干挂深灰岩板',
  'brushed-black-alu': '拉丝黑钛铝塑板',
  'warm-marble': '卡拉卡塔暖白大理石',
  'wood-slat': '胡桃木立体格栅',
  concrete: '建筑清水混凝土'
}

function composeWithProposalFooter(
  sourceCanvas: HTMLCanvasElement,
  config: SignageConfig,
  shotTag: string,
  engineTag: string
): HTMLCanvasElement {
  const w = sourceCanvas.width
  const footerH = Math.round(sourceCanvas.height * 0.115)
  const out = document.createElement('canvas')
  out.width = w
  out.height = sourceCanvas.height + footerH
  const ctx = out.getContext('2d')!

  ctx.drawImage(sourceCanvas, 0, 0)

  if (shotTag) {
    const badgePadX = Math.round(w * 0.022)
    const badgePadY = Math.round(sourceCanvas.height * 0.032)
    const fontSizeTag = Math.max(18, Math.round(w * 0.0115))
    ctx.font = `600 ${fontSizeTag}px "Microsoft YaHei", "PingFang SC", sans-serif`
    const tagTextW = ctx.measureText(shotTag).width
    const boxW = tagTextW + fontSizeTag * 1.8
    const boxH = fontSizeTag * 2.05

    ctx.fillStyle = 'rgba(10, 13, 20, 0.72)'
    roundRect(ctx, badgePadX, badgePadY, boxW, boxH, boxH / 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(240, 185, 91, 0.55)'
    ctx.lineWidth = Math.max(1.5, w * 0.001)
    ctx.stroke()

    ctx.fillStyle = '#f5d28a'
    ctx.textBaseline = 'middle'
    ctx.fillText(shotTag, badgePadX + fontSizeTag * 0.9, badgePadY + boxH / 2 + 1)
  }

  const fy = sourceCanvas.height
  ctx.fillStyle = '#0d1017'
  ctx.fillRect(0, fy, w, footerH)

  ctx.fillStyle = '#d8a64d'
  ctx.fillRect(0, fy, w, Math.max(2, Math.round(footerH * 0.025)))

  const padX = Math.round(w * 0.028)
  const centerY = fy + footerH / 2

  const titleSize = Math.max(24, Math.round(footerH * 0.28))
  const subSize = Math.max(14, Math.round(footerH * 0.155))
  const brandTitle =
    config.sourceMode === 'svg'
      ? config.svgFileName?.replace(/\.svg$/i, '') || '品牌矢量标识'
      : config.sourceMode === 'image-3d'
        ? config.image3d.fileName?.replace(/\.[^.]+$/, '') || '图片建模 3D 标识'
        : config.sourceMode === 'model'
          ? config.customModelName || '3D 定制标识'
          : config.mainText || 'SIGNAGE 3D'

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#f8f9fc'
  ctx.font = `700 ${titleSize}px "Microsoft YaHei", "PingFang SC", sans-serif`
  ctx.fillText(brandTitle, padX, centerY - footerH * 0.03)

  ctx.fillStyle = 'rgba(225, 232, 245, 0.58)'
  ctx.font = `500 ${subSize}px "Inter", "Microsoft YaHei", sans-serif`
  const activeStreetScene =
    config.sceneType === 'photo-scene'
      ? getStreetScenePresetById(config.photoScene.streetSceneId)
      : undefined
  const activeSignageScene =
    config.sceneType === 'lobby'
      ? getSignageScenePresetById(config.photoScene.streetSceneId || config.signageSceneStyle)
      : undefined
  const activeCarrierModel =
    config.sceneType === 'lobby' && config.signageModel && config.signageModel !== 'none'
      ? getSignageModelPresetById(config.signageModel)
      : undefined
  const storefrontLabel =
    config.sceneType === 'storefront'
      ? STOREFRONT_STYLES.find((s) => s.id === config.storefrontStyle)?.label ?? '商业门头'
      : config.sceneType === 'lobby'
        ? `${
            activeSignageScene
              ? `标识实景 · ${activeSignageScene.name}`
              : config.photoScene.fileName
                ? `标识实拍 · ${config.photoScene.fileName}`
                : SCENE_LABEL.lobby
          }${activeCarrierModel ? ` / ${activeCarrierModel.name}` : ''}`
        : config.sceneType === 'photo-scene'
          ? activeStreetScene
            ? `真实街景 · ${activeStreetScene.name}`
            : config.photoScene.fileName
              ? `现场实拍 · ${config.photoScene.fileName}`
              : SCENE_LABEL['photo-scene']
          : SCENE_LABEL[config.sceneType]
  const subLine = `${config.subText || 'SIGNAGE 3D VISUALIZATION'}  ·  ${storefrontLabel}${
    config.sceneType === 'storefront'
      ? ` / ${WALL_LABEL[config.wallMaterial]}`
      : ''
  }  ·  ${engineTag}`
  ctx.fillText(subLine, padX, centerY + footerH * 0.26)

  const specLabelSize = Math.max(12, Math.round(footerH * 0.13))
  const specValSize = Math.max(16, Math.round(footerH * 0.185))
  const specs = [
    {
      k: '制作工艺',
      v: config.sourceMode === 'pylon' ? '户外发光精神堡垒' : CRAFT_LABEL[config.craft]
    },
    { k: '壳体材质', v: FINISH_LABEL[config.shellFinish] },
    { k: '规格参数', v: `字厚 ${config.depthCm}cm · 离墙 ${config.standoffCm}cm` },
    { k: '灯光色值', v: config.powerOn ? `${config.ledColor.toUpperCase()} · 亮灯` : '断电外观' }
  ]

  let cursorX = w - padX
  ctx.textAlign = 'right'
  for (let i = specs.length - 1; i >= 0; i--) {
    const sp = specs[i]
    ctx.fillStyle = 'rgba(225, 232, 245, 0.45)'
    ctx.font = `500 ${specLabelSize}px "Microsoft YaHei", sans-serif`
    ctx.fillText(sp.k, cursorX, centerY - footerH * 0.12)

    ctx.fillStyle = i === 0 ? '#f0c26b' : '#eef1f7'
    ctx.font = `600 ${specValSize}px "Microsoft YaHei", sans-serif`
    ctx.fillText(sp.v, cursorX, centerY + footerH * 0.22)

    cursorX -= Math.round(w * 0.145)
  }

  return out
}

function composeDayNightComparison(
  dayCanvas: HTMLCanvasElement,
  nightCanvas: HTMLCanvasElement,
  config: SignageConfig,
  includeFooter: boolean,
  engineTag: string
): HTMLCanvasElement {
  const w = dayCanvas.width
  const h = dayCanvas.height
  const split = document.createElement('canvas')
  split.width = w
  split.height = h
  const ctx = split.getContext('2d')!

  const halfW = Math.floor(w / 2)
  const cropX = Math.floor(w * 0.24)
  const cropW = Math.floor(w * 0.52)

  ctx.drawImage(dayCanvas, cropX, 0, cropW, h, 0, 0, halfW, h)
  ctx.drawImage(nightCanvas, cropX, 0, cropW, h, halfW, 0, w - halfW, h)

  ctx.fillStyle = '#f0b95b'
  ctx.fillRect(halfW - 2, 0, 4, h)

  const fs = Math.max(18, Math.round(w * 0.012))
  drawCornerPill(ctx, Math.round(w * 0.024), Math.round(h * 0.04), 'DAYLIGHT · 日间实景', fs, false)
  drawCornerPill(
    ctx,
    halfW + Math.round(w * 0.024),
    Math.round(h * 0.04),
    'NIGHT ILLUMINATED · 夜景亮灯',
    fs,
    true
  )

  return includeFooter ? composeWithProposalFooter(split, config, '', engineTag) : split
}

function drawCornerPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  fontSize: number,
  isNight: boolean
) {
  ctx.font = `600 ${fontSize}px "Microsoft YaHei", sans-serif`
  const tw = ctx.measureText(text).width
  const bw = tw + fontSize * 1.6
  const bh = fontSize * 2
  ctx.fillStyle = isNight ? 'rgba(12, 16, 26, 0.78)' : 'rgba(255, 255, 255, 0.86)'
  roundRect(ctx, x, y, bw, bh, bh / 2)
  ctx.fill()
  ctx.fillStyle = isNight ? '#f5d28a' : '#1b202b'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + fontSize * 0.8, y + bh / 2 + 1)
}

function roundRect(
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

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

async function captureFrame(
  engine: SignageEngine,
  w: number,
  h: number,
  qualityMode: RenderQualityMode,
  spp: number,
  onSample?: (cur: number, target: number) => void
): Promise<HTMLCanvasElement> {
  if (qualityMode === 'pathtracing') {
    return engine.renderPathTracedCanvas(w, h, spp, onSample)
  }
  await yieldFrame()
  return engine.renderHighResCanvas(w, h)
}

export async function renderMultiAnglePackage(
  engine: SignageEngine,
  baseConfig: SignageConfig,
  options: {
    resolution: RenderResolutionKey
    qualityMode: RenderQualityMode
    samplesPerShot: number
    includeFooter: boolean
    onProgress?: (percent: number, message: string) => void
  }
): Promise<RenderShotItem[]> {
  const { w, h } = RESOLUTION_MAP[options.resolution]
  const savedCam = engine.getCameraState()
  const savedConfig: SignageConfig = { ...baseConfig }
  const shots: RenderShotItem[] = []
  const engineTag =
    options.qualityMode === 'pathtracing'
      ? `GPU PATH TRACING (${options.samplesPerShot} SPP)`
      : 'REALTIME PBR'

  const reportShotProgress = (shotIdx: number, label: string, cur = 0, target = 1) => {
    const base = (shotIdx / 5) * 100
    const sub = (cur / Math.max(1, target)) * (100 / 5)
    const suffix =
      options.qualityMode === 'pathtracing' ? ` (${cur}/${target} SPP)` : ''
    options.onProgress?.(Math.min(99, Math.round(base + sub)), `正在渲染 ${label}${suffix}...`)
  }

  try {
    // 1. 透视夜景亮灯
    const nightCfg: SignageConfig = { ...baseConfig, timeOfDay: 'night', powerOn: true }
    engine.applyConfig(nightCfg, false)
    engine.setCameraAngle('perspective', nightCfg, true)
    reportShotProgress(0, '01 / 透视夜景亮灯')
    const rawPerspNight = await captureFrame(
      engine,
      w,
      h,
      options.qualityMode,
      options.samplesPerShot,
      (c, t) => reportShotProgress(0, '01 / 透视夜景亮灯', c, t)
    )
    const shot1Canvas = options.includeFooter
      ? composeWithProposalFooter(rawPerspNight, nightCfg, 'VIEW 01 · 商业透视夜景', engineTag)
      : rawPerspNight
    shots.push({
      id: 'persp-night',
      fileName: '01-透视夜景亮灯.png',
      label: '透视夜景亮灯',
      subtitle: `${engineTag} · 黄金商业透视`,
      dataUrl: shot1Canvas.toDataURL('image/png'),
      width: shot1Canvas.width,
      height: shot1Canvas.height
    })

    // 2. 正视立面夜景
    engine.setCameraAngle('front', nightCfg, true)
    reportShotProgress(1, '02 / 正视立面夜景')
    const rawFrontNight = await captureFrame(
      engine,
      w,
      h,
      options.qualityMode,
      options.samplesPerShot,
      (c, t) => reportShotProgress(1, '02 / 正视立面夜景', c, t)
    )
    const shot2Canvas = options.includeFooter
      ? composeWithProposalFooter(rawFrontNight, nightCfg, 'VIEW 02 · 标准正视立面', engineTag)
      : rawFrontNight
    shots.push({
      id: 'front-night',
      fileName: '02-正视立面夜景.png',
      label: '正视立面夜景',
      subtitle: `${engineTag} · 建筑正立面居中比例`,
      dataUrl: shot2Canvas.toDataURL('image/png'),
      width: shot2Canvas.width,
      height: shot2Canvas.height
    })

    // 3. 工艺特写细节
    engine.setCameraAngle('closeup', nightCfg, true)
    reportShotProgress(2, '03 / 工艺特写细节')
    const rawCloseup = await captureFrame(
      engine,
      w,
      h,
      options.qualityMode,
      options.samplesPerShot,
      (c, t) => reportShotProgress(2, '03 / 工艺特写细节', c, t)
    )
    const shot3Canvas = options.includeFooter
      ? composeWithProposalFooter(rawCloseup, nightCfg, 'VIEW 03 · 金属与发光工艺特写', engineTag)
      : rawCloseup
    shots.push({
      id: 'closeup-craft',
      fileName: '03-工艺特写细节.png',
      label: '工艺特写细节',
      subtitle: `${engineTag} · 拉丝金属倒角与背光反弹`,
      dataUrl: shot3Canvas.toDataURL('image/png'),
      width: shot3Canvas.width,
      height: shot3Canvas.height
    })

    // 4. 日间自然光实景
    const dayCfg: SignageConfig = { ...baseConfig, timeOfDay: 'day', powerOn: false }
    engine.applyConfig(dayCfg, false)
    engine.setCameraAngle('perspective', dayCfg, true)
    reportShotProgress(3, '04 / 日间自然光实景')
    const rawPerspDay = await captureFrame(
      engine,
      w,
      h,
      options.qualityMode,
      options.samplesPerShot,
      (c, t) => reportShotProgress(3, '04 / 日间自然光实景', c, t)
    )
    const shot4Canvas = options.includeFooter
      ? composeWithProposalFooter(rawPerspDay, dayCfg, 'VIEW 04 · 日间自然光实景', engineTag)
      : rawPerspDay
    shots.push({
      id: 'persp-day',
      fileName: '04-日间实景效果.png',
      label: '日间实景效果',
      subtitle: `${engineTag} · 自然天光金属与玻璃折射`,
      dataUrl: shot4Canvas.toDataURL('image/png'),
      width: shot4Canvas.width,
      height: shot4Canvas.height
    })

    // 5. 日夜双景对比提案板
    options.onProgress?.(96, '正在合成 05 / 日夜双拼商业对比提案板...')
    await yieldFrame()
    const compCanvas = composeDayNightComparison(
      rawPerspDay,
      rawPerspNight,
      nightCfg,
      options.includeFooter,
      engineTag
    )
    shots.push({
      id: 'day-night-board',
      fileName: '05-日夜对比提案板.png',
      label: '日夜对比提案板',
      subtitle: '左日间 / 右夜景同构图对比 · 一图汇报过稿',
      dataUrl: compCanvas.toDataURL('image/png'),
      width: compCanvas.width,
      height: compCanvas.height
    })

    options.onProgress?.(100, '全部 5 张光追套图渲染完成')
    return shots
  } finally {
    engine.applyConfig(savedConfig, false)
    engine.restoreCameraState(savedCam)
  }
}

export async function renderSingleCurrentShot(
  engine: SignageEngine,
  config: SignageConfig,
  options: {
    resolution: RenderResolutionKey
    qualityMode: RenderQualityMode
    samplesPerShot: number
    includeFooter: boolean
    onProgress?: (percent: number, message: string) => void
  }
): Promise<RenderShotItem> {
  const { w, h } = RESOLUTION_MAP[options.resolution]
  const engineTag =
    options.qualityMode === 'pathtracing'
      ? `GPU PATH TRACING (${options.samplesPerShot} SPP)`
      : 'REALTIME PBR'

  options.onProgress?.(5, '准备物理路径追踪采样...')
  const raw = await captureFrame(
    engine,
    w,
    h,
    options.qualityMode,
    options.samplesPerShot,
    (c, t) =>
      options.onProgress?.(
        Math.round((c / Math.max(1, t)) * 100),
        `正在光追渲染当前视角 (${c}/${t} SPP)...`
      )
  )

  const tag = `${config.timeOfDay === 'day' ? '日间' : config.timeOfDay === 'dusk' ? '黄昏' : '夜景'} · ${
    config.powerOn ? '亮灯实景' : '断电外观'
  }`
  const finalCanvas = options.includeFooter
    ? composeWithProposalFooter(raw, config, tag, engineTag)
    : raw

  return {
    id: 'current-view',
    fileName: `${config.mainText || 'signage'}-${options.qualityMode}-${options.resolution}.png`,
    label: options.qualityMode === 'pathtracing' ? '物理光追实景效果图' : '实时快速效果图',
    subtitle: `${engineTag} · ${finalCanvas.width} × ${finalCanvas.height}`,
    dataUrl: finalCanvas.toDataURL('image/png'),
    width: finalCanvas.width,
    height: finalCanvas.height
  }
}

export async function downloadShotsAsZip(
  shots: RenderShotItem[],
  projectName: string
): Promise<void> {
  const zip = new JSZip()
  const safeName = (projectName || 'signage-3d').replace(/[\\/:*?"<>|]/g, '_')
  const folder = zip.folder(`${safeName}-光追实景效果图套图`)!

  for (const shot of shots) {
    const base64 = shot.dataUrl.split(',')[1]
    folder.file(shot.fileName, base64, { base64: true })
  }

  const blob = await zip.generateAsync({ type: 'blob' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${safeName}-光追实景效果图套图.zip`
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 3000)
}

export function downloadSingleShot(shot: RenderShotItem): void {
  const a = document.createElement('a')
  a.href = shot.dataUrl
  a.download = shot.fileName
  a.click()
}

/**
 * 为外部/AI 生成的实景图合成同款广告设计院方案参数铭牌底栏
 */
export async function decorateDataUrlWithProposalFooter(
  imageDataUrl: string,
  config: SignageConfig,
  shotTag: string,
  engineTag: string
): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image()
    el.crossOrigin = 'anonymous'
    el.onload = () => resolve(el)
    el.onerror = () => reject(new Error('无法读取 AI 渲染图像数据'))
    el.src = imageDataUrl
  })
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth || 1600
  canvas.height = img.naturalHeight || 900
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  const finalCanvas = composeWithProposalFooter(canvas, config, shotTag, engineTag)
  return finalCanvas.toDataURL('image/png')
}
