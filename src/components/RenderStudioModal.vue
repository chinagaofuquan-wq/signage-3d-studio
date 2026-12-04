<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  X,
  Camera,
  Package,
  Download,
  Sparkles,
  CheckCircle2,
  Image as ImageIcon,
  Cpu,
  Zap
} from 'lucide-vue-next'
import type { SignageConfig } from '../types/signage'
import type { SignageEngine } from '../three/SignageEngine'
import {
  downloadSingleShot,
  downloadShotsAsZip,
  renderMultiAnglePackage,
  renderSingleCurrentShot,
  type RenderQualityMode,
  type RenderResolutionKey,
  type RenderShotItem
} from '../three/RenderStudio'

const props = defineProps<{
  visible: boolean
  engine: SignageEngine | null
  config: SignageConfig
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'notify', msg: string): void
}>()

const qualityMode = ref<RenderQualityMode>('pathtracing')
const samplesPerShot = ref<number>(48)
const resolution = ref<RenderResolutionKey>('1080p')
const includeFooter = ref(true)

const rendering = ref(false)
const progressText = ref('')
const progressPercent = ref(0)
const shots = ref<RenderShotItem[]>([])
const activeShotId = ref<string | null>(null)
const zipping = ref(false)

const activeShot = computed(
  () => shots.value.find((s) => s.id === activeShotId.value) ?? shots.value[0] ?? null
)

watch(
  () => props.visible,
  (open) => {
    if (open && shots.value.length === 0) {
      // 打开时默认快速展示一次当前画面，用户可以立即点物理光追单图或 5 张光追套图
      handleRenderSingle(true)
    }
  }
)

async function handleRenderSingle(quickPreview = false) {
  if (!props.engine || rendering.value) return
  rendering.value = true
  progressPercent.value = 5
  const modeToUse: RenderQualityMode = quickPreview ? 'realtime' : qualityMode.value
  progressText.value =
    modeToUse === 'pathtracing' ? '正在启动 GPU 物理路径追踪...' : '正在快速预览当前视角...'

  try {
    const item = await renderSingleCurrentShot(props.engine, { ...props.config }, {
      resolution: quickPreview ? '1080p' : resolution.value,
      qualityMode: modeToUse,
      samplesPerShot: samplesPerShot.value,
      includeFooter: includeFooter.value,
      onProgress: (pct, msg) => {
        progressPercent.value = pct
        progressText.value = msg
      }
    })
    shots.value = [item]
    activeShotId.value = item.id
    if (!quickPreview && modeToUse === 'pathtracing') {
      emit('notify', `物理光追渲染完成（${samplesPerShot.value} SPP）`)
    }
  } finally {
    rendering.value = false
    progressText.value = ''
  }
}

async function handleRenderMultiAngle() {
  if (!props.engine || rendering.value) return
  rendering.value = true
  progressPercent.value = 4
  progressText.value =
    qualityMode.value === 'pathtracing'
      ? '正在初始化 GPU 物理光线追踪多机位管线...'
      : '准备多角度摄影棚机位...'

  try {
    const result = await renderMultiAnglePackage(props.engine, { ...props.config }, {
      resolution: resolution.value,
      qualityMode: qualityMode.value,
      samplesPerShot: samplesPerShot.value,
      includeFooter: includeFooter.value,
      onProgress: (pct, msg) => {
        progressPercent.value = pct
        progressText.value = msg
      }
    })
    shots.value = result
    activeShotId.value = result[0]?.id ?? null
    emit(
      'notify',
      `已完成 ${result.length} 张${
        qualityMode.value === 'pathtracing' ? '物理光追' : '实时'
      }商业套图渲染`
    )
  } finally {
    rendering.value = false
    progressText.value = ''
  }
}

async function handleDownloadZip() {
  if (!shots.value.length || zipping.value) return
  zipping.value = true
  try {
    const name = props.config.mainText || props.config.svgFileName || 'signage-3d'
    await downloadShotsAsZip(shots.value, name)
    emit('notify', `已打包下载 ${shots.value.length} 张高清实景效果图 (.zip)`)
  } finally {
    zipping.value = false
  }
}

function handleDownloadCurrent() {
  if (!activeShot.value) return
  downloadSingleShot(activeShot.value)
  emit('notify', `已保存：${activeShot.value.fileName}`)
}
</script>

<template>
  <Transition name="fade">
    <div v-if="visible" class="backdrop" @click.self="!rendering && $emit('close')">
      <div class="studio-modal glass">
        <header class="modal-head">
          <div class="head-left">
            <div class="head-icon"><Sparkles :size="17" /></div>
            <div>
              <h3>实景效果图渲染中心 · GPU Path Tracer</h3>
              <p>支持物理路径追踪全局光照（GI）与玻璃/金属真实反弹，一键导出多角度套图 ZIP</p>
            </div>
          </div>
          <button class="close-btn" :disabled="rendering" @click="$emit('close')">
            <X :size="18" />
          </button>
        </header>

        <!-- 引擎与画质参数条 -->
        <div class="toolbar">
          <div class="toolbar-row">
            <div class="option-group">
              <span class="opt-label">渲染引擎</span>
              <div class="res-tabs">
                <button
                  :class="{ active: qualityMode === 'pathtracing' }"
                  @click="qualityMode = 'pathtracing'"
                  :disabled="rendering"
                >
                  <Cpu :size="13" /> 物理光线追踪（真实 GI）
                </button>
                <button
                  :class="{ active: qualityMode === 'realtime' }"
                  @click="qualityMode = 'realtime'"
                  :disabled="rendering"
                >
                  <Zap :size="13" /> 实时快速出图
                </button>
              </div>
            </div>

            <div v-if="qualityMode === 'pathtracing'" class="option-group">
              <span class="opt-label">光追采样</span>
              <div class="res-tabs">
                <button
                  :class="{ active: samplesPerShot === 24 }"
                  @click="samplesPerShot = 24"
                  :disabled="rendering"
                >
                  24 SPP 极速
                </button>
                <button
                  :class="{ active: samplesPerShot === 48 }"
                  @click="samplesPerShot = 48"
                  :disabled="rendering"
                >
                  48 SPP 标准
                </button>
                <button
                  :class="{ active: samplesPerShot === 96 }"
                  @click="samplesPerShot = 96"
                  :disabled="rendering"
                >
                  96 SPP 精渲
                </button>
              </div>
            </div>
          </div>

          <div class="toolbar-row">
            <div class="option-group">
              <span class="opt-label">输出分辨率</span>
              <div class="res-tabs">
                <button
                  :class="{ active: resolution === '1080p' }"
                  @click="resolution = '1080p'"
                  :disabled="rendering"
                >
                  1080P 高清
                </button>
                <button
                  :class="{ active: resolution === '2k' }"
                  @click="resolution = '2k'"
                  :disabled="rendering"
                >
                  2K 提案
                </button>
                <button
                  :class="{ active: resolution === '4k' }"
                  @click="resolution = '4k'"
                  :disabled="rendering"
                >
                  4K 超清
                </button>
              </div>
            </div>

            <label class="footer-check">
              <input type="checkbox" v-model="includeFooter" :disabled="rendering" />
              <span>附带广告方案参数底栏</span>
            </label>

            <div class="render-actions">
              <button class="pill-btn" @click="handleRenderSingle(false)" :disabled="rendering">
                <Camera :size="14" />
                <span>{{ qualityMode === 'pathtracing' ? '光追渲染当前图' : '渲染当前单图' }}</span>
              </button>
              <button class="pill-btn primary" @click="handleRenderMultiAngle" :disabled="rendering">
                <Package :size="14" />
                <span>{{
                  rendering
                    ? '正在光追渲染...'
                    : qualityMode === 'pathtracing'
                      ? '光追渲染 5 张多角度套图'
                      : '快速渲染 5 张套图'
                }}</span>
              </button>
            </div>
          </div>
        </div>

        <!-- 实时渲染进度条 -->
        <div v-if="rendering" class="progress-bar-wrap">
          <div class="progress-meta">
            <span>{{ progressText }}</span>
            <strong>{{ progressPercent }}%</strong>
          </div>
          <div class="progress-track">
            <div class="progress-fill" :style="{ width: `${progressPercent}%` }"></div>
          </div>
        </div>

        <!-- 大图预览舞台 -->
        <div class="preview-stage">
          <template v-if="activeShot">
            <img :src="activeShot.dataUrl" :alt="activeShot.label" class="preview-img" />
            <div class="preview-caption">
              <div>
                <strong>{{ activeShot.label }}</strong>
                <span> · {{ activeShot.subtitle }}</span>
              </div>
              <span class="dim-badge">{{ activeShot.width }} × {{ activeShot.height }} PNG</span>
            </div>
          </template>
          <div v-else class="empty-stage">
            <ImageIcon :size="36" />
            <p>点击上方按钮生成商业级实景效果图</p>
          </div>
        </div>

        <!-- 多角度套图缩略图切换条 -->
        <div v-if="shots.length > 1" class="thumb-strip">
          <button
            v-for="item in shots"
            :key="item.id"
            class="thumb-card"
            :class="{ active: activeShot?.id === item.id }"
            @click="activeShotId = item.id"
          >
            <img :src="item.dataUrl" :alt="item.label" />
            <div class="thumb-info">
              <CheckCircle2 v-if="activeShot?.id === item.id" :size="12" class="thumb-check" />
              <span>{{ item.label }}</span>
            </div>
          </button>
        </div>

        <footer class="modal-foot">
          <span class="foot-hint">
            提示：物理光线追踪模式会对每张机位真实计算全局光照与折射阴影，建议先用 1080P + 24/48 SPP 快速预览，定稿后出 2K/4K 精渲。
          </span>
          <div class="foot-btns">
            <button class="pill-btn" :disabled="!activeShot || rendering" @click="handleDownloadCurrent">
              <Download :size="14" />
              <span>下载当前图 (PNG)</span>
            </button>
            <button
              v-if="shots.length > 1"
              class="pill-btn primary"
              :disabled="zipping || rendering"
              @click="handleDownloadZip"
            >
              <Package :size="14" />
              <span>{{ zipping ? '正在压缩打包...' : `打包下载全套 ${shots.length} 张 (.zip)` }}</span>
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
  z-index: 50;
  background: rgba(6, 9, 15, 0.74);
  backdrop-filter: blur(10px);
  display: grid;
  place-items: center;
  padding: 18px;
}

.studio-modal {
  width: min(1080px, 96vw);
  max-height: 94vh;
  border-radius: 22px;
  padding: 18px 22px;
  background: var(--bg-panel-strong);
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow: hidden;
}

.modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.head-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.head-icon {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  background: var(--accent-soft);
  color: var(--accent);
  display: grid;
  place-items: center;
}

.modal-head h3 {
  font-size: 16px;
  font-weight: 650;
}

.modal-head p {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 2px;
}

.close-btn {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: var(--text-sub);
  display: grid;
  place-items: center;
  cursor: pointer;
}

.close-btn:hover {
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-main);
}

.toolbar {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 11px 14px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.035);
  border: 1px solid var(--border);
}

.toolbar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.option-group {
  display: flex;
  align-items: center;
  gap: 8px;
}

.opt-label {
  font-size: 11.5px;
  color: var(--text-muted);
}

.res-tabs {
  display: flex;
  gap: 5px;
}

.res-tabs button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 29px;
  padding: 0 11px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text-sub);
  font-size: 11.5px;
  cursor: pointer;
}

.res-tabs button.active {
  background: var(--accent-soft);
  border-color: var(--accent);
  color: var(--accent);
  font-weight: 600;
}

.footer-check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-sub);
  cursor: pointer;
}

.footer-check input {
  accent-color: var(--accent);
}

.render-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.progress-bar-wrap {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.progress-meta {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--accent);
}

.progress-track {
  height: 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #e2a94d, #ffe09a);
  transition: width 0.18s ease;
}

.preview-stage {
  flex: 1;
  min-height: 250px;
  max-height: 46vh;
  border-radius: 16px;
  background: #07090e;
  border: 1px solid var(--border);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.preview-img {
  width: 100%;
  flex: 1;
  min-height: 0;
  object-fit: contain;
  background: #07090e;
}

.preview-caption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 14px;
  background: rgba(14, 18, 28, 0.92);
  border-top: 1px solid var(--border);
  font-size: 12px;
}

.preview-caption span {
  color: var(--text-muted);
}

.dim-badge {
  font-family: ui-monospace, monospace;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.06);
  color: var(--text-sub) !important;
}

.empty-stage {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: var(--text-muted);
  font-size: 13px;
}

.thumb-strip {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 10px;
}

.thumb-card {
  border-radius: 11px;
  overflow: hidden;
  border: 1.5px solid var(--border);
  background: rgba(255, 255, 255, 0.03);
  cursor: pointer;
  padding: 0;
  text-align: left;
}

.thumb-card.active {
  border-color: var(--accent);
  box-shadow: 0 0 0 2px var(--accent-soft);
}

.thumb-card img {
  width: 100%;
  height: 70px;
  object-fit: cover;
  display: block;
}

.thumb-info {
  padding: 5px 8px;
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--text-sub);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.thumb-card.active .thumb-info {
  color: var(--accent);
  font-weight: 600;
}

.thumb-check {
  flex-shrink: 0;
}

.modal-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.foot-hint {
  font-size: 11px;
  color: var(--text-muted);
  max-width: 60%;
}

.foot-btns {
  display: flex;
  align-items: center;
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
