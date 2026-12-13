<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { X, Crop, Check, RotateCcw, Sparkles, Loader2 } from 'lucide-vue-next'
import type { PhotoSceneParams } from '../types/signage'
import { executeAiPhotorealisticRender, loadAiProviderSettings } from '../services/aiRender'

interface Point2D {
  x: number
  y: number
}

const props = defineProps<{
  visible: boolean
  photoUrl: string | null
  params: PhotoSceneParams
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'apply', patch: Partial<PhotoSceneParams>): void
  (e: 'rectified-photo', dataUrl: string): void
}>()

const rectifying = ref(false)
const rectifyMsg = ref('')
let rectifyPollTimer: number | null = null

function stopRectifyPoll() {
  if (rectifyPollTimer !== null) {
    window.clearInterval(rectifyPollTimer)
    rectifyPollTimer = null
  }
}

async function handleAiRectifyPhoto() {
  if (rectifying.value || !props.photoUrl) return
  if (!props.photoUrl.startsWith('data:image/')) {
    rectifyMsg.value = '内置标准街景已是正视图，请先上传你自己的斜拍门头照再点击矫正'
    return
  }

  const aiSettings = loadAiProviderSettings()
  const hasOwnApi = Boolean(aiSettings.apiKey?.trim()) || aiSettings.provider === 'sd-webui'

  rectifying.value = true
  try {
    if (hasOwnApi) {
      rectifyMsg.value = `正在通过你配置的 ${aiSettings.model || 'AI API'} 拉正门头视角并清理旧字...`
      const rectifyPrompt = customRectifyPrompt.value.trim() || buildDefaultRectifyPrompt()

      const result = await executeAiPhotorealisticRender({
        settings: aiSettings,
        sourceImageDataUrl: props.photoUrl,
        prompt: rectifyPrompt,
        negativePrompt:
          'oblique view, side angle, angled facade, receding perspective, trapezoidal signboard, tilted horizontal lines, vanishing point, diagonal roofline, text, letters, chinese characters, phone numbers, logo, watermark'
      })
      rectifying.value = false
      rectifyMsg.value = ''
      emit('rectified-photo', result.imageDataUrl)
      emit('close')
      return
    }

    // 未配置个人 API Key 时：线上静态部署环境直接提示填写 API Key，本地开发环境回退到 Antigravity 桥接通道
    const isLocalHost =
      window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost'
    if (!isLocalHost) {
      rectifying.value = false
      rectifyMsg.value =
        '线上版请先点击顶部「AI 实景渲染」→ 选择「🍌 香蕉 API」→ 粘贴您的 API Key，再点击「AI 一键拉正视角」'
      return
    }

    rectifyMsg.value = '已发送至 Antigravity AI，正在将斜拍门头拉正为高清正视空门头...'
    const res = await fetch('/api/ai-bridge/rectify-photo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        photoDataUrl: props.photoUrl,
        corners: corners.map((c) => ({ x: Number(c.x.toFixed(4)), y: Number(c.y.toFixed(4)) })),
        yawDeg: solvedParams.value.yawDeg,
        pitchDeg: solvedParams.value.pitchDeg,
        rollDeg: solvedParams.value.rollDeg,
        fileName: props.params.fileName || '自定义门头照'
      })
    })
    const rawText = await res.text()
    let data: { ok?: boolean; error?: string } = {}
    try {
      data = rawText ? (JSON.parse(rawText) as { ok?: boolean; error?: string }) : {}
    } catch {
      data = {}
    }
    if (!res.ok || !data.ok) {
      throw new Error(data.error || '提交矫正任务失败（请确认本地服务在线或配置个人 API Key）')
    }

    stopRectifyPoll()
    rectifyPollTimer = window.setInterval(async () => {
      try {
        const stRes = await fetch('/api/ai-bridge/rectify-status')
        const st = (await stRes.json()) as {
          ready?: boolean
          resultDataUrl?: string | null
          message?: string
          stage?: string
        }
        if (st.message) rectifyMsg.value = st.message
        if (st.ready && st.resultDataUrl) {
          stopRectifyPoll()
          rectifying.value = false
          rectifyMsg.value = ''
          emit('rectified-photo', st.resultDataUrl)
          emit('close')
        } else if (st.stage === 'error') {
          stopRectifyPoll()
          rectifying.value = false
        }
      } catch {
        // retry on next tick
      }
    }, 1500)
  } catch (err) {
    rectifying.value = false
    rectifyMsg.value = err instanceof Error ? err.message : '提交矫正失败'
  }
}

onBeforeUnmount(() => {
  stopRectifyPoll()
})

const imgWrapRef = ref<HTMLElement | null>(null)
type DragMode = 'none' | 'corner' | 'move' | 'draw'
const dragMode = ref<DragMode>('none')
const activeCornerIdx = ref<number>(-1)
const dragOrigin = { x: 0, y: 0 }
let quadSnapshot: Point2D[] = []

// 四个独立可拖动透视角点：0=左上(TL), 1=右上(TR), 2=右下(BR), 3=左下(BL)
const corners = reactive<Point2D[]>([
  { x: 0.24, y: 0.23 },
  { x: 0.76, y: 0.23 },
  { x: 0.76, y: 0.45 },
  { x: 0.24, y: 0.45 }
])

const CORNER_LABELS = ['左上', '右上', '右下', '左下']

interface FasciaMaterialOption {
  id: string
  label: string
  swatch: string
  promptEn: string
}

const FASCIA_MATERIAL_OPTIONS: FasciaMaterialOption[] = [
  {
    id: 'keep',
    label: '保留原门头材质',
    swatch: 'linear-gradient(135deg,#64748b,#334155)',
    promptEn: 'its exact original material, texture, and color'
  },
  {
    id: 'alu-composite-black',
    label: '哑光黑铝塑板',
    swatch: 'linear-gradient(135deg,#272a32,#12141a)',
    promptEn: 'sleek matte charcoal-black aluminum composite panels (ACP) with crisp fine architectural seam lines'
  },
  {
    id: 'alu-composite-white',
    label: '象牙白铝塑板',
    swatch: 'linear-gradient(135deg,#fbfaf6,#e5e2d9)',
    promptEn: 'clean matte warm ivory-white aluminum composite panels (ACP) with subtle precision panel seams'
  },
  {
    id: 'alu-composite-grey',
    label: '高级灰铝塑板',
    swatch: 'linear-gradient(135deg,#6b7280,#4b5563)',
    promptEn: 'modern matte architectural medium-dark concrete-grey aluminum composite panels (ACP) with fine flush seams'
  },
  {
    id: 'alu-grille',
    label: '铝合金竖格栅',
    swatch: 'repeating-linear-gradient(90deg,#1f2937 0 4px,#374151 4px 7px)',
    promptEn: 'modern architectural dark charcoal anodized aluminum vertical louver grille slats with crisp shadow depth'
  },
  {
    id: 'wood-grille',
    label: '生态木/胡桃木格栅',
    swatch: 'repeating-linear-gradient(90deg,#7c4d2b 0 4px,#4a2c16 4px 7px)',
    promptEn: 'warm natural walnut wood-grain vertical slatted WPC Great-Wall fluted grille cladding with crisp architectural grooves'
  },
  {
    id: 'color-steel-buckle',
    label: '烤漆彩钢扣板',
    swatch: 'repeating-linear-gradient(180deg,#1e3a8a 0 4px,#172554 4px 7px)',
    promptEn: 'clean brand-new deep navy-blue baked-enamel horizontal ribbed color-steel buckle fascia panels'
  },
  {
    id: 'perforated-metal',
    label: '金属冲孔铝单板',
    swatch: 'radial-gradient(circle,#0f172a 1.5px,#475569 1.5px)',
    promptEn: 'modern architectural dark gunmetal perforated aluminum sheet fascia with uniform fine circular punch-hole pattern'
  },
  {
    id: 'corrugated-metal',
    label: '波浪瓦楞金属板',
    swatch: 'repeating-linear-gradient(90deg,#334155 0 3px,#64748b 3px 6px)',
    promptEn: 'trendy matte dark slate-grey corrugated wave metal sheet fascia panels with crisp vertical ridges'
  },
  {
    id: 'brushed-titanium',
    label: '拉丝黑钛不锈钢板',
    swatch: 'linear-gradient(135deg,#3f4654,#181c24 55%,#4b5563)',
    promptEn: 'luxury brushed black-titanium stainless steel cladding panels with subtle horizontal metallic hairline sheen'
  },
  {
    id: 'dark-slate',
    label: '干挂深灰岩板',
    swatch: 'linear-gradient(135deg,#373c46,#20242b)',
    promptEn: 'upscale dry-hung matte dark charcoal sintered stone / slate architectural slabs with natural subtle mineral veining'
  },
  {
    id: 'microcement',
    label: '侘寂风微水泥漆',
    swatch: 'linear-gradient(135deg,#d6cfc2,#b5aca0)',
    promptEn: 'warm beige-taupe wabi-sabi microcement / travertine textured plaster fascia surface with soft organic matte trowel texture'
  }
]

const selectedFasciaMaterial = ref<string>('keep')
const promptLang = ref<'zh' | 'en'>('zh')
const customRectifyPrompt = ref<string>('')
const promptManuallyEdited = ref<boolean>(false)

function buildDefaultRectifyPrompt(lang: 'zh' | 'en' = promptLang.value): string {
  const yaw = solvedParams.value.yawDeg
  const matOpt =
    FASCIA_MATERIAL_OPTIONS.find((m) => m.id === selectedFasciaMaterial.value) ??
    FASCIA_MATERIAL_OPTIONS[0]

  if (lang === 'zh') {
    const sideHintZh =
      yaw > 4
        ? `原图是从左侧斜拍的（约 ${Math.abs(yaw)}° 偏转，右侧向远处收缩）。请务必将虚拟相机水平向右移动到门头正中垂线位置，完全正对建筑立面拍摄。`
        : yaw < -4
          ? `原图是从右侧斜拍的（约 ${Math.abs(yaw)}° 偏转，左侧向远处收缩）。请务必将虚拟相机水平向左移动到门头正中垂线位置，完全正对建筑立面拍摄。`
          : '请将虚拟相机放在门头正中人眼平视位置，完全垂直正对建筑立面拍摄。'

    const fasciaZh =
      matOpt.id === 'keep'
        ? '3. 100% 空白门头底板（彻底去旧字）：彻底清除原门头招牌上的所有旧文字、汉字、电话号码和 Logo，保留原本干净连续的底板材质、纹理与颜色，不留任何残影。'
        : `3. 100% 空白新材质门头底板（彻底去旧字并换材质）：彻底清除原门头招牌上的所有旧文字、汉字、电话号码和 Logo，同时仅将选中的门头招牌底板区域替换为全新的「${matOpt.label}」材质，严丝合缝贴合原门头边框，光影反射自然真实。`

    return [
      '请将这张商业门头实拍照片重新拍摄并透视矫正为严格的 16:9 横屏「100% 标准正面建筑立面实景照片」。',
      `1. 强制水平与垂直双方向拉正视角：${sideHintZh} 相机光轴必须与门头墙面呈 90° 严格垂直（0° 水平偏转、0° 俯仰、0° 倾斜）。`,
      '2. 严格水平平行（零梯形斜边）：招牌底板的上下边缘、建筑外墙砖缝、二层窗框、卷帘门盒等所有水平线条必须与 16:9 画面上下边 100% 严格水平平行；招牌左右两侧高度必须完全相等，彻底消除梯形收缩与侧拍透视，左右门洞对称等宽。',
      fasciaZh,
      '4. 忠实保留原建筑环境：完整保留门头底板以外的真实外墙瓷砖、玻璃门窗、卷帘门、二层窗户、人行道地面与自然光影，输出高清写实商业摄影大片，无任何水印。'
    ].join('\n')
  }

  const sideHint =
    yaw > 4
      ? `The original photo was shot from an oblique LEFT-side angle (~${Math.abs(yaw)}° yaw, right side receding away). You MUST physically move the camera to the RIGHT so it stands DEAD-CENTER directly in front of the storefront facade.`
      : yaw < -4
        ? `The original photo was shot from an oblique RIGHT-side angle (~${Math.abs(yaw)}° yaw, left side receding away). You MUST physically move the camera to the LEFT so it stands DEAD-CENTER directly in front of the storefront facade.`
        : 'Re-shoot the storefront from a 100% dead-center, eye-level, perpendicular frontal camera position.'

  const fasciaInstruction =
    matOpt.id === 'keep'
      ? '3. 100% BLANK SIGNBOARD FASCIA (ZERO TEXT): Completely remove ALL existing text, Chinese characters, phone numbers, and logos from the main signboard fascia panel, leaving a completely clean, continuous, empty signboard surface in its exact original material, ribbed texture, and color.'
      : `3. 100% BLANK SIGNBOARD FASCIA WITH NEW MATERIAL (ZERO TEXT): Completely remove ALL existing text, Chinese characters, phone numbers, and logos from the main signboard fascia panel, AND replace ONLY the signboard fascia panel material with ${matOpt.promptEn}, cleanly fitted within the exact signboard frame with realistic architectural lighting and reflections.`

  return [
    'RE-SHOOT and perspective-rectify this commercial storefront photograph into a STRICT 100% STRAIGHT-ON FRONT ARCHITECTURAL ELEVATION photograph (16:9 landscape).',
    `1. MANDATORY HORIZONTAL & VERTICAL CAMERA RELOCATION: ${sideHint} The camera optical axis MUST be 90° perpendicular to the storefront wall (0° horizontal yaw, 0° vertical pitch, 0° roll).`,
    '2. STRICT HORIZONTAL PARALLELISM (ZERO TRAPEZOID): The top edge and bottom edge of the signboard fascia, all horizontal wall tile grout lines, window frames, and roller shutter boxes MUST be 100% strictly horizontal and perfectly parallel to the top and bottom edges of the 16:9 image frame. The left vertical height and right vertical height of the signboard MUST be 100% identical — ZERO horizontal perspective convergence, ZERO diagonal receding lines, ZERO side-angle tapering. Both storefront door bays must appear equal in width and symmetrical.',
    fasciaInstruction,
    '4. FAITHFUL ARCHITECTURAL PRESERVATION: Preserve the exact real building materials outside the signboard fascia (wall tiles, glass doors, window frames, shutters, upper floor windows, sidewalk, and natural daylight). Output a crisp photorealistic 16:9 frontal architectural photograph, zero watermarks.'
  ].join('\n')
}

function switchPromptLang(lang: 'zh' | 'en') {
  if (promptLang.value === lang) return
  promptLang.value = lang
  promptManuallyEdited.value = false
  customRectifyPrompt.value = buildDefaultRectifyPrompt(lang)
}

function resetRectifyPrompt() {
  promptManuallyEdited.value = false
  customRectifyPrompt.value = buildDefaultRectifyPrompt(promptLang.value)
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v))
}

/**
 * 根据当前 PhotoSceneParams（含 yaw/pitch/roll）还原初始四点透视四边形
 */
function buildQuadFromParams(p: PhotoSceneParams): Point2D[] {
  const aspect = Math.max(0.6, Math.min(2.6, p.aspectRatio || 16 / 9))
  const w = Math.max(0.12, Math.min(0.9, p.boxWidth || 0.5))
  const h = p.boxHeight
    ? Math.max(0.05, Math.min(0.92, p.boxHeight))
    : Math.min(0.42, Math.max(0.12, w * 0.4))
  const yawFactor = Math.max(-0.32, Math.min(0.32, (p.yawDeg || 0) / 145))
  const pitchFactor = Math.max(-0.28, Math.min(0.28, (p.pitchDeg || 0) / 120))
  const rollRad = ((p.rollDeg || 0) * Math.PI) / 180

  const leftH = (h / 2) * (1 + yawFactor)
  const rightH = (h / 2) * (1 - yawFactor)
  const topW = (w / 2) * (1 + pitchFactor)
  const botW = (w / 2) * (1 - pitchFactor)

  const localPts: Point2D[] = [
    { x: -topW, y: -leftH },
    { x: topW, y: -rightH },
    { x: botW, y: rightH },
    { x: -botW, y: leftH }
  ]

  const cosR = Math.cos(rollRad)
  const sinR = Math.sin(rollRad)

  return localPts.map((pt) => {
    // 在等比像素空间旋转 rollRad（注意屏幕 Y 向下，Three.js rollDeg>0 逆时针）
    const sx = pt.x * aspect
    const sy = pt.y
    const rx = sx * cosR + sy * sinR
    const ry = -sx * sinR + sy * cosR
    return {
      x: clamp01(p.boxX + rx / aspect),
      y: clamp01(p.boxY + ry)
    }
  })
}

function setCorners(pts: Point2D[]) {
  for (let i = 0; i < 4; i++) {
    corners[i].x = pts[i].x
    corners[i].y = pts[i].y
  }
}

/**
 * 计算两条对角线 TL-BR 与 TR-BL 的精确透视交点（即矩形在透视投影下的真实中心）
 */
function computeDiagonalIntersection(pts: Point2D[]): Point2D {
  const [p0, p1, p2, p3] = pts
  const x1 = p0.x, y1 = p0.y
  const x2 = p2.x, y2 = p2.y
  const x3 = p1.x, y3 = p1.y
  const x4 = p3.x, y4 = p3.y
  const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
  if (Math.abs(denom) < 1e-6) {
    return {
      x: (p0.x + p1.x + p2.x + p3.x) / 4,
      y: (p0.y + p1.y + p2.y + p3.y) / 4
    }
  }
  const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom
  const ix = x1 + t * (x2 - x1)
  const iy = y1 + t * (y2 - y1)
  if (!Number.isFinite(ix) || !Number.isFinite(iy)) {
    return {
      x: (p0.x + p1.x + p2.x + p3.x) / 4,
      y: (p0.y + p1.y + p2.y + p3.y) / 4
    }
  }
  return { x: clamp01(ix), y: clamp01(iy) }
}

/**
 * 实时从 4 个自由透视节点反算 3D 挂载位置与透视欧拉角（Yaw / Pitch / Roll）
 */
const solvedParams = computed(() => {
  const [tl, tr, br, bl] = corners
  const aspect = Math.max(0.6, Math.min(2.6, props.params.aspectRatio || 16 / 9))

  const center = computeDiagonalIntersection(corners)

  const distIso = (a: Point2D, b: Point2D) =>
    Math.hypot((b.x - a.x) * aspect, b.y - a.y)

  const topW = distIso(tl, tr)
  const botW = distIso(bl, br)
  const leftH = distIso(tl, bl)
  const rightH = distIso(tr, br)

  // 水平透视 Yaw：按 42° 镜头精确反算（左边高右边矮 => 左侧近右侧远 => yawDeg > 0）
  const yawRatio = (leftH - rightH) / Math.max(0.001, leftH + rightH)
  const yawDeg = Math.max(-60, Math.min(60, Math.round(yawRatio * 220)))

  // 垂直俯仰 Pitch：上边宽下边窄 => 上侧近下侧远 => pitchDeg > 0；仰拍下宽上窄 => pitchDeg < 0
  const pitchRatio = (topW - botW) / Math.max(0.001, topW + botW)
  const pitchDeg = Math.max(-45, Math.min(45, Math.round(pitchRatio * 185)))

  // 平面倾斜 Roll：取上下两条水平边在等比空间中的平均倾角
  const topAngle = Math.atan2(-(tr.y - tl.y), (tr.x - tl.x) * aspect)
  const botAngle = Math.atan2(-(br.y - bl.y), (br.x - bl.x) * aspect)
  const rollDeg = Math.max(
    -35,
    Math.min(35, Math.round((((topAngle + botAngle) / 2) * 180) / Math.PI))
  )

  // 水平视觉宽度 + 透视余弦补偿，确保斜拍门头字宽不缩水
  const avgSpanNorm = ((topW + botW) / 2) / aspect
  const cosYaw = Math.max(0.55, Math.cos((yawDeg * Math.PI) / 180))
  const boxWidth = Math.max(0.1, Math.min(0.95, avgSpanNorm / cosYaw))

  // 垂直视觉高度 + 俯仰余弦补偿，确保灯箱导入时精确贴合选区上下边缘
  const avgHeightNorm = (leftH + rightH) / 2
  const cosPitch = Math.max(0.55, Math.cos((pitchDeg * Math.PI) / 180))
  const boxHeight = Math.max(0.05, Math.min(0.95, avgHeightNorm / cosPitch))

  return {
    boxX: Number(center.x.toFixed(3)),
    boxY: Number(center.y.toFixed(3)),
    boxWidth: Number(boxWidth.toFixed(3)),
    boxHeight: Number(boxHeight.toFixed(3)),
    quadCorners: corners.map((c) => ({ x: Number(c.x.toFixed(4)), y: Number(c.y.toFixed(4)) })),
    yawDeg,
    pitchDeg,
    rollDeg
  }
})

watch(
  () => props.visible,
  (open) => {
    if (open) {
      if (props.params.quadCorners && props.params.quadCorners.length === 4) {
        setCorners(props.params.quadCorners.map((c) => ({ x: c.x, y: c.y })))
      } else {
        setCorners(buildQuadFromParams(props.params))
      }
      promptManuallyEdited.value = false
      customRectifyPrompt.value = buildDefaultRectifyPrompt()
    }
  },
  { immediate: true }
)

watch([() => selectedFasciaMaterial.value, () => solvedParams.value.yawDeg], () => {
  if (!promptManuallyEdited.value) {
    customRectifyPrompt.value = buildDefaultRectifyPrompt()
  }
})

const polygonPointsAttr = computed(() =>
  corners.map((p) => `${(p.x * 100).toFixed(2)},${(p.y * 100).toFixed(2)}`).join(' ')
)

// 内部 3×3 透视辅助网格线（双线性插值）
const gridLines = computed(() => {
  const [tl, tr, br, bl] = corners
  const lerpPt = (a: Point2D, b: Point2D, t: number): Point2D => ({
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t
  })
  const lines: Array<{ x1: number; y1: number; x2: number; y2: number }> = []
  for (const t of [1 / 3, 2 / 3]) {
    const top = lerpPt(tl, tr, t)
    const bot = lerpPt(bl, br, t)
    lines.push({ x1: top.x * 100, y1: top.y * 100, x2: bot.x * 100, y2: bot.y * 100 })
    const left = lerpPt(tl, bl, t)
    const right = lerpPt(tr, br, t)
    lines.push({ x1: left.x * 100, y1: left.y * 100, x2: right.x * 100, y2: right.y * 100 })
  }
  return lines
})

function getNormCoords(e: PointerEvent): Point2D {
  const el = imgWrapRef.value
  if (!el) return { x: 0.5, y: 0.35 }
  const r = el.getBoundingClientRect()
  return {
    x: clamp01((e.clientX - r.left) / r.width),
    y: clamp01((e.clientY - r.top) / r.height)
  }
}

function isPointInQuad(pt: Point2D, poly: Point2D[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y
    const xj = poly[j].x, yj = poly[j].y
    const intersect =
      yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi
    if (intersect) inside = !inside
  }
  return inside
}

function onCornerPointerDown(idx: number, e: PointerEvent) {
  e.stopPropagation()
  dragMode.value = 'corner'
  activeCornerIdx.value = idx
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}

function onCanvasPointerDown(e: PointerEvent) {
  const pt = getNormCoords(e)
  dragOrigin.x = pt.x
  dragOrigin.y = pt.y
  quadSnapshot = corners.map((c) => ({ ...c }))

  if (isPointInQuad(pt, corners)) {
    dragMode.value = 'move'
  } else {
    dragMode.value = 'draw'
  }
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}

function onPointerMove(e: PointerEvent) {
  if (dragMode.value === 'none') return
  const pt = getNormCoords(e)

  if (dragMode.value === 'corner' && activeCornerIdx.value >= 0) {
    corners[activeCornerIdx.value].x = pt.x
    corners[activeCornerIdx.value].y = pt.y
    return
  }

  if (dragMode.value === 'move') {
    const dx = pt.x - dragOrigin.x
    const dy = pt.y - dragOrigin.y
    // 防止拖出画布外
    const minX = Math.min(...quadSnapshot.map((p) => p.x))
    const maxX = Math.max(...quadSnapshot.map((p) => p.x))
    const minY = Math.min(...quadSnapshot.map((p) => p.y))
    const maxY = Math.max(...quadSnapshot.map((p) => p.y))
    const clampedDx = Math.max(0 - minX, Math.min(1 - maxX, dx))
    const clampedDy = Math.max(0 - minY, Math.min(1 - maxY, dy))
    for (let i = 0; i < 4; i++) {
      corners[i].x = quadSnapshot[i].x + clampedDx
      corners[i].y = quadSnapshot[i].y + clampedDy
    }
    return
  }

  if (dragMode.value === 'draw') {
    const minX = Math.min(dragOrigin.x, pt.x)
    const maxX = Math.max(dragOrigin.x, pt.x)
    const minY = Math.min(dragOrigin.y, pt.y)
    const maxY = Math.max(dragOrigin.y, pt.y)
    if (maxX - minX < 0.04 || maxY - minY < 0.03) return
    setCorners([
      { x: minX, y: minY },
      { x: maxX, y: minY },
      { x: maxX, y: maxY },
      { x: minX, y: maxY }
    ])
  }
}

function onPointerUp() {
  dragMode.value = 'none'
  activeCornerIdx.value = -1
}

function resetBox() {
  setCorners([
    { x: 0.24, y: 0.23 },
    { x: 0.76, y: 0.23 },
    { x: 0.76, y: 0.45 },
    { x: 0.24, y: 0.45 }
  ])
}

function handleApply() {
  emit('apply', solvedParams.value)
  emit('close')
}
</script>

<template>
  <Transition name="fade">
    <div v-if="visible" class="backdrop" @click.self="$emit('close')">
      <div class="region-modal glass">
        <header class="head">
          <div class="head-left">
            <div class="head-icon"><Crop :size="16" /></div>
            <div>
              <h3>四点自由透视框选招牌区域（适配斜拍门头）</h3>
              <p>
                直接拖动 <strong>4 个金色角点</strong> 严丝合缝贴合斜拍门头四角，系统将自动反算 3D 透视角度与倾角；拖动框内可整体平移
              </p>
            </div>
          </div>
          <button class="close-btn" @click="$emit('close')"><X :size="18" /></button>
        </header>

        <div
          ref="imgWrapRef"
          class="photo-canvas-wrap"
          @pointerdown="onCanvasPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
        >
          <img v-if="photoUrl" :src="photoUrl" alt="现场实拍图" class="photo-img" draggable="false" />
          <div v-else class="photo-placeholder">
            <span>尚未上传自定义照片，当前框选将作用于默认示例门头底图</span>
          </div>

          <!-- 四点透视多边形与内部 3×3 透视网格 -->
          <svg class="quad-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
            <polygon :points="polygonPointsAttr" class="quad-fill" />
            <line
              v-for="(l, idx) in gridLines"
              :key="idx"
              :x1="l.x1"
              :y1="l.y1"
              :x2="l.x2"
              :y2="l.y2"
              class="quad-grid"
            />
            <line
              :x1="corners[0].x * 100"
              :y1="corners[0].y * 100"
              :x2="corners[2].x * 100"
              :y2="corners[2].y * 100"
              class="quad-diag"
            />
            <line
              :x1="corners[1].x * 100"
              :y1="corners[1].y * 100"
              :x2="corners[3].x * 100"
              :y2="corners[3].y * 100"
              class="quad-diag"
            />
            <polygon :points="polygonPointsAttr" class="quad-stroke" />
          </svg>

          <!-- 中心透视锚点提示 -->
          <div
            class="center-badge"
            :style="{ left: `${solvedParams.boxX * 100}%`, top: `${solvedParams.boxY * 100}%` }"
          >
            3D 招牌透视面
          </div>

          <!-- 四个独立可拖动透视角点手柄 -->
          <button
            v-for="(pt, idx) in corners"
            :key="idx"
            type="button"
            class="corner-handle"
            :class="{ active: activeCornerIdx === idx }"
            :style="{ left: `${pt.x * 100}%`, top: `${pt.y * 100}%` }"
            :title="`拖动调整${CORNER_LABELS[idx]}角点`"
            @pointerdown="onCornerPointerDown(idx, $event)"
            @pointermove="onPointerMove"
            @pointerup="onPointerUp"
          >
            <span class="handle-tag">{{ CORNER_LABELS[idx] }}</span>
          </button>
        </div>

        <!-- 选中招牌区域底板材质替换选择器（市面常用 12 种商业门头材料） -->
        <div class="material-bar">
          <div class="material-bar-head">
            <span>门头底板材质（AI 拉正视角时同步替换为新底板）：</span>
            <strong>{{ FASCIA_MATERIAL_OPTIONS.find((m) => m.id === selectedFasciaMaterial)?.label }}</strong>
          </div>
          <div class="material-pills">
            <button
              v-for="m in FASCIA_MATERIAL_OPTIONS"
              :key="m.id"
              type="button"
              class="mat-pill"
              :class="{ active: selectedFasciaMaterial === m.id }"
              :disabled="rectifying"
              @click="selectedFasciaMaterial = m.id"
            >
              <span class="mat-swatch" :style="{ background: m.swatch }"></span>
              <span>{{ m.label }}</span>
            </button>
          </div>
        </div>

        <!-- 可编辑自定义 AI 矫正提示词（支持中英文切换与自由追加） -->
        <div class="prompt-bar">
          <div class="material-bar-head">
            <span>AI 矫正与换材质提示词（已自动填入默认指令，可直接追加你的额外要求）：</span>
            <div class="prompt-head-actions">
              <div class="lang-switch">
                <button
                  type="button"
                  :class="{ active: promptLang === 'zh' }"
                  :disabled="rectifying"
                  @click="switchPromptLang('zh')"
                >
                  中文
                </button>
                <button
                  type="button"
                  :class="{ active: promptLang === 'en' }"
                  :disabled="rectifying"
                  @click="switchPromptLang('en')"
                >
                  English
                </button>
              </div>
              <button
                type="button"
                class="reset-prompt-btn"
                :disabled="rectifying"
                @click="resetRectifyPrompt"
              >
                <RotateCcw :size="11" />
                <span>恢复默认</span>
              </button>
            </div>
          </div>
          <textarea
            v-model="customRectifyPrompt"
            class="rectify-prompt-textarea"
            rows="3"
            :disabled="rectifying"
            placeholder="可直接在默认矫正提示词末尾追加要求，例如：去掉门口电动车、上方增加 4 盏暖光洗墙射灯..."
            @input="promptManuallyEdited = true"
          ></textarea>
        </div>

        <footer class="foot">
          <div class="coords">
            <span v-if="rectifyMsg" class="rectify-status">{{ rectifyMsg }}</span>
            <template v-else>
              宽 <strong>{{ Math.round(solvedParams.boxWidth * 100) }}%</strong> ·
              水平透视 <strong>{{ solvedParams.yawDeg }}°</strong> ·
              俯仰 <strong>{{ solvedParams.pitchDeg }}°</strong> ·
              倾斜 <strong>{{ solvedParams.rollDeg }}°</strong>
            </template>
          </div>
          <div class="btns">
            <button
              class="pill-btn rectify-btn"
              :disabled="rectifying || !photoUrl"
              title="将斜拍门头照直接发给 Antigravity AI，智能拉正为正视高清空门头并返回"
              @click="handleAiRectifyPhoto"
            >
              <Loader2 v-if="rectifying" :size="13" class="spin" />
              <Sparkles v-else :size="13" />
              <span>{{ rectifying ? 'AI 正在拉正视角...' : 'AI 一键拉正视角' }}</span>
            </button>
            <button class="pill-btn" :disabled="rectifying" @click="resetBox">
              <RotateCcw :size="13" /><span>恢复正视矩形</span>
            </button>
            <button class="pill-btn primary" :disabled="rectifying" @click="handleApply">
              <Check :size="14" /><span>应用透视到 3D 上墙空间</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(6, 9, 15, 0.78);
  backdrop-filter: blur(10px);
  display: grid;
  place-items: center;
  padding: 20px;
}

.region-modal {
  width: min(940px, 95vw);
  border-radius: 20px;
  padding: 18px 20px;
  background: var(--bg-panel-strong);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.head-left {
  display: flex;
  align-items: center;
  gap: 11px;
}

.head-icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--accent-soft);
  color: var(--accent);
  display: grid;
  place-items: center;
}

.head h3 {
  font-size: 15.5px;
  font-weight: 650;
}

.head p {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 2px;
}

.head p strong {
  color: var(--accent);
}

.close-btn {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: var(--text-sub);
  display: grid;
  place-items: center;
  cursor: pointer;
}

.photo-canvas-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  max-height: 64vh;
  border-radius: 14px;
  overflow: visible;
  border: 1px solid var(--border);
  background: #121620;
  cursor: crosshair;
  user-select: none;
  touch-action: none;
}

.photo-img {
  width: 100%;
  height: 100%;
  object-fit: fill;
  border-radius: 13px;
  display: block;
}

.photo-placeholder {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  background: linear-gradient(180deg, #4b5563 0%, #272b33 35%, #1c2129 100%);
  color: rgba(255, 255, 255, 0.55);
  font-size: 13px;
}

.quad-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.quad-fill {
  fill: rgba(240, 185, 91, 0.16);
}

.quad-stroke {
  fill: none;
  stroke: #f0b95b;
  stroke-width: 0.45;
  vector-effect: non-scaling-stroke;
}

.quad-grid {
  stroke: rgba(240, 185, 91, 0.42);
  stroke-width: 0.22;
  stroke-dasharray: 1.2 1.2;
}

.quad-diag {
  stroke: rgba(56, 189, 248, 0.35);
  stroke-width: 0.18;
}

.center-badge {
  position: absolute;
  transform: translate(-50%, -50%);
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(12, 15, 22, 0.78);
  border: 1px solid rgba(240, 185, 91, 0.55);
  color: #fde68a;
  font-size: 11px;
  font-weight: 600;
  pointer-events: none;
  white-space: nowrap;
}

.corner-handle {
  position: absolute;
  width: 22px;
  height: 22px;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  border: 2.5px solid #fffbeb;
  background: #f0b95b;
  box-shadow: 0 0 0 3px rgba(10, 13, 20, 0.75), 0 4px 12px rgba(0, 0, 0, 0.55);
  cursor: grab;
  padding: 0;
  z-index: 5;
  transition: transform 0.1s ease, background 0.1s ease;
}

.corner-handle:hover,
.corner-handle.active {
  transform: translate(-50%, -50%) scale(1.22);
  background: #38bdf8;
  cursor: grabbing;
}

.handle-tag {
  position: absolute;
  top: -22px;
  left: 50%;
  transform: translateX(-50%);
  padding: 1px 6px;
  border-radius: 5px;
  background: rgba(10, 13, 20, 0.86);
  color: #f8fafc;
  font-size: 10px;
  font-weight: 600;
  white-space: nowrap;
  pointer-events: none;
}

.foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.material-bar {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--border);
}

.material-bar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11.5px;
  color: var(--text-sub);
}

.material-bar-head strong {
  color: var(--accent);
}

.material-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.mat-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 27px;
  padding: 0 9px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.03);
  color: var(--text-sub);
  font-size: 11px;
  cursor: pointer;
  transition: all 0.14s ease;
}

.mat-pill:hover:not(:disabled) {
  border-color: var(--border-hover);
  color: var(--text-main);
}

.mat-pill.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}

.mat-swatch {
  width: 12px;
  height: 12px;
  border-radius: 4px;
  border: 1px solid rgba(255, 255, 255, 0.25);
  flex-shrink: 0;
}

.prompt-bar {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px 12px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid var(--border);
}

.prompt-head-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.lang-switch {
  display: inline-flex;
  border-radius: 6px;
  border: 1px solid var(--border);
  overflow: hidden;
  background: rgba(255, 255, 255, 0.03);
}

.lang-switch button {
  height: 22px;
  padding: 0 8px;
  border: none;
  background: transparent;
  color: var(--text-sub);
  font-size: 11px;
  cursor: pointer;
}

.lang-switch button.active {
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}

.reset-prompt-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-sub);
  font-size: 11px;
  cursor: pointer;
}

.reset-prompt-btn:hover:not(:disabled) {
  border-color: var(--accent);
  color: var(--accent);
}

.rectify-prompt-textarea {
  width: 100%;
  resize: vertical;
  min-height: 62px;
  max-height: 140px;
  padding: 8px 10px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: rgba(10, 13, 20, 0.72);
  color: var(--text-main);
  font-size: 11.5px;
  line-height: 1.48;
  font-family: ui-monospace, 'Cascadia Mono', 'Microsoft YaHei', monospace;
  outline: none;
}

.rectify-prompt-textarea:focus {
  border-color: var(--accent);
}

.coords {
  font-size: 12px;
  color: var(--text-sub);
}

.coords strong {
  color: var(--accent);
}

.btns {
  display: flex;
  align-items: center;
  gap: 8px;
}

.rectify-btn {
  border-color: rgba(192, 132, 252, 0.55);
  background: linear-gradient(135deg, rgba(168, 85, 247, 0.24), rgba(240, 185, 91, 0.22));
  color: #f3e8ff;
}

.rectify-btn:hover:not(:disabled) {
  border-color: #d8b4fe;
  filter: brightness(1.1);
}

.rectify-status {
  color: #fde68a;
  font-weight: 600;
}

.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.18s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
