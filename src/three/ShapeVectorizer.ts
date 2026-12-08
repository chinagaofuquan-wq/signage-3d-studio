import * as THREE from 'three'
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js'
import type { ImageCutoutMode } from '../types/signage'

interface Point2D {
  x: number
  y: number
}

export interface VectorizedResult {
  shapes: THREE.Shape[]
  /** 用于生成背光墙面光晕的归一化轮廓信息 */
  width: number
  height: number
  minX: number
  maxX: number
  minY: number
  maxY: number
  glowCanvas: HTMLCanvasElement
  /** 图片建模模式下携带的裁剪后高清彩色正面贴图画布 */
  colorCanvas?: HTMLCanvasElement
}

export interface ImageVectorizeOptions {
  cutoutMode: ImageCutoutMode
  threshold: number
  invert: boolean
  smoothness: number
  targetWidth?: number
}

export interface TextLayersVectorizedResult {
  main: VectorizedResult
  sub: VectorizedResult | null
  defaultMainY: number
  defaultSubY: number
}

/**
 * 将主品牌文字与宣传语拆分为两个独立居中的 3D 图层，共享统一像素比例尺，
 * 以便运行时 60fps 独立进行无极缩放与上下左右平移而无需重建网格。
 */
export function vectorizeTextLayers(
  mainText: string,
  subText: string,
  fontFamily = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif',
  subFontFamily?: string,
  mainFontWeight = 700,
  subFontWeight = 600,
  mainLetterSpacingEm = 0,
  subLetterSpacingEm = 0.13
): TextLayersVectorizedResult {
  const cleanMain = mainText.trim()
  const cleanSub = subText.trim()
  const resolvedSubFont = subFontFamily?.trim() || fontFamily

  if (!cleanMain && !cleanSub) {
    const emptyGlow = document.createElement('canvas')
    emptyGlow.width = 4
    emptyGlow.height = 4
    return {
      main: {
        shapes: [],
        width: 0,
        height: 0,
        minX: 0,
        maxX: 0,
        minY: 0,
        maxY: 0,
        glowCanvas: emptyGlow
      },
      sub: null,
      defaultMainY: 0,
      defaultSubY: 0
    }
  }

  const mainFontSize = 112
  const subFontSize = 38
  const pad = 32
  const gapPx = 28
  const mainSpacingPx = mainFontSize * mainLetterSpacingEm
  const subSpacingPx = subFontSize * subLetterSpacingEm

  const measureCtx = document.createElement('canvas').getContext('2d')!
  measureCtx.font = `${mainFontWeight} ${mainFontSize}px ${fontFamily}`
  const mainChars = Array.from(cleanMain)
  const mainBaseW = Math.ceil(measureCtx.measureText(cleanMain).width)
  const mainMeasureW = Math.max(
    80,
    Math.ceil(mainBaseW + Math.max(0, mainChars.length - 1) * mainSpacingPx)
  )

  let subMeasureW = 0
  if (cleanSub) {
    measureCtx.font = `${subFontWeight} ${subFontSize}px ${resolvedSubFont}`
    const subChars = Array.from(cleanSub)
    const subBaseW = Math.ceil(measureCtx.measureText(cleanSub).width)
    subMeasureW = Math.max(
      60,
      Math.ceil(subBaseW + Math.max(0, subChars.length - 1) * subSpacingPx)
    )
  }

  const contentW = Math.min(2200, Math.max(mainBaseW, Math.ceil(subMeasureW * 0.9), 160))
  const combinedH = cleanSub ? mainFontSize + subFontSize + gapPx + 28 : mainFontSize + 28
  const sharedPixelScale = Math.min(5.2 / Math.max(120, contentW), 1.9 / Math.max(60, combinedH))

  // 1. 主品牌文字独立画布（支持自定义 3D 字间距；为空时返回空图层）
  let mainRes: VectorizedResult
  if (cleanMain) {
    const mainCanvas = document.createElement('canvas')
    mainCanvas.width = Math.min(2400, Math.max(mainMeasureW + 48, 160)) + pad * 2
    mainCanvas.height = mainFontSize + pad * 2 + 24
    const mCtx = mainCanvas.getContext('2d', { willReadFrequently: true })!
    mCtx.clearRect(0, 0, mainCanvas.width, mainCanvas.height)
    mCtx.fillStyle = '#ffffff'
    mCtx.textAlign = 'center'
    mCtx.textBaseline = 'middle'
    mCtx.font = `${mainFontWeight} ${mainFontSize}px ${fontFamily}`
    if (Math.abs(mainSpacingPx) > 0.5) {
      drawSpacedText(
        mCtx,
        cleanMain,
        mainCanvas.width / 2,
        mainCanvas.height / 2,
        mainSpacingPx,
        mainCanvas.width - pad * 2
      )
    } else {
      mCtx.fillText(cleanMain, mainCanvas.width / 2, mainCanvas.height / 2, mainCanvas.width - pad * 2)
    }

    const mainShapes = traceCanvasToShapes(mainCanvas, { fixedPixelScale: sharedPixelScale })
    const mainGlow = createGlowMaskFromCanvas(mainCanvas)
    const mainBounds = computeShapesBounds(mainShapes)
    mainRes = {
      shapes: mainShapes,
      width: mainBounds.width,
      height: mainBounds.height,
      minX: mainBounds.minX,
      maxX: mainBounds.maxX,
      minY: mainBounds.minY,
      maxY: mainBounds.maxY,
      glowCanvas: mainGlow
    }
  } else {
    const emptyGlow = document.createElement('canvas')
    emptyGlow.width = 4
    emptyGlow.height = 4
    mainRes = {
      shapes: [],
      width: 0,
      height: 0,
      minX: 0,
      maxX: 0,
      minY: 0,
      maxY: 0,
      glowCanvas: emptyGlow
    }
  }

  // 2. 宣传语 / 英文副标独立画布（支持自定义 3D 字间距）
  let subRes: VectorizedResult | null = null
  if (cleanSub) {
    const subCanvas = document.createElement('canvas')
    subCanvas.width = Math.min(2400, Math.max(subMeasureW + 48, 160)) + pad * 2
    subCanvas.height = subFontSize + pad * 2 + 20
    const sCtx = subCanvas.getContext('2d', { willReadFrequently: true })!
    sCtx.clearRect(0, 0, subCanvas.width, subCanvas.height)
    sCtx.fillStyle = '#ffffff'
    sCtx.textAlign = 'center'
    sCtx.textBaseline = 'middle'
    sCtx.font = `${subFontWeight} ${subFontSize}px ${resolvedSubFont}`
    drawSpacedText(
      sCtx,
      cleanSub,
      subCanvas.width / 2,
      subCanvas.height / 2,
      subSpacingPx,
      subCanvas.width - pad * 2
    )

    const subShapes = traceCanvasToShapes(subCanvas, { fixedPixelScale: sharedPixelScale })
    if (subShapes.length) {
      const subGlow = createGlowMaskFromCanvas(subCanvas)
      const subBounds = computeShapesBounds(subShapes)
      subRes = {
        shapes: subShapes,
        width: subBounds.width,
        height: subBounds.height,
        minX: subBounds.minX,
        maxX: subBounds.maxX,
        minY: subBounds.minY,
        maxY: subBounds.maxY,
        glowCanvas: subGlow
      }
    }
  }

  const worldGap = Math.max(0.18, gapPx * sharedPixelScale * 0.92)
  const defaultMainY = subRes ? (subRes.height + worldGap) * 0.45 : 0
  const defaultSubY = subRes ? -(mainRes.height + worldGap) * 0.56 : 0

  return {
    main: mainRes,
    sub: subRes,
    defaultMainY,
    defaultSubY
  }
}

/**
 * 将任意中文/英文文本通过离屏高分渲染 + 像素边界追踪 + 平滑简化，转换为标准 THREE.Shape[]
 * 自动支持复杂汉字的多层嵌套镂空（如“回”“国”“品”“O”“A”等）
 */
export function vectorizeTextToShapes(
  mainText: string,
  subText: string,
  fontFamily = '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif',
  subFontFamily?: string,
  mainFontWeight = 700,
  subFontWeight = 600
): VectorizedResult {
  const cleanMain = mainText.trim()
  const cleanSub = subText.trim()
  const resolvedSubFont = subFontFamily?.trim() || fontFamily

  if (!cleanMain && !cleanSub) {
    const emptyGlow = document.createElement('canvas')
    emptyGlow.width = 4
    emptyGlow.height = 4
    return {
      shapes: [],
      width: 0,
      height: 0,
      minX: 0,
      maxX: 0,
      minY: 0,
      maxY: 0,
      glowCanvas: emptyGlow
    }
  }

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!

  const mainFontSize = 112
  const subFontSize = 38
  const pad = 32

  ctx.font = `${mainFontWeight} ${mainFontSize}px ${fontFamily}`
  const mainWidth = Math.ceil(ctx.measureText(cleanMain).width)

  let subWidth = 0
  if (cleanSub) {
    ctx.font = `${subFontWeight} ${subFontSize}px ${resolvedSubFont}`
    subWidth = Math.ceil(ctx.measureText(cleanSub).width * 1.2)
  }

  const contentW = Math.min(1800, Math.max(mainWidth, subWidth, 160))
  const totalH = cleanSub ? mainFontSize + subFontSize + 56 : mainFontSize + 28

  canvas.width = contentW + pad * 2
  canvas.height = totalH + pad * 2

  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // 主标题
  ctx.font = `${mainFontWeight} ${mainFontSize}px ${fontFamily}`
  const mainY = cleanSub ? pad + mainFontSize * 0.56 : canvas.height / 2
  ctx.fillText(cleanMain, canvas.width / 2, mainY, contentW)

  // 副标题 / 宣传语（独立字体 + 优雅字间距）
  if (cleanSub) {
    ctx.font = `${subFontWeight} ${subFontSize}px ${resolvedSubFont}`
    const subY = pad + mainFontSize + 28 + subFontSize * 0.45
    drawSpacedText(ctx, cleanSub, canvas.width / 2, subY, 5, contentW)
  }

  const shapes = traceCanvasToShapes(canvas)

  // 生成用于背打光墙面柔光的模糊发光贴图
  const glowCanvas = createGlowMaskFromCanvas(canvas)

  // 计算归一化包围盒尺寸（场景单位）
  const bounds = computeShapesBounds(shapes)
  return {
    shapes,
    width: bounds.width,
    height: bounds.height,
    minX: bounds.minX,
    maxX: bounds.maxX,
    minY: bounds.minY,
    maxY: bounds.maxY,
    glowCanvas
  }
}

function drawSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  letterSpacing: number,
  maxWidth: number
): void {
  const chars = Array.from(text)
  const widths = chars.map((ch) => ctx.measureText(ch).width)
  const totalWidth =
    widths.reduce((acc, w) => acc + w, 0) + Math.max(0, chars.length - 1) * letterSpacing

  if (totalWidth > maxWidth) {
    ctx.fillText(text, centerX, y, maxWidth)
    return
  }

  let cursorX = centerX - totalWidth / 2
  ctx.textAlign = 'left'
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursorX, y)
    cursorX += widths[i] + letterSpacing
  }
  ctx.textAlign = 'center'
}

/**
 * 解析上传的 SVG 文本为居中归一化的 THREE.Shape[] 与背光晕贴图
 */
export function vectorizeSvgToShapes(svgText: string): VectorizedResult {
  const loader = new SVGLoader()
  const parsed = loader.parse(svgText)
  const rawShapes: THREE.Shape[] = []

  for (const path of parsed.paths) {
    const shapes = SVGLoader.createShapes(path)
    for (const s of shapes) {
      rawShapes.push(s)
    }
  }

  if (!rawShapes.length) {
    throw new Error('SVG 中未检测到可挤出的闭合矢量路径，请先将文字转为轮廓曲线（转曲）后再上传。')
  }

  // 计算原始边界并归一化到约 4.6 单位宽度、翻转 Y 轴
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity

  for (const s of rawShapes) {
    for (const pt of s.getPoints(16)) {
      if (pt.x < minX) minX = pt.x
      if (pt.x > maxX) maxX = pt.x
      if (pt.y < minY) minY = pt.y
      if (pt.y > maxY) maxY = pt.y
    }
  }

  const rawW = Math.max(1, maxX - minX)
  const rawH = Math.max(1, maxY - minY)
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  const targetScale = Math.min(4.8 / rawW, 1.85 / rawH)

  const transformedShapes: THREE.Shape[] = []
  for (const s of rawShapes) {
    const pts = s.getPoints(20).map((p) => new THREE.Vector2((p.x - cx) * targetScale, -(p.y - cy) * targetScale))
    if (pts.length < 3) continue
    const nextShape = new THREE.Shape(pts)
    for (const h of s.holes) {
      const hPts = h
        .getPoints(16)
        .map((p) => new THREE.Vector2((p.x - cx) * targetScale, -(p.y - cy) * targetScale))
      if (hPts.length >= 3) {
        nextShape.holes.push(new THREE.Path(hPts))
      }
    }
    transformedShapes.push(nextShape)
  }

  const bounds = computeShapesBounds(transformedShapes)
  const glowCanvas = createGlowMaskFromShapes(transformedShapes, bounds)
  return {
    shapes: transformedShapes,
    width: bounds.width,
    height: bounds.height,
    minX: bounds.minX,
    maxX: bounds.maxX,
    minY: bounds.minY,
    maxY: bounds.maxY,
    glowCanvas
  }
}

/**
 * 将任意上传的图片（PNG/JPG/WebP）按去底模式、阈值、反转与平滑参数实时抠图并矢量化为 3D THREE.Shape[]，
 * 同时输出与 3D 轮廓严丝合缝对齐的彩色正面贴图画布（colorCanvas）及背光晕贴图（glowCanvas）
 */
export function vectorizeImageElementToShapes(
  img: HTMLImageElement,
  options: ImageVectorizeOptions
): VectorizedResult {
  const maxDim = 420
  const rawW = Math.max(1, img.naturalWidth || img.width)
  const rawH = Math.max(1, img.naturalHeight || img.height)
  const scale = Math.min(1, maxDim / Math.max(rawW, rawH))
  const w = Math.max(16, Math.round(rawW * scale))
  const h = Math.max(16, Math.round(rawH * scale))

  const srcCanvas = document.createElement('canvas')
  srcCanvas.width = w
  srcCanvas.height = h
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true })!
  srcCtx.drawImage(img, 0, 0, w, h)
  const pixels = srcCtx.getImageData(0, 0, w, h).data

  // 判断图片是否本身自带透明通道（仅在 auto 模式使用）
  let hasAlphaPixels = false
  if (options.cutoutMode === 'auto') {
    for (let i = 3; i < pixels.length; i += 16) {
      if (pixels[i] < 235) {
        hasAlphaPixels = true
        break
      }
    }
  }

  // 检测四角平均亮度决定 auto 去白底还是去黑底
  let autoRemoveWhite = true
  if (options.cutoutMode === 'auto' && !hasAlphaPixels) {
    const corners = [
      0,
      (w - 1) * 4,
      (h - 1) * w * 4,
      ((h - 1) * w + (w - 1)) * 4
    ]
    let lumSum = 0
    for (const c of corners) {
      lumSum += 0.299 * pixels[c] + 0.587 * pixels[c + 1] + 0.114 * pixels[c + 2]
    }
    autoRemoveWhite = lumSum / 4 >= 128
  }

  const maskCanvas = document.createElement('canvas')
  maskCanvas.width = w
  maskCanvas.height = h
  const maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true })!
  const maskImg = maskCtx.createImageData(w, h)
  const md = maskImg.data

  const thresh = Math.max(5, Math.min(250, options.threshold))
  let minX = w
  let minY = h
  let maxX = 0
  let maxY = 0

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4
      const r = pixels[idx]
      const g = pixels[idx + 1]
      const b = pixels[idx + 2]
      const a = pixels[idx + 3]
      const lum = 0.299 * r + 0.587 * g + 0.114 * b

      let foreground = false
      if (options.cutoutMode === 'alpha' || (options.cutoutMode === 'auto' && hasAlphaPixels)) {
        foreground = a >= Math.max(16, 255 - thresh)
      } else if (
        options.cutoutMode === 'remove-white' ||
        (options.cutoutMode === 'auto' && autoRemoveWhite)
      ) {
        foreground = a >= 32 && lum < thresh
      } else {
        // remove-black
        foreground = a >= 32 && lum > 255 - thresh
      }

      if (options.invert) {
        foreground = !foreground
      }

      if (foreground) {
        md[idx] = 255
        md[idx + 1] = 255
        md[idx + 2] = 255
        md[idx + 3] = 255
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  maskCtx.putImageData(maskImg, 0, 0)

  const smoothIter = Math.max(0, Math.min(5, Math.round(options.smoothness)))
  const rdpEps = 0.45 + smoothIter * 0.34
  const targetWidth = options.targetWidth ?? 4.4

  const shapes = traceCanvasToShapes(maskCanvas, {
    smoothIterations: smoothIter,
    simplifyEpsilon: rdpEps,
    maxWidthUnits: targetWidth,
    maxHeightUnits: Math.min(2.3, targetWidth * 0.65)
  })

  // 生成高分辨率裁剪彩色贴图（与 3D 轮廓紧包围盒 100% 对齐，供正面 UV 映射使用）
  const colorCanvas = document.createElement('canvas')
  if (minX <= maxX && minY <= maxY) {
    const cropX = Math.floor((minX / w) * rawW)
    const cropY = Math.floor((minY / h) * rawH)
    const cropW = Math.max(1, Math.ceil(((maxX - minX + 1) / w) * rawW))
    const cropH = Math.max(1, Math.ceil(((maxY - minY + 1) / h) * rawH))

    const texMax = 1024
    const tScale = Math.min(1, texMax / Math.max(cropW, cropH))
    colorCanvas.width = Math.max(32, Math.round(cropW * tScale))
    colorCanvas.height = Math.max(32, Math.round(cropH * tScale))
    const cCtx = colorCanvas.getContext('2d')!
    cCtx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, colorCanvas.width, colorCanvas.height)
  } else {
    colorCanvas.width = 64
    colorCanvas.height = 64
  }

  const glowCanvas = createGlowMaskFromCanvas(maskCanvas)
  const bounds = computeShapesBounds(shapes)
  return {
    shapes,
    width: bounds.width,
    height: bounds.height,
    minX: bounds.minX,
    maxX: bounds.maxX,
    minY: bounds.minY,
    maxY: bounds.maxY,
    glowCanvas,
    colorCanvas
  }
}

/**
 * 为控制面板生成抠图预览图（高亮显示将被挤出为 3D 的前景区域）
 */
export function renderCutoutPreviewDataUrl(
  img: HTMLImageElement,
  options: Omit<ImageVectorizeOptions, 'targetWidth'>
): string {
  const maxDim = 280
  const rawW = Math.max(1, img.naturalWidth || img.width)
  const rawH = Math.max(1, img.naturalHeight || img.height)
  const scale = Math.min(1, maxDim / Math.max(rawW, rawH))
  const w = Math.max(16, Math.round(rawW * scale))
  const h = Math.max(16, Math.round(rawH * scale))

  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, w, h)
  const imgData = ctx.getImageData(0, 0, w, h)
  const d = imgData.data

  let hasAlpha = false
  if (options.cutoutMode === 'auto') {
    for (let i = 3; i < d.length; i += 16) {
      if (d[i] < 235) {
        hasAlpha = true
        break
      }
    }
  }
  let autoRemoveWhite = true
  if (options.cutoutMode === 'auto' && !hasAlpha) {
    const corners = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + (w - 1)) * 4]
    let sum = 0
    for (const p of corners) sum += 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]
    autoRemoveWhite = sum / 4 >= 128
  }

  const thresh = Math.max(5, Math.min(250, options.threshold))
  for (let i = 0; i < d.length; i += 4) {
    const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
    const a = d[i + 3]
    let fg = false
    if (options.cutoutMode === 'alpha' || (options.cutoutMode === 'auto' && hasAlpha)) {
      fg = a >= Math.max(16, 255 - thresh)
    } else if (
      options.cutoutMode === 'remove-white' ||
      (options.cutoutMode === 'auto' && autoRemoveWhite)
    ) {
      fg = a >= 32 && lum < thresh
    } else {
      fg = a >= 32 && lum > 255 - thresh
    }
    if (options.invert) fg = !fg

    if (fg) {
      // 前景区域叠加柔和金色高亮方便识别 3D 挤出范围
      d[i] = Math.min(255, Math.round(d[i] * 0.72 + 240 * 0.28))
      d[i + 1] = Math.min(255, Math.round(d[i + 1] * 0.72 + 185 * 0.28))
      d[i + 2] = Math.min(255, Math.round(d[i + 2] * 0.72 + 91 * 0.28))
      d[i + 3] = 255
    } else {
      // 背景棋盘暗化
      const px = (i / 4) % w
      const py = Math.floor(i / 4 / w)
      const checker = ((px >> 3) + (py >> 3)) % 2 === 0 ? 22 : 34
      d[i] = checker
      d[i + 1] = checker + 2
      d[i + 2] = checker + 8
      d[i + 3] = 255
    }
  }
  ctx.putImageData(imgData, 0, 0)
  return c.toDataURL('image/png')
}

interface TraceOptions {
  smoothIterations?: number
  simplifyEpsilon?: number
  maxWidthUnits?: number
  maxHeightUnits?: number
  fixedPixelScale?: number
}

function traceCanvasToShapes(
  canvas: HTMLCanvasElement,
  traceOpts: TraceOptions = {}
): THREE.Shape[] {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const w = canvas.width
  const h = canvas.height
  const imgData = ctx.getImageData(0, 0, w, h).data

  // 紧凑裁剪边界
  let minX = w
  let minY = h
  let maxX = 0
  let maxY = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (imgData[(y * w + x) * 4 + 3] >= 120) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  if (minX > maxX || minY > maxY) {
    return []
  }

  // 外扩 2 像素确保所有边界严格闭合
  const pad = 2
  const gw = maxX - minX + 1 + pad * 2
  const gh = maxY - minY + 1 + pad * 2
  const grid = new Uint8Array(gw * gh)

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (imgData[(y * w + x) * 4 + 3] >= 120) {
        grid[(y - minY + pad) * gw + (x - minX + pad)] = 1
      }
    }
  }

  // 生成所有有向像素边界边 (起点 -> 终点)
  const edges = new Map<number, number[]>()
  const stride = gw + 1
  const addEdge = (x1: number, y1: number, x2: number, y2: number) => {
    const k1 = y1 * stride + x1
    const k2 = y2 * stride + x2
    const list = edges.get(k1)
    if (list) list.push(k2)
    else edges.set(k1, [k2])
  }

  for (let y = 1; y < gh - 1; y++) {
    for (let x = 1; x < gw - 1; x++) {
      if (grid[y * gw + x] === 0) continue
      if (grid[(y - 1) * gw + x] === 0) addEdge(x, y, x + 1, y) // 上边 (向右)
      if (grid[y * gw + (x + 1)] === 0) addEdge(x + 1, y, x + 1, y + 1) // 右边 (向下)
      if (grid[(y + 1) * gw + x] === 0) addEdge(x + 1, y + 1, x, y + 1) // 下边 (向左)
      if (grid[y * gw + (x - 1)] === 0) addEdge(x, y + 1, x, y) // 左边 (向上)
    }
  }

  // 追踪闭合轮廓环（在 4 度顶点处使用右转优先，避免自相交）
  const loops: Point2D[][] = []
  while (edges.size > 0) {
    const startKey = edges.keys().next().value as number
    const outs = edges.get(startKey)!
    let curr = startKey
    let next = outs.pop()!
    if (outs.length === 0) edges.delete(startKey)

    const loop: Point2D[] = [{ x: curr % stride, y: Math.floor(curr / stride) }]
    let prevDx = (next % stride) - (curr % stride)
    let prevDy = Math.floor(next / stride) - Math.floor(curr / stride)

    let guard = 0
    while (next !== startKey && guard < 100000) {
      guard++
      curr = next
      const cx = curr % stride
      const cy = Math.floor(curr / stride)
      loop.push({ x: cx, y: cy })

      const candidates = edges.get(curr)
      if (!candidates || candidates.length === 0) break

      let chosenIdx = 0
      if (candidates.length > 1) {
        // 屏幕坐标 y 向下，右转向量为 (-prevDy, prevDx)
        const rightDx = -prevDy
        const rightDy = prevDx
        const found = candidates.findIndex((cand) => {
          const dx = (cand % stride) - cx
          const dy = Math.floor(cand / stride) - cy
          return dx === rightDx && dy === rightDy
        })
        chosenIdx = found >= 0 ? found : 0
      }

      next = candidates.splice(chosenIdx, 1)[0]
      if (candidates.length === 0) edges.delete(curr)

      prevDx = (next % stride) - cx
      prevDy = Math.floor(next / stride) - cy
    }

    if (loop.length >= 4) {
      loops.push(loop)
    }
  }

  // 平滑 + 简化 + 归一化到世界尺寸
  const centerX = gw / 2
  const centerY = gh / 2
  const maxWUnits = traceOpts.maxWidthUnits ?? 5.2
  const maxHUnits = traceOpts.maxHeightUnits ?? 1.9
  const smoothIter = traceOpts.smoothIterations ?? 2
  const eps = traceOpts.simplifyEpsilon ?? 0.72
  const pixelScale =
    traceOpts.fixedPixelScale ?? Math.min(maxWUnits / gw, maxHUnits / gh)

  interface PolyInfo {
    points: Point2D[]
    area: number
    absArea: number
    bbox: { minX: number; maxX: number; minY: number; maxY: number }
  }

  const polys: PolyInfo[] = []
  for (const rawLoop of loops) {
    const smoothed = smoothClosedPolygon(rawLoop, smoothIter)
    const simplified = simplifyClosedPolygon(smoothed, eps)
    if (simplified.length < 3) continue

    // 转换到 3D 坐标系（居中且 Y 轴朝上）
    const worldPts = simplified.map((p) => ({
      x: (p.x - centerX) * pixelScale,
      y: -(p.y - centerY) * pixelScale
    }))

    const area = signedArea(worldPts)
    const absArea = Math.abs(area)
    if (absArea < 0.00025) continue

    let bMinX = Infinity
    let bMaxX = -Infinity
    let bMinY = Infinity
    let bMaxY = -Infinity
    for (const p of worldPts) {
      if (p.x < bMinX) bMinX = p.x
      if (p.x > bMaxX) bMaxX = p.x
      if (p.y < bMinY) bMinY = p.y
      if (p.y > bMaxY) bMaxY = p.y
    }
    polys.push({
      points: worldPts,
      area,
      absArea,
      bbox: { minX: bMinX, maxX: bMaxX, minY: bMinY, maxY: bMaxY }
    })
  }

  // 按面积从大到小排序，计算包含层级以准确划分外轮廓与孔洞
  polys.sort((a, b) => b.absArea - a.absArea)

  const parentIndex = new Array<number>(polys.length).fill(-1)
  const depth = new Array<number>(polys.length).fill(0)

  for (let i = 0; i < polys.length; i++) {
    const sample = polys[i].points[0]
    let directParent = -1
    let d = 0
    for (let j = i - 1; j >= 0; j--) {
      const b = polys[j].bbox
      if (sample.x < b.minX || sample.x > b.maxX || sample.y < b.minY || sample.y > b.maxY) {
        continue
      }
      if (pointInPolygon(sample, polys[j].points)) {
        d++
        if (directParent === -1) {
          directParent = j
        }
      }
    }
    parentIndex[i] = directParent
    depth[i] = d
  }

  const shapeMap = new Map<number, THREE.Shape>()
  const shapes: THREE.Shape[] = []

  // 偶数深度为实心 Shape（逆时针 CCW）
  for (let i = 0; i < polys.length; i++) {
    if (depth[i] % 2 === 0) {
      const pts = polys[i].area < 0 ? [...polys[i].points].reverse() : polys[i].points
      const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, p.y)))
      shapeMap.set(i, shape)
      shapes.push(shape)
    }
  }

  // 奇数深度为父 Shape 的孔洞 Hole（顺时针 CW）
  for (let i = 0; i < polys.length; i++) {
    if (depth[i] % 2 === 1) {
      const pIdx = parentIndex[i]
      const parentShape = shapeMap.get(pIdx)
      if (parentShape) {
        const pts = polys[i].area > 0 ? [...polys[i].points].reverse() : polys[i].points
        parentShape.holes.push(new THREE.Path(pts.map((p) => new THREE.Vector2(p.x, p.y))))
      }
    }
  }

  return shapes
}

function smoothClosedPolygon(pts: Point2D[], iterations: number): Point2D[] {
  let current = pts
  for (let iter = 0; iter < iterations; iter++) {
    const next: Point2D[] = new Array(current.length)
    const n = current.length
    for (let i = 0; i < n; i++) {
      const prev = current[(i - 1 + n) % n]
      const curr = current[i]
      const after = current[(i + 1) % n]
      next[i] = {
        x: prev.x * 0.22 + curr.x * 0.56 + after.x * 0.22,
        y: prev.y * 0.22 + curr.y * 0.56 + after.y * 0.22
      }
    }
    current = next
  }
  return current
}

function simplifyClosedPolygon(pts: Point2D[], epsilon: number): Point2D[] {
  if (pts.length <= 4) return pts
  // 找最远两点拆分两段做 Ramer-Douglas-Peucker
  let maxDist = -1
  let splitIdx = Math.floor(pts.length / 2)
  const p0 = pts[0]
  for (let i = 1; i < pts.length; i++) {
    const d = (pts[i].x - p0.x) ** 2 + (pts[i].y - p0.y) ** 2
    if (d > maxDist) {
      maxDist = d
      splitIdx = i
    }
  }

  const part1 = rdp(pts.slice(0, splitIdx + 1), epsilon)
  const part2 = rdp([...pts.slice(splitIdx), p0], epsilon)
  return [...part1.slice(0, -1), ...part2.slice(0, -1)]
}

function rdp(pts: Point2D[], eps: number): Point2D[] {
  if (pts.length <= 2) return pts
  const start = pts[0]
  const end = pts[pts.length - 1]
  let maxD = 0
  let maxIdx = 0

  for (let i = 1; i < pts.length - 1; i++) {
    const d = perpDistance(pts[i], start, end)
    if (d > maxD) {
      maxD = d
      maxIdx = i
    }
  }

  if (maxD > eps) {
    const left = rdp(pts.slice(0, maxIdx + 1), eps)
    const right = rdp(pts.slice(maxIdx), eps)
    return [...left.slice(0, -1), ...right]
  }
  return [start, end]
}

function perpDistance(p: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y)
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

function signedArea(pts: Point2D[]): number {
  let a = 0
  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i]
    const p2 = pts[(i + 1) % pts.length]
    a += p1.x * p2.y - p2.x * p1.y
  }
  return a * 0.5
}

function pointInPolygon(pt: Point2D, poly: Point2D[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x
    const yi = poly[i].y
    const xj = poly[j].x
    const yj = poly[j].y
    const intersect =
      yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-12) + xi
    if (intersect) inside = !inside
  }
  return inside
}

function computeShapesBounds(shapes: THREE.Shape[]): {
  minX: number
  maxX: number
  minY: number
  maxY: number
  width: number
  height: number
} {
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity

  for (const s of shapes) {
    for (const p of s.getPoints(12)) {
      if (p.x < minX) minX = p.x
      if (p.x > maxX) maxX = p.x
      if (p.y < minY) minY = p.y
      if (p.y > maxY) maxY = p.y
    }
  }
  if (!Number.isFinite(minX)) {
    return { minX: -1, maxX: 1, minY: -0.5, maxY: 0.5, width: 2, height: 1 }
  }
  return {
    minX,
    maxX,
    minY,
    maxY,
    width: Math.max(0.2, maxX - minX),
    height: Math.max(0.2, maxY - minY)
  }
}

function createGlowMaskFromCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const out = document.createElement('canvas')
  out.width = 512
  out.height = Math.max(160, Math.round((src.height / src.width) * 512))
  const ctx = out.getContext('2d')!

  // 必须填充纯黑底色，配合 AdditiveBlending 实现边缘完全透明的无接缝柔光晕
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, out.width, out.height)

  const padX = Math.round(out.width * 0.1)
  const padY = Math.round(out.height * 0.14)
  const drawW = out.width - padX * 2
  const drawH = out.height - padY * 2

  // 外层柔和漫射光晕
  ctx.filter = 'blur(16px)'
  ctx.globalAlpha = 0.65
  ctx.drawImage(src, padX, padY, drawW, drawH)

  // 内层贴字边缘亮晕
  ctx.filter = 'blur(6px)'
  ctx.globalAlpha = 0.9
  ctx.drawImage(src, padX, padY, drawW, drawH)

  ctx.filter = 'none'
  ctx.globalAlpha = 1
  return out
}

function createGlowMaskFromShapes(
  shapes: THREE.Shape[],
  bounds: { minX: number; maxX: number; minY: number; maxY: number; width: number; height: number }
): HTMLCanvasElement {
  const w = 512
  const h = Math.max(160, Math.round((bounds.height / bounds.width) * 440) + 80)
  const raw = document.createElement('canvas')
  raw.width = w
  raw.height = h
  const ctx = raw.getContext('2d')!

  const pad = 48
  const sx = (w - pad * 2) / bounds.width
  const sy = (h - pad * 2) / bounds.height
  const s = Math.min(sx, sy)
  const ox = w / 2 - ((bounds.minX + bounds.maxX) / 2) * s
  const oy = h / 2 + ((bounds.minY + bounds.maxY) / 2) * s

  ctx.fillStyle = '#ffffff'
  for (const shape of shapes) {
    ctx.beginPath()
    const pts = shape.getPoints(16)
    pts.forEach((p, idx) => {
      const px = ox + p.x * s
      const py = oy - p.y * s
      if (idx === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    })
    ctx.closePath()
    for (const hole of shape.holes) {
      const hPts = hole.getPoints(12)
      hPts.forEach((p, idx) => {
        const px = ox + p.x * s
        const py = oy - p.y * s
        if (idx === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      })
      ctx.closePath()
    }
    ctx.fill('evenodd')
  }

  return createGlowMaskFromCanvas(raw)
}
