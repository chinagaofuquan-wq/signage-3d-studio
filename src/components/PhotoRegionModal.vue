<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { X, Crop, Check, RotateCcw } from 'lucide-vue-next'
import type { PhotoSceneParams } from '../types/signage'

const props = defineProps<{
  visible: boolean
  photoUrl: string | null
  params: PhotoSceneParams
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'apply', patch: Partial<PhotoSceneParams>): void
}>()

const imgWrapRef = ref<HTMLElement | null>(null)
const dragging = ref(false)
const dragStart = { x: 0, y: 0 }

const draft = reactive({
  boxX: props.params.boxX,
  boxY: props.params.boxY,
  boxWidth: props.params.boxWidth,
  boxHeight: Math.min(0.45, Math.max(0.12, props.params.boxWidth * 0.42))
})

watch(
  () => props.visible,
  (open) => {
    if (open) {
      draft.boxX = props.params.boxX
      draft.boxY = props.params.boxY
      draft.boxWidth = props.params.boxWidth
      draft.boxHeight = Math.min(0.45, Math.max(0.12, props.params.boxWidth * 0.42))
    }
  }
)

const rectStyle = computed(() => {
  const left = Math.max(0, (draft.boxX - draft.boxWidth / 2) * 100)
  const top = Math.max(0, (draft.boxY - draft.boxHeight / 2) * 100)
  return {
    left: `${left}%`,
    top: `${top}%`,
    width: `${Math.min(100 - left, draft.boxWidth * 100)}%`,
    height: `${Math.min(100 - top, draft.boxHeight * 100)}%`
  }
})

function getNormCoords(e: PointerEvent): { x: number; y: number } {
  const el = imgWrapRef.value
  if (!el) return { x: 0.5, y: 0.35 }
  const r = el.getBoundingClientRect()
  return {
    x: Math.max(0.02, Math.min(0.98, (e.clientX - r.left) / r.width)),
    y: Math.max(0.02, Math.min(0.98, (e.clientY - r.top) / r.height))
  }
}

function onPointerDown(e: PointerEvent) {
  const pt = getNormCoords(e)
  dragging.value = true
  dragStart.x = pt.x
  dragStart.y = pt.y
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}

function onPointerMove(e: PointerEvent) {
  if (!dragging.value) return
  const pt = getNormCoords(e)
  const minX = Math.min(dragStart.x, pt.x)
  const maxX = Math.max(dragStart.x, pt.x)
  const minY = Math.min(dragStart.y, pt.y)
  const maxY = Math.max(dragStart.y, pt.y)

  const w = Math.max(0.12, Math.min(0.92, maxX - minX))
  const h = Math.max(0.08, Math.min(0.65, maxY - minY))
  draft.boxX = (minX + maxX) / 2
  draft.boxY = (minY + maxY) / 2
  draft.boxWidth = w
  draft.boxHeight = h
}

function onPointerUp() {
  dragging.value = false
}

function resetBox() {
  draft.boxX = 0.5
  draft.boxY = 0.34
  draft.boxWidth = 0.52
  draft.boxHeight = 0.22
}

function handleApply() {
  emit('apply', {
    boxX: Number(draft.boxX.toFixed(3)),
    boxY: Number(draft.boxY.toFixed(3)),
    boxWidth: Number(draft.boxWidth.toFixed(3))
  })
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
              <h3>在现场实拍照片上框选招牌安装区域</h3>
              <p>按住鼠标左键在照片门头/墙面上拖出一个矩形区域，系统将按此位置和比例自动挂载 3D 发光标识</p>
            </div>
          </div>
          <button class="close-btn" @click="$emit('close')"><X :size="18" /></button>
        </header>

        <div
          ref="imgWrapRef"
          class="photo-canvas-wrap"
          @pointerdown="onPointerDown"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
        >
          <img v-if="photoUrl" :src="photoUrl" alt="现场实拍图" class="photo-img" draggable="false" />
          <div v-else class="photo-placeholder">
            <span>尚未上传自定义照片，当前框选将作用于默认示例门头底图</span>
          </div>

          <div class="selection-box" :style="rectStyle">
            <span class="sel-label">
              3D 标识安装区 · 宽 {{ Math.round(draft.boxWidth * 100) }}%
            </span>
            <span class="corner tl"></span>
            <span class="corner tr"></span>
            <span class="corner bl"></span>
            <span class="corner br"></span>
          </div>
        </div>

        <footer class="foot">
          <div class="coords">
            中心 X：<strong>{{ Math.round(draft.boxX * 100) }}%</strong> ·
            中心 Y：<strong>{{ Math.round(draft.boxY * 100) }}%</strong> ·
            招牌宽度：<strong>{{ Math.round(draft.boxWidth * 100) }}%</strong>
          </div>
          <div class="btns">
            <button class="pill-btn" @click="resetBox">
              <RotateCcw :size="13" /><span>恢复居中</span>
            </button>
            <button class="pill-btn primary" @click="handleApply">
              <Check :size="14" /><span>应用到 3D 上墙空间</span>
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
  width: min(900px, 94vw);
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
  max-height: 62vh;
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

.selection-box {
  position: absolute;
  border: 2px dashed #f0b95b;
  background: rgba(240, 185, 91, 0.16);
  box-shadow: 0 0 0 9999px rgba(6, 9, 15, 0.35);
  pointer-events: none;
}

.sel-label {
  position: absolute;
  top: -26px;
  left: 0;
  padding: 2px 9px;
  border-radius: 999px;
  background: #f0b95b;
  color: #16130d;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
}

.corner {
  position: absolute;
  width: 9px;
  height: 9px;
  background: #f0b95b;
  border-radius: 2px;
}
.tl { top: -5px; left: -5px; }
.tr { top: -5px; right: -5px; }
.bl { bottom: -5px; left: -5px; }
.br { bottom: -5px; right: -5px; }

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
  font-variant-numeric: tabular-nums;
}

.coords strong {
  color: var(--accent);
}

.btns {
  display: flex;
  gap: 8px;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
