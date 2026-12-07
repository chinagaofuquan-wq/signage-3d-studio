<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import {
  X,
  Video,
  Download,
  Play,
  Square,
  Film,
  Sparkles,
  CheckCircle2,
  Clapperboard
} from 'lucide-vue-next'
import type { SignageConfig } from '../types/signage'
import type { SignageEngine } from '../three/SignageEngine'
import {
  detectBestVideoCodec,
  downloadRecordedVideo,
  recordShowcaseVideo,
  VIDEO_CAMERA_PRESETS,
  type RecordedVideoResult,
  type VideoFpsKey,
  type VideoOverlayMode,
  type VideoPresetId,
  type VideoResolutionKey
} from '../three/VideoStudio'

const props = defineProps<{
  visible: boolean
  engine: SignageEngine | null
  config: SignageConfig
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'notify', msg: string): void
}>()

const selectedPresetId = ref<VideoPresetId>('showreel-3cut')
const durationSec = ref<number>(12)
const resolution = ref<VideoResolutionKey>('1080p')
const fps = ref<VideoFpsKey>(60)
const overlayMode = ref<VideoOverlayMode>('clean')
const autoDownload = ref<boolean>(true)

const recording = ref(false)
const progressPercent = ref(0)
const elapsedSec = ref(0)
const stageLabel = ref('')
const previewPosterUrl = ref<string | null>(null)

const monitorCanvasRef = ref<HTMLCanvasElement | null>(null)
const clips = ref<RecordedVideoResult[]>([])
const activeClipUrl = ref<string | null>(null)

let abortController: AbortController | null = null

const activePreset = computed(
  () =>
    VIDEO_CAMERA_PRESETS.find((p) => p.id === selectedPresetId.value) ?? VIDEO_CAMERA_PRESETS[0]
)

const activeClip = computed(
  () => clips.value.find((c) => c.blobUrl === activeClipUrl.value) ?? clips.value[0] ?? null
)

const codecBadge = computed(() => detectBestVideoCodec('auto').label)

function selectPreset(id: VideoPresetId) {
  if (recording.value) return
  selectedPresetId.value = id
  const hit = VIDEO_CAMERA_PRESETS.find((p) => p.id === id)
  if (hit) {
    durationSec.value = hit.recommendedDuration
  }
}

function refreshPosterPreview() {
  if (!props.engine || recording.value) return
  try {
    const c = props.engine.renderHighResCanvas(960, 540)
    previewPosterUrl.value = c.toDataURL('image/jpeg', 0.86)
  } catch {
    previewPosterUrl.value = null
  }
}

watch(
  () => props.visible,
  (open) => {
    if (open) {
      refreshPosterPreview()
    }
  }
)

async function handleStartRecording() {
  if (!props.engine || recording.value) return
  recording.value = true
  progressPercent.value = 1
  elapsedSec.value = 0
  stageLabel.value = '正在锁定高清帧缓冲与电影运镜轨道...'
  abortController = new AbortController()

  await nextTick()

  try {
    const result = await recordShowcaseVideo(
      props.engine,
      {
        ...props.config,
        mainTextTransform: { ...props.config.mainTextTransform },
        subTextTransform: { ...props.config.subTextTransform },
        image3d: { ...props.config.image3d },
        photoScene: { ...props.config.photoScene }
      },
      {
        presetId: selectedPresetId.value,
        durationSec: durationSec.value,
        resolution: resolution.value,
        fps: fps.value,
        overlayMode: overlayMode.value,
        formatPreference: 'auto',
        monitorCanvas: monitorCanvasRef.value,
        abortSignal: abortController.signal,
        onProgress: (info) => {
          progressPercent.value = info.percent
          elapsedSec.value = info.elapsedSec
          stageLabel.value = info.stageLabel
        }
      }
    )

    clips.value = [result, ...clips.value]
    activeClipUrl.value = result.blobUrl

    if (autoDownload.value) {
      downloadRecordedVideo(result)
      emit('notify', `已自动运镜录制并下载：${result.fileName}（${result.sizeMb} MB）`)
    } else {
      emit('notify', `自动运镜录制完成：${result.presetName}（${result.sizeMb} MB）`)
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      emit('notify', '已取消本次运镜录制，舞台已恢复原视角')
    } else {
      emit('notify', err instanceof Error ? err.message : '自动运镜录制失败，请重试')
    }
  } finally {
    recording.value = false
    abortController = null
  }
}

function handleCancelRecording() {
  if (!recording.value || !abortController) return
  abortController.abort()
}

function handleCloseModal() {
  if (recording.value) {
    handleCancelRecording()
  }
  emit('close')
}

function formatTimecode(sec: number): string {
  const s = Math.max(0, sec)
  const mins = Math.floor(s / 60)
  const rem = (s % 60).toFixed(1).padStart(4, '0')
  return `${String(mins).padStart(2, '0')}:${rem}`
}

onBeforeUnmount(() => {
  if (abortController) {
    abortController.abort()
  }
  for (const item of clips.value) {
    URL.revokeObjectURL(item.blobUrl)
  }
})
</script>

<template>
  <Transition name="modal-fade">
    <div v-if="visible" class="modal-backdrop" @click.self="handleCloseModal">
      <div class="video-modal glass">
        <!-- 顶部标题栏 -->
        <header class="modal-header">
          <div class="header-title">
            <div class="title-icon">
              <Clapperboard :size="18" />
            </div>
            <div>
              <h2>自动运镜录制工坊 · 60fps 电影级直出</h2>
              <p>无需手动晃鼠标或第三方录屏，一键自动平滑运镜、日夜交替亮灯并导出剪映高清视频素材</p>
            </div>
          </div>

          <div class="header-right">
            <span class="codec-pill">{{ codecBadge }}</span>
            <button class="close-btn" @click="handleCloseModal" title="关闭窗口">
              <X :size="18" />
            </button>
          </div>
        </header>

        <!-- 主体双栏 -->
        <div class="modal-body">
          <!-- 左侧：运镜脚本与画质设置 -->
          <aside class="settings-col">
            <div class="section-label">1. 选择电影级运镜脚本</div>
            <div class="preset-stack">
              <button
                v-for="item in VIDEO_CAMERA_PRESETS"
                :key="item.id"
                class="preset-item"
                :class="{ active: selectedPresetId === item.id }"
                :disabled="recording"
                @click="selectPreset(item.id)"
              >
                <div class="preset-item-top">
                  <strong>{{ item.name }}</strong>
                  <span class="preset-badge" :class="{ highlight: item.id === 'showreel-3cut' }">
                    {{ item.tag }}
                  </span>
                </div>
                <p>{{ item.description }}</p>
              </button>
            </div>

            <div class="section-label">2. 时长、分辨率与帧率</div>
            <div class="option-grid">
              <div class="opt-row">
                <span>镜头时长</span>
                <div class="seg-btns">
                  <button
                    v-for="sec in [6, 8, 10, 12, 15]"
                    :key="sec"
                    :class="{ active: durationSec === sec }"
                    :disabled="recording"
                    @click="durationSec = sec"
                  >
                    {{ sec }}s
                  </button>
                </div>
              </div>

              <div class="opt-row">
                <span>输出画质</span>
                <div class="seg-btns">
                  <button
                    :class="{ active: resolution === '1080p' }"
                    :disabled="recording"
                    @click="resolution = '1080p'"
                  >
                    1080P 高清
                  </button>
                  <button
                    :class="{ active: resolution === '2k' }"
                    :disabled="recording"
                    @click="resolution = '2k'"
                  >
                    2K 超清
                  </button>
                </div>
              </div>

              <div class="opt-row">
                <span>流畅帧率</span>
                <div class="seg-btns">
                  <button :class="{ active: fps === 60 }" :disabled="recording" @click="fps = 60">
                    60fps 丝滑
                  </button>
                  <button :class="{ active: fps === 30 }" :disabled="recording" @click="fps = 30">
                    30fps 标准
                  </button>
                </div>
              </div>

              <div class="opt-row">
                <span>画面水印</span>
                <div class="seg-btns">
                  <button
                    :class="{ active: overlayMode === 'clean' }"
                    :disabled="recording"
                    @click="overlayMode = 'clean'"
                  >
                    纯净无字(剪映推荐)
                  </button>
                  <button
                    :class="{ active: overlayMode === 'badge' }"
                    :disabled="recording"
                    @click="overlayMode = 'badge'"
                  >
                    带工艺铭牌
                  </button>
                </div>
              </div>
            </div>

            <label class="auto-dl-check">
              <input v-model="autoDownload" type="checkbox" :disabled="recording" />
              <span>录制完成后自动下载视频文件到本地电脑</span>
            </label>

            <div class="action-box">
              <button
                v-if="!recording"
                class="record-start-btn"
                @click="handleStartRecording"
              >
                <Video :size="16" />
                <span>开始自动运镜录制 ({{ durationSec }}秒)</span>
              </button>

              <button
                v-else
                class="record-stop-btn"
                @click="handleCancelRecording"
              >
                <Square :size="15" />
                <span>取消录制并还原视角</span>
              </button>
            </div>
          </aside>

          <!-- 右侧：16:9 导演实时监视器与成片回放 -->
          <main class="monitor-col">
            <div class="monitor-frame">
              <!-- 状态 A：正在实时自动运镜录制 -->
              <div v-show="recording" class="live-canvas-wrap">
                <canvas ref="monitorCanvasRef" class="monitor-canvas"></canvas>
                <div class="rec-hud-top">
                  <span class="rec-pill">
                    <i class="rec-dot"></i>
                    REC {{ resolution.toUpperCase() }} · {{ fps }}FPS
                  </span>
                  <span class="timecode-pill">
                    {{ formatTimecode(elapsedSec) }} / {{ formatTimecode(durationSec) }}
                  </span>
                </div>
                <div class="rec-hud-bottom">
                  <div class="rec-stage-row">
                    <span>{{ stageLabel }}</span>
                    <strong>{{ progressPercent }}%</strong>
                  </div>
                  <div class="rec-track">
                    <div class="rec-fill" :style="{ width: `${progressPercent}%` }"></div>
                  </div>
                </div>
              </div>

              <!-- 状态 B：已完成录制，直接播放高清视频成片 -->
              <div v-if="!recording && activeClip" class="playback-wrap">
                <video
                  :key="activeClip.blobUrl"
                  :src="activeClip.blobUrl"
                  class="playback-video"
                  controls
                  autoplay
                  loop
                  playsinline
                ></video>
              </div>

              <!-- 状态 C：待录制初始封面预览 -->
              <div v-else-if="!recording" class="poster-wrap">
                <img v-if="previewPosterUrl" :src="previewPosterUrl" alt="当前舞台预览" />
                <div class="poster-overlay">
                  <div class="poster-card glass">
                    <Sparkles :size="20" class="poster-icon" />
                    <h3>已就绪：{{ activePreset.name }}</h3>
                    <p>{{ activePreset.description }}</p>
                    <button class="poster-play-btn" @click="handleStartRecording">
                      <Play :size="15" />
                      <span>立即录制 {{ resolution.toUpperCase() }} {{ fps }}fps 素材</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <!-- 底部信息栏：成片下载或剪映成片指南 -->
            <div v-if="activeClip && !recording" class="clip-toolbar">
              <div class="clip-meta">
                <CheckCircle2 :size="16" class="ok-icon" />
                <div>
                  <strong>{{ activeClip.fileName }}</strong>
                  <span>
                    {{ activeClip.width }}×{{ activeClip.height }} · {{ activeClip.fps }}fps ·
                    {{ activeClip.durationSec }}s · {{ activeClip.sizeMb }} MB ·
                    {{ activeClip.codecLabel }}
                  </span>
                </div>
              </div>

              <button class="download-clip-btn" @click="downloadRecordedVideo(activeClip)">
                <Download :size="15" />
                <span>下载高清视频 (.{{ activeClip.extension }})</span>
              </button>
            </div>

            <div v-else class="jianying-tip">
              <Film :size="15" />
              <span>
                <strong>剪映 3 分钟成片技巧：</strong>建议录制 1~3 段不同场景/发光工艺的纯净素材拖入剪映电脑版，粘贴介绍文案点击「文本 → 朗读」即可一键生成专业配音与对齐字幕！
              </span>
            </div>

            <!-- 本次会话已录制的多段素材列表（方便连续换门头连录多条） -->
            <div v-if="clips.length > 1 && !recording" class="history-strip">
              <span class="history-title">本次已录素材 ({{ clips.length }})：</span>
              <button
                v-for="(clip, idx) in clips"
                :key="clip.blobUrl"
                class="history-chip"
                :class="{ active: activeClip?.blobUrl === clip.blobUrl }"
                @click="activeClipUrl = clip.blobUrl"
              >
                #{{ clips.length - idx }} {{ clip.presetName.split('·')[0].trim() }} ({{ clip.durationSec }}s)
              </button>
            </div>
          </main>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(5, 7, 12, 0.76);
  backdrop-filter: blur(10px);
  display: grid;
  place-items: center;
  padding: 20px;
}

.video-modal {
  width: min(1160px, 96vw);
  max-height: 92vh;
  display: flex;
  flex-direction: column;
  border-radius: 20px;
  overflow: hidden;
  border: 1px solid rgba(240, 185, 91, 0.28);
  box-shadow: 0 28px 80px rgba(0, 0, 0, 0.65);
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 22px;
  border-bottom: 1px solid var(--border);
  background: rgba(13, 16, 24, 0.72);
}

.header-title {
  display: flex;
  align-items: center;
  gap: 12px;
}

.title-icon {
  width: 38px;
  height: 38px;
  border-radius: 11px;
  background: linear-gradient(135deg, rgba(244, 63, 94, 0.24), rgba(240, 185, 91, 0.24));
  border: 1px solid rgba(251, 113, 133, 0.45);
  color: #fda4af;
  display: grid;
  place-items: center;
}

.header-title h2 {
  font-size: 15.5px;
  font-weight: 700;
  color: var(--text-main);
  margin: 0;
}

.header-title p {
  font-size: 12px;
  color: var(--text-muted);
  margin: 2px 0 0;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.codec-pill {
  font-size: 11px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(74, 222, 128, 0.14);
  border: 1px solid rgba(74, 222, 128, 0.4);
  color: #86efac;
}

.close-btn {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-sub);
  display: grid;
  place-items: center;
  cursor: pointer;
}

.close-btn:hover {
  color: var(--text-main);
  border-color: var(--border-hover);
}

.modal-body {
  display: grid;
  grid-template-columns: 375px 1fr;
  gap: 0;
  overflow: hidden;
  min-height: 540px;
}

.settings-col {
  padding: 16px 18px;
  border-right: 1px solid var(--border);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 11px;
  background: rgba(12, 15, 22, 0.55);
}

.section-label {
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.05em;
  color: var(--accent);
}

.preset-stack {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.preset-item {
  text-align: left;
  padding: 9px 11px;
  border-radius: 11px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.025);
  color: var(--text-main);
  cursor: pointer;
  transition: all 0.18s ease;
}

.preset-item:hover:not(:disabled) {
  border-color: var(--border-hover);
  background: rgba(255, 255, 255, 0.05);
}

.preset-item.active {
  border-color: var(--accent);
  background: rgba(240, 185, 91, 0.12);
}

.preset-item:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.preset-item-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.preset-item-top strong {
  font-size: 12.5px;
  font-weight: 650;
}

.preset-badge {
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-sub);
  white-space: nowrap;
}

.preset-badge.highlight {
  background: rgba(244, 63, 94, 0.2);
  color: #fda4af;
  border: 1px solid rgba(244, 63, 94, 0.35);
}

.preset-item p {
  margin: 4px 0 0;
  font-size: 11px;
  line-height: 1.42;
  color: var(--text-muted);
}

.option-grid {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 11px;
  border-radius: 11px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.02);
}

.opt-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.opt-row > span {
  font-size: 11.5px;
  color: var(--text-sub);
  white-space: nowrap;
}

.seg-btns {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.seg-btns button {
  height: 25px;
  padding: 0 8px;
  border-radius: 7px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.03);
  color: var(--text-sub);
  font-size: 11px;
  cursor: pointer;
}

.seg-btns button.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}

.seg-btns button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.auto-dl-check {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 11.5px;
  color: var(--text-sub);
  cursor: pointer;
  user-select: none;
}

.auto-dl-check input {
  accent-color: #f0b95b;
}

.action-box {
  margin-top: auto;
  padding-top: 4px;
}

.record-start-btn {
  width: 100%;
  height: 40px;
  border-radius: 11px;
  border: 1px solid rgba(251, 113, 133, 0.6);
  background: linear-gradient(135deg, #e11d48, #d97706);
  color: #fff;
  font-size: 13px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
  box-shadow: 0 8px 22px rgba(225, 29, 72, 0.32);
  transition: all 0.18s ease;
}

.record-start-btn:hover {
  filter: brightness(1.08);
  transform: translateY(-1px);
}

.record-stop-btn {
  width: 100%;
  height: 40px;
  border-radius: 11px;
  border: 1px solid rgba(248, 113, 113, 0.6);
  background: rgba(239, 68, 68, 0.18);
  color: #fecaca;
  font-size: 13px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
}

.monitor-col {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
}

.monitor-frame {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 14px;
  overflow: hidden;
  background: #07090e;
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: inset 0 0 30px rgba(0, 0, 0, 0.8);
}

.live-canvas-wrap,
.playback-wrap,
.poster-wrap {
  position: relative;
  width: 100%;
  height: 100%;
}

.monitor-canvas,
.playback-video,
.poster-wrap img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

.rec-hud-top {
  position: absolute;
  top: 12px;
  left: 14px;
  right: 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  pointer-events: none;
}

.rec-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 11px;
  border-radius: 999px;
  background: rgba(15, 18, 26, 0.82);
  border: 1px solid rgba(244, 63, 94, 0.6);
  color: #fecdd3;
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.06em;
}

.rec-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #f43f5e;
  box-shadow: 0 0 10px #f43f5e;
  animation: recBlink 1s ease-in-out infinite;
}

@keyframes recBlink {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.25;
  }
}

.timecode-pill {
  padding: 5px 11px;
  border-radius: 999px;
  background: rgba(15, 18, 26, 0.82);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: #f8fafc;
  font-family: ui-monospace, 'Consolas', monospace;
  font-size: 12px;
  font-weight: 600;
}

.rec-hud-bottom {
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 12px;
  padding: 10px 14px;
  border-radius: 12px;
  background: rgba(10, 13, 20, 0.82);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.rec-stage-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: #e2e8f0;
  margin-bottom: 6px;
}

.rec-stage-row strong {
  color: #fda4af;
  font-family: ui-monospace, monospace;
}

.rec-track {
  width: 100%;
  height: 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  overflow: hidden;
}

.rec-fill {
  height: 100%;
  background: linear-gradient(90deg, #f43f5e, #f59e0b);
  transition: width 0.12s linear;
}

.poster-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(8, 10, 16, 0.28), rgba(8, 10, 16, 0.72));
  display: grid;
  place-items: center;
  padding: 24px;
}

.poster-card {
  max-width: 460px;
  padding: 20px 24px;
  border-radius: 16px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.poster-icon {
  color: var(--accent);
}

.poster-card h3 {
  margin: 0;
  font-size: 15px;
  color: var(--text-main);
}

.poster-card p {
  margin: 0;
  font-size: 12px;
  line-height: 1.55;
  color: var(--text-sub);
}

.poster-play-btn {
  margin-top: 6px;
  height: 36px;
  padding: 0 18px;
  border-radius: 999px;
  border: 1px solid rgba(251, 113, 133, 0.55);
  background: linear-gradient(135deg, #e11d48, #d97706);
  color: #fff;
  font-size: 12.5px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}

.clip-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 14px;
  border-radius: 12px;
  background: rgba(74, 222, 128, 0.08);
  border: 1px solid rgba(74, 222, 128, 0.3);
}

.clip-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.ok-icon {
  color: #4ade80;
  flex-shrink: 0;
}

.clip-meta div {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.clip-meta strong {
  font-size: 12.5px;
  color: var(--text-main);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.clip-meta span {
  font-size: 11px;
  color: var(--text-muted);
}

.download-clip-btn {
  height: 34px;
  padding: 0 14px;
  border-radius: 9px;
  border: 1px solid rgba(74, 222, 128, 0.5);
  background: rgba(34, 197, 94, 0.22);
  color: #dcfce7;
  font-size: 12px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
  cursor: pointer;
}

.download-clip-btn:hover {
  background: rgba(34, 197, 94, 0.34);
}

.jianying-tip {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 13px;
  border-radius: 11px;
  background: rgba(240, 185, 91, 0.08);
  border: 1px solid rgba(240, 185, 91, 0.24);
  color: var(--text-sub);
  font-size: 11.5px;
  line-height: 1.5;
}

.jianying-tip svg {
  color: var(--accent);
  flex-shrink: 0;
  margin-top: 2px;
}

.history-strip {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.history-title {
  font-size: 11px;
  color: var(--text-muted);
}

.history-chip {
  height: 26px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-sub);
  font-size: 11px;
  cursor: pointer;
}

.history-chip.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.2s ease;
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}

@media (max-width: 920px) {
  .modal-body {
    grid-template-columns: 1fr;
    overflow-y: auto;
  }
  .settings-col {
    border-right: none;
    border-bottom: 1px solid var(--border);
  }
}
</style>
