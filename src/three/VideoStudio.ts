import * as THREE from 'three'
import type { SignageConfig } from '../types/signage'
import type { ShowcaseSceneMetrics, SignageEngine } from './SignageEngine'
import { STOREFRONT_STYLES } from './StorefrontPresets'
import { getStreetScenePresetById } from './StreetSceneCatalog'
import { getSignageScenePresetById } from './SignageSceneCatalog'
import { getSignageModelPresetById } from './SignageModels'

export type VideoPresetId =
  | 'showreel-3cut'
  | 'hero-orbit'
  | 'day-to-night'
  | 'macro-glide'
  | 'push-reveal'

export type VideoResolutionKey = '1080p' | '2k'
export type VideoFpsKey = 60 | 30
export type VideoOverlayMode = 'clean' | 'badge'
export type VideoFormatPreference = 'auto' | 'mp4' | 'webm'

export interface VideoCameraPreset {
  id: VideoPresetId
  name: string
  tag: string
  recommendedDuration: number
  usesDayNightTransition: boolean
  description: string
}

export const VIDEO_CAMERA_PRESETS: VideoCameraPreset[] = [
  {
    id: 'showreel-3cut',
    name: '全能宣传大片 · 三镜头连拍',
    tag: '推荐 · 一条成片',
    recommendedDuration: 12,
    usesDayNightTransition: true,
    description: '自动串联「全景斜侧环绕 → 日夜渐变通电亮灯 → 微距拉丝工艺滑轨」三段镜头，自带电影黑场呼吸转场，拖进剪映配音即成片。'
  },
  {
    id: 'day-to-night',
    name: '日夜交替 · 通电亮灯大片',
    tag: '昼夜光影冲击',
    recommendedDuration: 10,
    usesDayNightTransition: true,
    description: '一镜到底环绕缓推：从晴朗日间金属质感丝滑过渡至黄昏暮色与深邃蓝调夜景，LED 背光与霓虹光晕同步点亮绽放。'
  },
  {
    id: 'hero-orbit',
    name: '经典环绕推轨',
    tag: '立体高光流动',
    recommendedDuration: 8,
    usesDayNightTransition: false,
    description: '保持当前日夜光影，从黄金斜侧透视平滑环绕推进至发光字核心，展现真实 3D 金属厚度、侧边拉丝高光与空间层次。'
  },
  {
    id: 'macro-glide',
    name: '微距工艺横向滑轨',
    tag: '特写拉丝与光晕',
    recommendedDuration: 8,
    usesDayNightTransition: false,
    description: '镜头贴近发光字/导视立牌表面匀速横向平移，重点特写精工拉丝壳体、倒角切边、离墙螺柱与柔和漫射背光。'
  },
  {
    id: 'push-reveal',
    name: '正视纵深揭幕',
    tag: '端庄片头 / 定版',
    recommendedDuration: 8,
    usesDayNightTransition: false,
    description: '从门头建筑正视全景平稳纵深推进至品牌标识中心，构图对称大气，非常适合作为介绍视频的开场揭幕或片尾定版镜头。'
  }
]

export const VIDEO_RESOLUTION_MAP: Record<
  VideoResolutionKey,
  { width: number; height: number; label: string; bitrate: number }
> = {
  '1080p': {
    width: 1920,
    height: 1080,
    label: '1080P 全高清 (1920×1080)',
    bitrate: 24_000_000
  },
  '2k': {
    width: 2560,
    height: 1440,
    label: '2K 商业超清 (2560×1440)',
    bitrate: 38_000_000
  }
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

export interface NegotiatedVideoCodec {
  mimeType: string
  extension: 'mp4' | 'webm'
  label: string
}

export function detectBestVideoCodec(
  preference: VideoFormatPreference = 'auto'
): NegotiatedVideoCodec {
  const mp4Candidates = [
    'video/mp4;codecs=avc1.640028',
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4;codecs=avc1',
    'video/mp4;codecs=h264',
    'video/mp4'
  ]
  const webmCandidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm'
  ]

  const canUse = (mime: string) =>
    typeof MediaRecorder !== 'undefined' &&
    typeof MediaRecorder.isTypeSupported === 'function' &&
    MediaRecorder.isTypeSupported(mime)

  if (preference !== 'webm') {
    for (const mime of mp4Candidates) {
      if (canUse(mime)) {
        return {
          mimeType: mime,
          extension: 'mp4',
          label: 'MP4 (H.264 剪映直导)'
        }
      }
    }
  }

  for (const mime of webmCandidates) {
    if (canUse(mime)) {
      return {
        mimeType: mime,
        extension: 'webm',
        label: 'WebM (VP9 高清无损)'
      }
    }
  }

  return {
    mimeType: '',
    extension: 'webm',
    label: '浏览器默认编码'
  }
}

export interface RecordedVideoResult {
  blobUrl: string
  blob: Blob
  fileName: string
  width: number
  height: number
  durationSec: number
  fps: number
  codecLabel: string
  extension: 'mp4' | 'webm'
  presetName: string
  sizeMb: string
}

export interface RecordShowcaseOptions {
  presetId: VideoPresetId
  durationSec: number
  resolution: VideoResolutionKey
  fps: VideoFpsKey
  overlayMode: VideoOverlayMode
  formatPreference: VideoFormatPreference
  monitorCanvas?: HTMLCanvasElement | null
  abortSignal?: AbortSignal
  onProgress?: (info: {
    percent: number
    elapsedSec: number
    totalSec: number
    stageLabel: string
  }) => void
}

interface ChoreographyFrame {
  cameraPos: THREE.Vector3
  cameraTarget: THREE.Vector3
  dayNightPhase: number | null
  ledDimmer: number | null
  fadeBlackAlpha: number
  stageLabel: string
}

function easeInOutSine(x: number): number {
  const t = THREE.MathUtils.clamp(x, 0, 1)
  return -(Math.cos(Math.PI * t) - 1) / 2
}

function easeInOutCubic(x: number): number {
  const t = THREE.MathUtils.clamp(x, 0, 1)
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

function smoothstepRange(val: number, edge0: number, edge1: number): number {
  const t = THREE.MathUtils.clamp((val - edge0) / Math.max(0.0001, edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

const frustumTestCam = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 180)
const ndcCorners = [
  new THREE.Vector3(-1, -1, 0.5),
  new THREE.Vector3(1, -1, 0.5),
  new THREE.Vector3(1, 1, 0.5),
  new THREE.Vector3(-1, 1, 0.5)
]

/**
 * 针对实景照片模式（真实街景 / 标识实景），精确投射相机视锥四角到 z=0 照片墙平面，
 * 自动约束缩放与平移，100% 杜绝任何运镜角度露出照片外黑边！
 */
function clampCameraInsidePhotoWall(
  pos: THREE.Vector3,
  target: THREE.Vector3,
  metrics: ShowcaseSceneMetrics,
  aspect: number
): void {
  if (!metrics.isPhotoMode) return

  const halfW = metrics.photoWallWidth * 0.494
  const minY = metrics.photoWallHeight * 0.006
  const maxY = metrics.photoWallHeight * 0.994
  const availW = halfW * 2
  const availH = maxY - minY

  pos.z = Math.max(1.4, pos.z)

  const measureHits = (): { minX: number; maxX: number; minY: number; maxY: number } | null => {
    frustumTestCam.fov = metrics.fovDeg
    frustumTestCam.aspect = aspect
    frustumTestCam.position.copy(pos)
    frustumTestCam.lookAt(target)
    frustumTestCam.updateProjectionMatrix()
    frustumTestCam.updateMatrixWorld(true)

    let hxMin = Infinity
    let hxMax = -Infinity
    let hyMin = Infinity
    let hyMax = -Infinity

    for (const c of ndcCorners) {
      const worldPt = c.clone().unproject(frustumTestCam)
      const dir = worldPt.sub(pos).normalize()
      if (dir.z >= -0.02) return null
      const t = -pos.z / dir.z
      const hx = pos.x + dir.x * t
      const hy = pos.y + dir.y * t
      if (hx < hxMin) hxMin = hx
      if (hx > hxMax) hxMax = hx
      if (hy < hyMin) hyMin = hy
      if (hy > hyMax) hyMax = hy
    }
    return { minX: hxMin, maxX: hxMax, minY: hyMin, maxY: hyMax }
  }

  let bounds = measureHits()
  if (!bounds) return

  const spanW = bounds.maxX - bounds.minX
  const spanH = bounds.maxY - bounds.minY
  if (spanW > availW || spanH > availH) {
    const shrink = Math.min(availW / Math.max(0.01, spanW), availH / Math.max(0.01, spanH)) * 0.985
    const offset = pos.clone().sub(target).multiplyScalar(shrink)
    pos.copy(target).add(offset)
    pos.z = Math.max(1.3, pos.z)
    bounds = measureHits()
    if (!bounds) return
  }

  let shiftX = 0
  let shiftY = 0
  if (bounds.minX < -halfW) {
    shiftX = -halfW - bounds.minX
  } else if (bounds.maxX > halfW) {
    shiftX = halfW - bounds.maxX
  }

  if (bounds.minY < minY) {
    shiftY = minY - bounds.minY
  } else if (bounds.maxY > maxY) {
    shiftY = maxY - bounds.maxY
  }

  if (shiftX !== 0 || shiftY !== 0) {
    pos.x += shiftX
    target.x += shiftX
    pos.y += shiftY
    target.y += shiftY
  }
}

/**
 * 计算每一帧的电影级运镜轨迹、焦点、日夜光影与转场黑场系数
 */
function evaluateChoreography(
  presetId: VideoPresetId,
  progress: number,
  metrics: ShowcaseSceneMetrics,
  aspect: number
): ChoreographyFrame {
  const p = THREE.MathUtils.clamp(progress, 0, 1)
  const sc = metrics.signCenter
  const signW = Math.max(1.2, metrics.signSize.x)
  const signH = Math.max(0.55, metrics.signSize.y)

  // 计算微距特写理想视距：让标识充满画面约 58% 宽度或高度，既震撼又不裁切字头
  const halfFovRad = THREE.MathUtils.degToRad(metrics.fovDeg / 2)
  const tanHalf = Math.tan(halfFovRad)
  const idealMacroDist = THREE.MathUtils.clamp(
    Math.max(signH / (2 * tanHalf * 0.56), signW / (2 * tanHalf * aspect * 0.78)),
    2.4,
    metrics.isPhotoMode ? metrics.coverDist * 0.68 : 7.2
  )

  const wallCenter = metrics.isPhotoMode
    ? new THREE.Vector3(0, metrics.photoWallHeight / 2, 0)
    : new THREE.Vector3(0, sc.y, 0)

  const computeHeroOrbit = (localT: number): { pos: THREE.Vector3; target: THREE.Vector3 } => {
    const e = easeInOutSine(localT)
    if (metrics.isPhotoMode) {
      const target = wallCenter.clone().lerp(sc, 0.25 + 0.65 * e)
      const azDeg = THREE.MathUtils.lerp(-14, 11, e)
      const elDeg = THREE.MathUtils.lerp(-3.5, 2.5, e)
      const dist = THREE.MathUtils.lerp(metrics.coverDist * 0.88, Math.max(idealMacroDist * 1.15, metrics.coverDist * 0.56), e)
      const az = THREE.MathUtils.degToRad(azDeg)
      const el = THREE.MathUtils.degToRad(elDeg)
      const pos = new THREE.Vector3(
        target.x + Math.sin(az) * Math.cos(el) * dist,
        target.y + Math.sin(el) * dist,
        target.z + Math.cos(az) * Math.cos(el) * dist
      )
      clampCameraInsidePhotoWall(pos, target, metrics, aspect)
      return { pos, target }
    } else {
      const target = new THREE.Vector3(0, sc.y - 0.18 * (1 - e), 0).lerp(sc, e * 0.75)
      const azDeg = THREE.MathUtils.lerp(-34, 24, e)
      const elDeg = THREE.MathUtils.lerp(-5, 4.5, e)
      const dist = THREE.MathUtils.lerp(11.0, Math.max(5.2, idealMacroDist * 1.25), e)
      const az = THREE.MathUtils.degToRad(azDeg)
      const el = THREE.MathUtils.degToRad(elDeg)
      const pos = new THREE.Vector3(
        target.x + Math.sin(az) * Math.cos(el) * dist,
        Math.max(0.85, target.y + Math.sin(el) * dist),
        target.z + Math.cos(az) * Math.cos(el) * dist
      )
      return { pos, target }
    }
  }

  const computeMacroGlide = (localT: number): { pos: THREE.Vector3; target: THREE.Vector3 } => {
    const e = easeInOutSine(localT)
    const glideSpan = Math.min(signW * 0.32, metrics.isPhotoMode ? metrics.photoWallWidth * 0.16 : 2.2)
    const xShift = THREE.MathUtils.lerp(-glideSpan, glideSpan, e)
    const target = new THREE.Vector3(sc.x + xShift * 0.82, sc.y, sc.z)
    const azDeg = metrics.isPhotoMode
      ? THREE.MathUtils.lerp(11, -9, e)
      : THREE.MathUtils.lerp(22, -18, e)
    const elDeg = THREE.MathUtils.lerp(-3, 3.5, e)
    const dist = metrics.isPhotoMode
      ? Math.min(metrics.coverDist * 0.52, Math.max(2.6, idealMacroDist * 0.92))
      : Math.max(3.1, idealMacroDist * 0.88)
    const az = THREE.MathUtils.degToRad(azDeg)
    const el = THREE.MathUtils.degToRad(elDeg)
    const pos = new THREE.Vector3(
      target.x + Math.sin(az) * Math.cos(el) * dist,
      Math.max(0.8, target.y + Math.sin(el) * dist),
      target.z + Math.cos(az) * Math.cos(el) * dist
    )
    clampCameraInsidePhotoWall(pos, target, metrics, aspect)
    return { pos, target }
  }

  const computePushReveal = (localT: number): { pos: THREE.Vector3; target: THREE.Vector3 } => {
    const e = easeInOutCubic(localT)
    if (metrics.isPhotoMode) {
      const target = wallCenter.clone().lerp(sc, e * 0.88)
      const dist = THREE.MathUtils.lerp(
        metrics.coverDist * 0.98,
        Math.max(idealMacroDist * 1.05, metrics.coverDist * 0.5),
        e
      )
      const pos = new THREE.Vector3(
        target.x + Math.sin(e * Math.PI) * 0.18,
        target.y - 0.06 * (1 - e),
        target.z + dist
      )
      clampCameraInsidePhotoWall(pos, target, metrics, aspect)
      return { pos, target }
    } else {
      const target = new THREE.Vector3(0, sc.y - 0.25 * (1 - e), 0).lerp(sc, e)
      const dist = THREE.MathUtils.lerp(11.6, Math.max(4.8, idealMacroDist * 1.1), e)
      const pos = new THREE.Vector3(
        THREE.MathUtils.lerp(0.6, 0, e),
        Math.max(1.0, target.y - 0.22 * (1 - e)),
        target.z + dist
      )
      return { pos, target }
    }
  }

  // 片头片尾柔和淡入淡出（0.22s 级微淡入，避免首帧突兀）
  const edgeFade =
    p < 0.03 ? 1 - p / 0.03 : p > 0.975 ? (p - 0.975) / 0.025 : 0

  if (presetId === 'hero-orbit') {
    const { pos, target } = computeHeroOrbit(p)
    return {
      cameraPos: pos,
      cameraTarget: target,
      dayNightPhase: null,
      ledDimmer: null,
      fadeBlackAlpha: edgeFade * 0.65,
      stageLabel: '全景斜侧环绕推进中...'
    }
  }

  if (presetId === 'macro-glide') {
    const { pos, target } = computeMacroGlide(p)
    return {
      cameraPos: pos,
      cameraTarget: target,
      dayNightPhase: null,
      ledDimmer: null,
      fadeBlackAlpha: edgeFade * 0.65,
      stageLabel: '微距拉丝工艺横向滑轨特写...'
    }
  }

  if (presetId === 'push-reveal') {
    const { pos, target } = computePushReveal(p)
    return {
      cameraPos: pos,
      cameraTarget: target,
      dayNightPhase: null,
      ledDimmer: null,
      fadeBlackAlpha: edgeFade * 0.65,
      stageLabel: '门头正视纵深推进揭幕...'
    }
  }

  if (presetId === 'day-to-night') {
    const { pos, target } = computeHeroOrbit(p)
    // 0~0.22 晴朗日间(关灯)，0.22~0.72 平滑入夜，0.42~0.78 LED 无极渐亮，0.78~1.00 璀璨夜景展示
    const dayNightPhase = smoothstepRange(p, 0.18, 0.72)
    const ledDimmer = smoothstepRange(p, 0.38, 0.76)
    const stageLabel =
      p < 0.25
        ? '日间自然光金属质感展示...'
        : p < 0.68
          ? '暮色降临 · LED 背光渐亮中...'
          : '蓝调夜景发光字全亮定版...'
    return {
      cameraPos: pos,
      cameraTarget: target,
      dayNightPhase,
      ledDimmer,
      fadeBlackAlpha: edgeFade * 0.65,
      stageLabel
    }
  }

  // 'showreel-3cut'：全能宣传大片 · 三镜头连拍
  const cut1 = 0.34
  const cut2 = 0.70
  const halfFade = 0.024

  const cutFade1 =
    Math.abs(p - cut1) < halfFade ? 1 - Math.abs(p - cut1) / halfFade : 0
  const cutFade2 =
    Math.abs(p - cut2) < halfFade ? 1 - Math.abs(p - cut2) / halfFade : 0
  const fadeBlackAlpha = Math.max(edgeFade * 0.75, cutFade1 * 0.92, cutFade2 * 0.92)

  if (p < cut1) {
    const localT = p / cut1
    const { pos, target } = computePushReveal(localT * 0.82)
    return {
      cameraPos: pos,
      cameraTarget: target,
      dayNightPhase: 1.0,
      ledDimmer: 1.0,
      fadeBlackAlpha,
      stageLabel: '镜头 1/3 · 门头全景空间揭幕'
    }
  } else if (p < cut2) {
    const localT = (p - cut1) / (cut2 - cut1)
    const { pos, target } = computeHeroOrbit(localT)
    const dayNightPhase = smoothstepRange(localT, 0.14, 0.74)
    const ledDimmer = smoothstepRange(localT, 0.34, 0.78)
    return {
      cameraPos: pos,
      cameraTarget: target,
      dayNightPhase,
      ledDimmer,
      fadeBlackAlpha,
      stageLabel: '镜头 2/3 · 昼夜光影交替与通电亮灯'
    }
  } else {
    const localT = (p - cut2) / (1 - cut2)
    const { pos, target } = computeMacroGlide(localT)
    return {
      cameraPos: pos,
      cameraTarget: target,
      dayNightPhase: 1.0,
      ledDimmer: 1.0,
      fadeBlackAlpha,
      stageLabel: '镜头 3/3 · 微距拉丝工艺与背光特写'
    }
  }
}

function drawCinemaBadgeOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  config: SignageConfig
): void {
  const brandTitle =
    config.sourceMode === 'svg'
      ? config.svgFileName?.replace(/\.svg$/i, '') || '品牌矢量标识'
      : config.sourceMode === 'image-3d'
        ? config.image3d.fileName?.replace(/\.[^.]+$/, '') || '图片建模 3D 标识'
        : config.sourceMode === 'model'
          ? config.customModelName || '3D 定制标识'
          : config.mainText || 'SIGNAGE 3D'

  const activeStreet =
    config.sceneType === 'photo-scene'
      ? getStreetScenePresetById(config.photoScene.streetSceneId)
      : undefined
  const activeSignageScene =
    config.sceneType === 'lobby'
      ? getSignageScenePresetById(config.photoScene.streetSceneId || config.signageSceneStyle)
      : undefined
  const activeCarrier =
    config.sceneType === 'lobby' && config.signageModel && config.signageModel !== 'none'
      ? getSignageModelPresetById(config.signageModel)
      : undefined

  const sceneText =
    config.sceneType === 'photo-scene'
      ? activeStreet?.name || config.photoScene.fileName || '商业实景门头'
      : config.sceneType === 'lobby'
        ? `${activeSignageScene?.name || '标识导视实景'}${activeCarrier ? ` · ${activeCarrier.name}` : ''}`
        : config.sceneType === 'storefront'
          ? STOREFRONT_STYLES.find((s) => s.id === config.storefrontStyle)?.label || '商业门头空间'
          : '户外商业广场'

  const craftText = `${
    config.sourceMode === 'pylon' ? '户外发光精神堡垒' : CRAFT_LABEL[config.craft]
  } · ${FINISH_LABEL[config.shellFinish]}`

  const padX = Math.round(width * 0.032)
  const padY = Math.round(height * 0.045)
  const titlePx = Math.max(22, Math.round(height * 0.026))
  const subPx = Math.max(13, Math.round(height * 0.0145))

  ctx.save()
  ctx.font = `700 ${titlePx}px "Microsoft YaHei", "PingFang SC", sans-serif`
  const w1 = ctx.measureText(brandTitle).width
  const subFull = `${sceneText}  |  ${craftText}`
  ctx.font = `500 ${subPx}px "Inter", "Microsoft YaHei", sans-serif`
  const w2 = ctx.measureText(subFull).width

  const cardW = Math.max(w1, w2) + titlePx * 2.1
  const cardH = titlePx + subPx + Math.round(height * 0.034)
  const cardX = padX
  const cardY = height - padY - cardH

  // 半透明暗色毛玻璃底栏
  const r = Math.round(cardH * 0.22)
  ctx.fillStyle = 'rgba(10, 13, 20, 0.68)'
  ctx.beginPath()
  ctx.moveTo(cardX + r, cardY)
  ctx.arcTo(cardX + cardW, cardY, cardX + cardW, cardY + cardH, r)
  ctx.arcTo(cardX + cardW, cardY + cardH, cardX, cardY + cardH, r)
  ctx.arcTo(cardX, cardY + cardH, cardX, cardY, r)
  ctx.arcTo(cardX, cardY, cardX + cardW, cardY, r)
  ctx.closePath()
  ctx.fill()

  ctx.strokeStyle = 'rgba(240, 185, 91, 0.42)'
  ctx.lineWidth = Math.max(1.2, width * 0.0008)
  ctx.stroke()

  // 左侧香槟金竖线点缀
  const barX = cardX + Math.round(titlePx * 0.62)
  const barTop = cardY + Math.round(cardH * 0.2)
  const barH = Math.round(cardH * 0.6)
  ctx.fillStyle = '#f0b95b'
  ctx.fillRect(barX, barTop, Math.max(3, Math.round(width * 0.002)), barH)

  const textX = barX + Math.round(titlePx * 0.56)
  ctx.fillStyle = '#f8fafc'
  ctx.textBaseline = 'top'
  ctx.font = `700 ${titlePx}px "Microsoft YaHei", "PingFang SC", sans-serif`
  ctx.fillText(brandTitle, textX, cardY + Math.round(cardH * 0.16))

  ctx.fillStyle = 'rgba(226, 232, 240, 0.74)'
  ctx.font = `500 ${subPx}px "Inter", "Microsoft YaHei", sans-serif`
  ctx.fillText(subFull, textX, cardY + Math.round(cardH * 0.18) + titlePx + 4)
  ctx.restore()
}

/**
 * 执行电影级自动运镜并实时编码导出高清 MP4 / WebM 视频
 */
export async function recordShowcaseVideo(
  engine: SignageEngine,
  config: SignageConfig,
  options: RecordShowcaseOptions
): Promise<RecordedVideoResult> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('当前浏览器不支持原生 MediaRecorder 视频录制，请使用 Chrome 或 Edge 浏览器')
  }

  const preset =
    VIDEO_CAMERA_PRESETS.find((item) => item.id === options.presetId) ?? VIDEO_CAMERA_PRESETS[0]
  const resInfo = VIDEO_RESOLUTION_MAP[options.resolution]
  const { width, height, bitrate } = resInfo
  const aspect = width / height
  const durationSec = THREE.MathUtils.clamp(options.durationSec, 4, 30)
  const codec = detectBestVideoCodec(options.formatPreference)

  // 创建用于视频流捕获的输出画布（与监视器预览解耦，保证严格 1080P / 2K 像素尺寸）
  const recordCanvas = document.createElement('canvas')
  recordCanvas.width = width
  recordCanvas.height = height
  const recordCtx = recordCanvas.getContext('2d', { alpha: false })
  if (!recordCtx) {
    throw new Error('无法初始化高清视频编码画布上下文')
  }

  const monitorCtx = options.monitorCanvas?.getContext('2d', { alpha: false }) ?? null
  if (options.monitorCanvas) {
    options.monitorCanvas.width = 960
    options.monitorCanvas.height = 540
  }

  engine.beginVideoRecordingSession(
    width,
    height,
    config,
    preset.usesDayNightTransition
  )

  try {
    const metrics = engine.getShowcaseSceneMetrics(config, aspect)

    const paintFrame = (progress: number): string => {
      const choreo = evaluateChoreography(preset.id, progress, metrics, aspect)
      const glCanvas = engine.renderVideoRecordingFrame(
        choreo.cameraPos,
        choreo.cameraTarget,
        choreo.dayNightPhase,
        choreo.ledDimmer,
        config
      )

      recordCtx.drawImage(glCanvas, 0, 0, width, height)

      if (options.overlayMode === 'badge') {
        drawCinemaBadgeOverlay(recordCtx, width, height, config)
      }

      if (choreo.fadeBlackAlpha > 0.002) {
        recordCtx.fillStyle = `rgba(6, 8, 13, ${choreo.fadeBlackAlpha.toFixed(3)})`
        recordCtx.fillRect(0, 0, width, height)
      }

      if (monitorCtx && options.monitorCanvas) {
        monitorCtx.drawImage(
          recordCanvas,
          0,
          0,
          options.monitorCanvas.width,
          options.monitorCanvas.height
        )
      }

      return choreo.stageLabel
    }

    // 先预渲染第 0 帧，防止首帧黑屏
    paintFrame(0)

    const stream = recordCanvas.captureStream(options.fps)
    const recorderOpts: MediaRecorderOptions = {
      videoBitsPerSecond: bitrate
    }
    if (codec.mimeType) {
      recorderOpts.mimeType = codec.mimeType
    }

    const recorder = new MediaRecorder(stream, recorderOpts)
    const chunks: BlobPart[] = []

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunks.push(ev.data)
      }
    }

    const recordingFinished = new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => {
        const finalMime = recorder.mimeType || codec.mimeType || 'video/webm'
        resolve(new Blob(chunks, { type: finalMime }))
      }
      recorder.onerror = () => {
        reject(new Error('视频编码器运行异常，请重试或切换 1080P 分辨率'))
      }
    })

    recorder.start(200)
    const startMs = performance.now()

    try {
      while (true) {
        if (options.abortSignal?.aborted) {
          if (recorder.state !== 'inactive') {
            recorder.stop()
          }
          stream.getTracks().forEach((tr) => tr.stop())
          throw new DOMException('已取消自动运镜录制', 'AbortError')
        }

        const elapsedSec = (performance.now() - startMs) / 1000
        const progress = Math.min(1, elapsedSec / durationSec)
        const stageLabel = paintFrame(progress)

        options.onProgress?.({
          percent: Math.min(99, Math.round(progress * 100)),
          elapsedSec: Math.min(durationSec, elapsedSec),
          totalSec: durationSec,
          stageLabel
        })

        if (elapsedSec >= durationSec) {
          break
        }

        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      }

      // 定格尾帧 90ms 确保编码器收尾完整
      paintFrame(1)
      await new Promise<void>((resolve) => window.setTimeout(resolve, 90))
    } finally {
      if (recorder.state !== 'inactive') {
        recorder.stop()
      }
      stream.getTracks().forEach((tr) => tr.stop())
    }

    const blob = await recordingFinished
    const actualIsMp4 =
      codec.extension === 'mp4' || (recorder.mimeType || '').toLowerCase().includes('mp4')
    const ext: 'mp4' | 'webm' = actualIsMp4 ? 'mp4' : 'webm'

    const rawBrand =
      config.sourceMode === 'svg'
        ? config.svgFileName?.replace(/\.svg$/i, '') || '矢量标识'
        : config.mainText || 'SIGNAGE3D'
    const safeBrand = rawBrand.replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 20)
    const safePreset = preset.name.split('·')[0].trim()
    const fileName = `SIGNAGE-3D_${safeBrand}_${safePreset}_${options.resolution.toUpperCase()}_${options.fps}fps.${ext}`
    const sizeMb = (blob.size / (1024 * 1024)).toFixed(1)

    options.onProgress?.({
      percent: 100,
      elapsedSec: durationSec,
      totalSec: durationSec,
      stageLabel: '高清视频编码完成！'
    })

    return {
      blobUrl: URL.createObjectURL(blob),
      blob,
      fileName,
      width,
      height,
      durationSec,
      fps: options.fps,
      codecLabel: actualIsMp4 ? 'MP4 (H.264 剪映直导)' : codec.label,
      extension: ext,
      presetName: preset.name,
      sizeMb
    }
  } finally {
    engine.endVideoRecordingSession()
  }
}

export function downloadRecordedVideo(item: RecordedVideoResult): void {
  const a = document.createElement('a')
  a.href = item.blobUrl
  a.download = item.fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
}
