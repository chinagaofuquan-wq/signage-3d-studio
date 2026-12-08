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
      const rectifyPrompt = [
        'Edit and perspective-rectify this commercial storefront photograph into a 100% straight-on, eye-level, perfectly level frontal architectural elevation photograph (16:9 landscape).',
        '1. STRAIGHT-ON RECTIFICATION: Eliminate all horizontal perspective convergence, camera yaw, and tilt so the storefront facade and main signboard fascia are 100% straight, horizontal, and parallel to the camera.',
        '2. BLANK SIGNBOARD FASCIA (ZERO TEXT): Completely remove ALL existing text, letters, logos, and phone numbers from the main signboard fascia panel, leaving a completely clean, continuous, empty signboard panel in its original material and color ready for new 3D signage.',
        '3. FAITHFUL ARCHITECTURAL PRESERVATION: Preserve the exact real building facade materials, wall tiles, glass doors, window frames, shutters, upper floor windows, sidewalk, and natural lighting. Output a sharp photorealistic 16:9 commercial photograph with zero watermarks.'
      ].join('\n')

      const result = await executeAiPhotorealisticRender({
        settings: aiSettings,
        sourceImageDataUrl: props.photoUrl,
        prompt: rectifyPrompt,
        negativePrompt:
          'text, letters, chinese characters, phone numbers, logo, tilted horizon, oblique perspective, distorted facade, cartoon, watermark'
      })
      rectifying.value = false
      rectifyMsg.value = ''
      emit('rectified-photo', result.imageDataUrl)
      emit('close')
      return
    }

    // 未配置个人 API Key 时，回退到本地 Antigravity 桥接通道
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
    const data = (await res.json()) as { ok: boolean; error?: string }
    if (!res.ok || !data.ok) {
      throw new Error(data.error || '提交矫正任务失败（请确认本地服务在线）')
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

function clamp01(v: number): number {
  return Math.max(0.015, Math.min(0.985, v))
}

/**
 * 根据当前 PhotoSceneParams（含 yaw/pitch/roll）还原初始四点透视四边形
 */
function buildQuadFromParams(p: PhotoSceneParams): Point2D[] {
  const aspect = Math.max(0.6, Math.min(2.6, p.aspectRatio || 16 / 9))
  const w = Math.max(0.12, Math.min(0.9, p.boxWidth || 0.5))
  const h = Math.min(0.42, Math.max(0.12, w * 0.4))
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

watch(
  () => props.visible,
  (open) => {
    if (open) {
      setCorners(buildQuadFromParams(props.params))
    }
  },
  { immediate: true }
)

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

  return {
    boxX: Number(center.x.toFixed(3)),
    boxY: Number(center.y.toFixed(3)),
    boxWidth: Number(boxWidth.toFixed(3)),
    yawDeg,
    pitchDeg,
    rollDeg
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
    const clampedDx = Math.max(0.015 - minX, Math.min(0.985 - maxX, dx))
    const clampedDy = Math.max(0.015 - minY, Math.min(0.985 - maxY, dy))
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
  overflow: hidden;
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
