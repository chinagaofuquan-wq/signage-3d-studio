<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import JSZip from 'jszip'
import {
  X,
  Wand2,
  Copy,
  Check,
  RefreshCw,
  Download,
  Settings2,
  AlertCircle,
  Eye,
  EyeOff,
  Sparkles,
  Send,
  Upload,
  Plus,
  Trash2,
  Package,
  SlidersHorizontal,
  Sun,
  Sunset,
  Moon,
  Power,
  CheckCircle2
} from 'lucide-vue-next'
import type { SignageConfig, TimeOfDay } from '../types/signage'
import type { CustomCameraPose, SignageEngine } from '../three/SignageEngine'
import {
  AI_PHOTO_STYLES,
  generateAiRenderPrompts,
  type AiPhotoStyle
} from '../services/aiPrompt'
import {
  DEFAULT_PROVIDER_SETTINGS,
  NANO_BANANA_MODELS,
  executeAiPhotorealisticRender,
  loadAiProviderSettings,
  saveAiProviderSettings,
  type AiProviderSettings,
  type AiProviderType,
  type BananaImageSize
} from '../services/aiRender'
import { decorateDataUrlWithProposalFooter } from '../three/RenderStudio'

type EngineChannel = 'antigravity' | AiProviderType

interface MultiAngleShot {
  id: string
  label: string
  selected: boolean
  pose: CustomCameraPose
  defaultPose: CustomCameraPose
  timeOfDay: TimeOfDay
  powerOn: boolean
  photoStyle: AiPhotoStyle
  englishPrompt: string
  chinesePrompt: string
  negativePrompt: string
  summaryTags: string[]
  baseImageUrl: string | null
  aiResultUrl: string | null
  resultUpdatedAt: number
  providerLabel: string
  status: 'idle' | 'rendering' | 'done' | 'error'
}

const props = defineProps<{
  visible: boolean
  engine: SignageEngine | null
  config: SignageConfig
}>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'notify', msg: string): void
}>()

const channel = ref<EngineChannel>('antigravity')
const promptLang = ref<'en' | 'zh'>('en')
const settings = reactive<AiProviderSettings>(loadAiProviderSettings())
const bananaModel = ref<string>(
  NANO_BANANA_MODELS.some((m) => m.id === settings.model)
    ? settings.model
    : 'gemini-nano-banana-2.1'
)
const bananaSize = ref<BananaImageSize>(settings.imageSize || '2K')
const showApiKey = ref(false)
const includeFooterOnExport = ref(true)

const shots = ref<MultiAngleShot[]>([])
const activeShotId = ref<string>('persp-night')
const splitPercent = ref(50)

const batchRendering = ref(false)
const batchProgressText = ref('')
const batchProgressPct = ref(0)
const submittingJob = ref(false)
const waitingAntigravity = ref(false)
const waitingSince = ref(0)
const waitingElapsedSec = ref(0)
const bridgeProgressText = ref('')
const watcherOnline = ref(false)
const zipping = ref(false)
const errorMessage = ref<string | null>(null)
const copied = ref(false)
const localResultInputRef = ref<HTMLInputElement | null>(null)

let pollTimer: number | null = null
let elapsedTimer: number | null = null
let poseDebounceTimer: number | null = null

const activeShot = computed(
  () => shots.value.find((s) => s.id === activeShotId.value) ?? shots.value[0] ?? null
)

const selectedShots = computed(() => shots.value.filter((s) => s.selected))
const completedShots = computed(() => shots.value.filter((s) => !!s.aiResultUrl))

const activePromptText = computed({
  get: () => {
    const s = activeShot.value
    if (!s) return ''
    return promptLang.value === 'en' ? s.englishPrompt : s.chinesePrompt
  },
  set: (val: string) => {
    const s = activeShot.value
    if (!s) return
    if (promptLang.value === 'en') s.englishPrompt = val
    else s.chinesePrompt = val
  }
})

function buildShotConfig(shot: MultiAngleShot): SignageConfig {
  return {
    ...props.config,
    timeOfDay: shot.timeOfDay,
    powerOn: shot.powerOn
  }
}

function regenerateShotPrompt(shot: MultiAngleShot) {
  const bundle = generateAiRenderPrompts(buildShotConfig(shot), shot.photoStyle)
  shot.englishPrompt = bundle.englishPrompt
  shot.chinesePrompt = bundle.chinesePrompt
  shot.negativePrompt = bundle.negativePrompt
  shot.summaryTags = bundle.summaryTags
}

function recaptureShotImage(shot: MultiAngleShot) {
  if (!props.engine) return
  shot.baseImageUrl = props.engine.capturePoseSnapshot(
    shot.pose,
    buildShotConfig(shot),
    1280,
    720
  )
}

function createInitialShots(): MultiAngleShot[] {
  const isOutdoor = props.config.sourceMode === 'pylon' || props.config.sceneType === 'outdoor'
  const presets: Array<{
    id: string
    label: string
    pose: CustomCameraPose
    timeOfDay: TimeOfDay
    powerOn: boolean
    style: AiPhotoStyle
  }> = [
    {
      id: 'persp-night',
      label: '商业透视夜景',
      pose: isOutdoor
        ? { azimuthDeg: 32, elevationDeg: 3, distance: 10.6, heightOffset: 0.1 }
        : { azimuthDeg: 22, elevationDeg: -4, distance: 10.6, heightOffset: -0.35 },
      timeOfDay: 'night',
      powerOn: true,
      style: 'architectural-photo'
    },
    {
      id: 'front-night',
      label: '正视立面夜景',
      pose: isOutdoor
        ? { azimuthDeg: 0, elevationDeg: 1, distance: 10.2, heightOffset: 0.1 }
        : { azimuthDeg: 0, elevationDeg: -2, distance: 9.0, heightOffset: -0.3 },
      timeOfDay: 'night',
      powerOn: true,
      style: 'architectural-photo'
    },
    {
      id: 'closeup-craft',
      label: '工艺特写细节',
      pose: isOutdoor
        ? { azimuthDeg: 26, elevationDeg: 8, distance: 6.0, heightOffset: 0.45 }
        : { azimuthDeg: 34, elevationDeg: 5, distance: 5.0, heightOffset: 0.42 },
      timeOfDay: 'night',
      powerOn: true,
      style: 'luxury-minimal'
    },
    {
      id: 'persp-day',
      label: '日间自然实景',
      pose: isOutdoor
        ? { azimuthDeg: -26, elevationDeg: 4, distance: 10.4, heightOffset: 0.1 }
        : { azimuthDeg: -18, elevationDeg: -3, distance: 10.4, heightOffset: -0.35 },
      timeOfDay: 'day',
      powerOn: false,
      style: 'architectural-photo'
    }
  ]

  return presets.map((p) => {
    const shot: MultiAngleShot = {
      id: p.id,
      label: p.label,
      selected: true,
      pose: { ...p.pose },
      defaultPose: { ...p.pose },
      timeOfDay: p.timeOfDay,
      powerOn: p.powerOn,
      photoStyle: p.style,
      englishPrompt: '',
      chinesePrompt: '',
      negativePrompt: '',
      summaryTags: [],
      baseImageUrl: null,
      aiResultUrl: null,
      resultUpdatedAt: 0,
      providerLabel: '',
      status: 'idle'
    }
    regenerateShotPrompt(shot)
    return shot
  })
}

function initOrRefreshShots() {
  if (!shots.value.length) {
    shots.value = createInitialShots()
    activeShotId.value = shots.value[0].id
  } else {
    for (const s of shots.value) {
      regenerateShotPrompt(s)
    }
  }
  // 依次离屏抓取全部角度的 3D 结构参考底图
  for (const s of shots.value) {
    recaptureShotImage(s)
  }
}

function addCustomAngle() {
  const num = shots.value.length + 1
  const pose: CustomCameraPose = {
    azimuthDeg: -30,
    elevationDeg: 6,
    distance: 8.5,
    heightOffset: 0
  }
  const newShot: MultiAngleShot = {
    id: `custom-${Date.now().toString(36)}`,
    label: `自定义机位 ${num}`,
    selected: true,
    pose: { ...pose },
    defaultPose: { ...pose },
    timeOfDay: props.config.timeOfDay,
    powerOn: props.config.powerOn,
    photoStyle: 'rainy-cinematic',
    englishPrompt: '',
    chinesePrompt: '',
    negativePrompt: '',
    summaryTags: [],
    baseImageUrl: null,
    aiResultUrl: null,
    resultUpdatedAt: 0,
    providerLabel: '',
    status: 'idle'
  }
  regenerateShotPrompt(newShot)
  recaptureShotImage(newShot)
  shots.value.push(newShot)
  activeShotId.value = newShot.id
}

function removeShot(id: string) {
  if (shots.value.length <= 1) return
  shots.value = shots.value.filter((s) => s.id !== id)
  if (activeShotId.value === id) {
    activeShotId.value = shots.value[0].id
  }
}

function handlePoseSliderChange() {
  const s = activeShot.value
  if (!s) return
  if (poseDebounceTimer) window.clearTimeout(poseDebounceTimer)
  poseDebounceTimer = window.setTimeout(() => {
    recaptureShotImage(s)
  }, 55)
}

function resetActivePose() {
  const s = activeShot.value
  if (!s) return
  Object.assign(s.pose, s.defaultPose)
  recaptureShotImage(s)
}

function captureMainViewportToActive() {
  const s = activeShot.value
  if (!s || !props.engine) return
  const canvas = props.engine.renderHighResCanvas(1280, 720)
  s.baseImageUrl = canvas.toDataURL('image/jpeg', 0.9)
  emit('notify', `已将主画布当前视角抓取到「${s.label}」`)
}

function updateActiveShotMeta(patch: Partial<Pick<MultiAngleShot, 'timeOfDay' | 'powerOn' | 'photoStyle'>>) {
  const s = activeShot.value
  if (!s) return
  Object.assign(s, patch)
  regenerateShotPrompt(s)
  if ('timeOfDay' in patch || 'powerOn' in patch) {
    recaptureShotImage(s)
  }
}

async function checkAntigravityBridgeResults(forceApply = false) {
  try {
    const res = await fetch('/api/ai-bridge/status')
    if (!res.ok) return
    const data = (await res.json()) as {
      latestSubmittedAt?: number
      watcherOnline?: boolean
      progress?: { stage?: string; message?: string; completedShots?: number; totalShots?: number } | null
      hasResult: boolean
      resultUpdatedAt: number
      resultUrl: string | null
      shotResults?: Record<string, { url: string; updatedAt: number }>
    }

    watcherOnline.value = Boolean(data.watcherOnline)
    if (data.progress?.message) {
      bridgeProgressText.value = data.progress.message
    }

    let newlyLoaded = 0

    // 1. 优先按各角度 shotId 精确回填；若远端已清理或过期，则同步清空本地残留旧图
    const map = data.shotResults ?? {}
    for (const shot of shots.value) {
      const hit = map[shot.id]
      if (hit && (forceApply || hit.updatedAt > shot.resultUpdatedAt || !shot.aiResultUrl)) {
        shot.resultUpdatedAt = hit.updatedAt
        shot.aiResultUrl = hit.url
        shot.providerLabel = 'Antigravity 会员额度渲染'
        shot.status = 'done'
        newlyLoaded++
      } else if (!hit && shot.aiResultUrl?.startsWith('/ai-bridge/')) {
        // 清理已过期的桥接旧图，避免切场景/新提交后仍显示上次老图
        shot.aiResultUrl = null
        if (shot.status === 'done') shot.status = 'idle'
      }
    }

    // 2. 兼容单图 result.png 自动回填至第 1 个角度（若尚无专属结果）
    const firstShot = shots.value[0]
    if (
      firstShot &&
      !firstShot.aiResultUrl &&
      data.hasResult &&
      data.resultUrl &&
      (forceApply || data.resultUpdatedAt > firstShot.resultUpdatedAt)
    ) {
      firstShot.resultUpdatedAt = data.resultUpdatedAt
      firstShot.aiResultUrl = data.resultUrl
      firstShot.providerLabel = 'Antigravity 会员额度渲染'
      firstShot.status = 'done'
      newlyLoaded++
    }

    if (newlyLoaded > 0 && waitingAntigravity.value) {
      const allSelectedDone = selectedShots.value.every((s) => s.status === 'done')
      if (allSelectedDone) {
        waitingAntigravity.value = false
      }
      emit('notify', `已自动回传 ${newlyLoaded} 张 Antigravity 实景大片，可切换角度滑动对比！`)
    }
  } catch {
    // 静态预览环境静默跳过
  }
}

async function handleClearAllResults() {
  for (const s of shots.value) {
    s.aiResultUrl = null
    s.resultUpdatedAt = Date.now()
    s.providerLabel = ''
    s.status = 'idle'
  }
  waitingAntigravity.value = false
  try {
    await fetch('/api/ai-bridge/clear', { method: 'POST' })
  } catch {
    // ignore
  }
  emit('notify', '已清空所有历史渲染成图，现在显示最新 3D 结构参考底图')
}

function startPolling() {
  stopPolling()
  const intervalMs = waitingAntigravity.value ? 1000 : 2500
  pollTimer = window.setInterval(() => {
    void checkAntigravityBridgeResults(false)
  }, intervalMs)
}

function stopPolling() {
  if (pollTimer) {
    window.clearInterval(pollTimer)
    pollTimer = null
  }
}

function startWaitingClock() {
  waitingSince.value = Date.now()
  waitingElapsedSec.value = 0
  if (elapsedTimer) window.clearInterval(elapsedTimer)
  elapsedTimer = window.setInterval(() => {
    if (!waitingAntigravity.value) {
      if (elapsedTimer) {
        window.clearInterval(elapsedTimer)
        elapsedTimer = null
      }
      return
    }
    waitingElapsedSec.value = Math.max(0, Math.floor((Date.now() - waitingSince.value) / 1000))
  }, 500)
  // 等待出图期间切到 1 秒高频轮询，每出一张立刻回显
  startPolling()
}

watch(waitingAntigravity, (waiting) => {
  if (props.visible) {
    startPolling()
  }
  if (!waiting && elapsedTimer) {
    window.clearInterval(elapsedTimer)
    elapsedTimer = null
  }
})

watch(
  () => props.visible,
  (open) => {
    if (open) {
      errorMessage.value = null
      initOrRefreshShots()
      void checkAntigravityBridgeResults(false)
      startPolling()
    } else {
      stopPolling()
    }
  }
)

onBeforeUnmount(() => {
  stopPolling()
  if (elapsedTimer) window.clearInterval(elapsedTimer)
  if (poseDebounceTimer) window.clearTimeout(poseDebounceTimer)
})

function selectBananaModel(id: string) {
  bananaModel.value = id
  if (settings.provider === 'gemini') {
    settings.model = id
    saveAiProviderSettings({ ...settings })
  }
}

function selectBananaSize(size: BananaImageSize) {
  bananaSize.value = size
  settings.imageSize = size
  saveAiProviderSettings({ ...settings })
}

function selectChannel(next: EngineChannel) {
  channel.value = next
  errorMessage.value = null
  if (next !== 'antigravity') {
    const savedKey = settings.provider === next ? settings.apiKey : ''
    Object.assign(settings, {
      ...DEFAULT_PROVIDER_SETTINGS[next],
      apiKey: savedKey,
      model: next === 'gemini' ? bananaModel.value : DEFAULT_PROVIDER_SETTINGS[next].model,
      imageSize: bananaSize.value
    })
    saveAiProviderSettings({ ...settings })
  }
}

function persistSettings() {
  saveAiProviderSettings({ ...settings })
}

async function handleCopyPrompt() {
  const s = activeShot.value
  if (!s) return
  const textToCopy =
    promptLang.value === 'en'
      ? `${s.englishPrompt}\n\nNegative prompt: ${s.negativePrompt}`
      : s.chinesePrompt
  try {
    await navigator.clipboard.writeText(textToCopy)
    copied.value = true
    emit('notify', `已复制「${s.label}」提示词`)
    window.setTimeout(() => {
      copied.value = false
    }, 1800)
  } catch {
    emit('notify', '复制失败，请手动复制')
  }
}

function handleDownloadBaseImage() {
  const s = activeShot.value
  if (!s?.baseImageUrl) return
  const a = document.createElement('a')
  a.href = s.baseImageUrl
  a.download = `${props.config.mainText || 'signage'}-${s.label}-3D底图.png`
  a.click()
}

async function submitToAntigravity(targetShots: MultiAngleShot[]) {
  if (!targetShots.length || submittingJob.value) return
  submittingJob.value = true
  errorMessage.value = null
  // 让 UI 先立即渲染按钮的“正在提交”反馈状态，防止感知延迟
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

  try {
    for (const s of targetShots) {
      if (!s.baseImageUrl) recaptureShotImage(s)
    }

    if (targetShots.length === 1) {
      const s = targetShots[0]
      const res = await fetch('/api/ai-bridge/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shotId: s.id,
          label: s.label,
          preferredModel: bananaModel.value,
          imageSize: bananaSize.value,
          baseImageDataUrl: s.baseImageUrl,
          englishPrompt: s.englishPrompt.trim(),
          chinesePrompt: s.chinesePrompt.trim(),
          negativePrompt: s.negativePrompt.trim(),
          style: s.photoStyle,
          config: buildShotConfig(s)
        })
      })
      const data = (await res.json()) as { ok: boolean; submittedAt?: number; error?: string }
      if (!res.ok || !data.ok) throw new Error(data.error || '提交单角度任务失败')
      // 立即清空旧成图并记录提交时间戳，避免旧结果残留
      s.aiResultUrl = null
      s.resultUpdatedAt = data.submittedAt ?? Date.now()
      s.status = 'rendering'
      bridgeProgressText.value = `已提交「${s.label}」，正在即时唤醒 Antigravity...`
      waitingAntigravity.value = true
      startWaitingClock()
      emit(
        'notify',
        watcherOnline.value
          ? `已提交「${s.label}」，Antigravity 对话已自动收到任务并开始渲染，请稍候自动回传！`
          : `已提交「${s.label}」（已清空旧图），请在对话说「帮我渲染」等待自动回传`
      )
    } else {
      const res = await fetch('/api/ai-bridge/submit-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          preferredModel: bananaModel.value,
          imageSize: bananaSize.value,
          shots: targetShots.map((s) => ({
            id: s.id,
            label: s.label,
            baseImageDataUrl: s.baseImageUrl,
            englishPrompt: s.englishPrompt.trim(),
            chinesePrompt: s.chinesePrompt.trim(),
            negativePrompt: s.negativePrompt.trim(),
            style: s.photoStyle,
            pose: s.pose,
            config: buildShotConfig(s)
          }))
        })
      })
      const data = (await res.json()) as { ok: boolean; submittedAt?: number; error?: string }
      if (!res.ok || !data.ok) throw new Error(data.error || '提交多角度批量任务失败')
      const stamp = data.submittedAt ?? Date.now()
      for (const s of targetShots) {
        s.aiResultUrl = null
        s.resultUpdatedAt = stamp
        s.status = 'rendering'
      }
      bridgeProgressText.value = `已一键提交 ${targetShots.length} 个角度，正在即时唤醒 Antigravity...`
      waitingAntigravity.value = true
      startWaitingClock()
      emit(
        'notify',
        watcherOnline.value
          ? `已一键提交 ${targetShots.length} 个新角度，Antigravity 对话已自动收到并开始渲染！`
          : `已一键提交 ${targetShots.length} 个新角度（已自动清空旧图），请在对话回复「帮我渲染多角度」`
      )
    }
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : '提交任务失败'
  } finally {
    submittingJob.value = false
  }
}

async function runDirectApiRender(targetShots: MultiAngleShot[]) {
  if (!targetShots.length || batchRendering.value) return
  persistSettings()
  errorMessage.value = null
  batchRendering.value = true
  batchProgressPct.value = 4

  try {
    let finished = 0
    for (let i = 0; i < targetShots.length; i++) {
      const s = targetShots[i]
      if (!s.baseImageUrl) recaptureShotImage(s)
      activeShotId.value = s.id
      s.status = 'rendering'
      batchProgressText.value = `正在 AI 渲染 (${i + 1}/${targetShots.length})：${s.label}...`
      batchProgressPct.value = Math.round(((i + 0.25) / targetShots.length) * 100)

      const res = await executeAiPhotorealisticRender({
        settings: { ...settings },
        sourceImageDataUrl: s.baseImageUrl!,
        prompt: s.englishPrompt.trim() || s.chinesePrompt.trim(),
        negativePrompt: s.negativePrompt.trim()
      })
      s.aiResultUrl = res.imageDataUrl
      s.providerLabel = res.providerLabel
      s.status = 'done'
      finished++
      batchProgressPct.value = Math.round((finished / targetShots.length) * 100)
    }
    emit('notify', `已完成 ${finished} 个角度的 AI 实景渲染！`)
  } catch (err) {
    if (activeShot.value) activeShot.value.status = 'error'
    errorMessage.value = err instanceof Error ? err.message : 'AI 渲染失败，请检查接口配置'
  } finally {
    batchRendering.value = false
    batchProgressText.value = ''
  }
}

function handleRenderCurrent() {
  if (!activeShot.value) return
  if (channel.value === 'antigravity') {
    void submitToAntigravity([activeShot.value])
  } else {
    void runDirectApiRender([activeShot.value])
  }
}

function handleRenderBatch() {
  const targets = selectedShots.value
  if (!targets.length) {
    errorMessage.value = '请至少勾选 1 个需要渲染的角度'
    return
  }
  if (channel.value === 'antigravity') {
    void submitToAntigravity(targets)
  } else {
    void runDirectApiRender(targets)
  }
}

function handleLocalResultUpload(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  const s = activeShot.value
  if (!file || !s) return
  const reader = new FileReader()
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      s.aiResultUrl = reader.result
      s.providerLabel = `本地导入 (${file.name})`
      s.status = 'done'
      splitPercent.value = 50
      emit('notify', `已为「${s.label}」载入外部 AI 成图`)
    }
  }
  reader.readAsDataURL(file)
  input.value = ''
}

async function handleDownloadActiveAi() {
  const s = activeShot.value
  if (!s?.aiResultUrl) return
  let urlToSave = s.aiResultUrl
  if (includeFooterOnExport.value) {
    urlToSave = await decorateDataUrlWithProposalFooter(
      s.aiResultUrl,
      buildShotConfig(s),
      `AI REALISTIC · ${s.label}`,
      s.providerLabel || 'AI RENDER'
    )
  }
  const a = document.createElement('a')
  a.href = urlToSave
  a.download = `${props.config.mainText || 'signage'}-${s.label}-AI实景.png`
  a.click()
  emit('notify', `已导出「${s.label}」AI 实景效果图`)
}

async function handleDownloadAllZip() {
  const ready = completedShots.value
  if (!ready.length || zipping.value) return
  zipping.value = true
  try {
    const zip = new JSZip()
    const safeName = (props.config.mainText || 'signage-3d').replace(/[\\/:*?"<>|]/g, '_')
    const folder = zip.folder(`${safeName}-AI多角度实景套图`)!

    for (let i = 0; i < ready.length; i++) {
      const s = ready[i]
      let dataUrl = s.aiResultUrl!
      if (includeFooterOnExport.value) {
        dataUrl = await decorateDataUrlWithProposalFooter(
          dataUrl,
          buildShotConfig(s),
          `VIEW 0${i + 1} · ${s.label}`,
          s.providerLabel || 'AI RENDER'
        )
      } else if (!dataUrl.startsWith('data:')) {
        const blob = await (await fetch(dataUrl)).blob()
        folder.file(`0${i + 1}-${s.label}-AI实景.png`, blob)
        continue
      }
      const base64 = dataUrl.split(',')[1]
      folder.file(`0${i + 1}-${s.label}-AI实景.png`, base64, { base64: true })
    }

    const zipBlob = await zip.generateAsync({ type: 'blob' })
    const url = URL.createObjectURL(zipBlob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${safeName}-AI多角度实景套图.zip`
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 3000)
    emit('notify', `已打包下载 ${ready.length} 张多角度 AI 实景大片 (.zip)`)
  } finally {
    zipping.value = false
  }
}
</script>

<template>
  <Transition name="fade">
    <div v-if="visible" class="backdrop" @click.self="!batchRendering && $emit('close')">
      <div class="ai-modal glass">
        <header class="modal-head">
          <div class="head-left">
            <div class="head-icon"><Wand2 :size="17" /></div>
            <div>
              <h3>AI 实景渲染工坊 · 多角度独立微调 & 一键批量出片</h3>
              <p>每个角度均可独立调 3D 机位、时段、开灯状态与提示词，一键提交 Antigravity 会员额度或外部 API 批量渲染</p>
            </div>
          </div>
          <button class="close-btn" :disabled="batchRendering" @click="$emit('close')">
            <X :size="18" />
          </button>
        </header>

        <div class="workspace-grid">
          <!-- 左栏：主对比舞台 + 多角度机位卡片队列 -->
          <div class="left-stage">
            <div class="compare-box">
              <template v-if="activeShot?.aiResultUrl && activeShot?.baseImageUrl">
                <img :src="activeShot.aiResultUrl" alt="AI 实景大片" class="stage-img" />
                <div class="before-clip" :style="{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }">
                  <img :src="activeShot.baseImageUrl" alt="3D 结构底图" class="stage-img" />
                </div>

                <div class="split-line" :style="{ left: `${splitPercent}%` }">
                  <div class="split-knob">⇆</div>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  v-model.number="splitPercent"
                  class="split-range"
                  aria-label="拖动对比 3D 原图与 AI 实景"
                />

                <span class="corner-tag left">{{ activeShot.label }} · 3D 底图</span>
                <span class="corner-tag right">AI 商业实景大片</span>
              </template>

              <template v-else-if="activeShot?.baseImageUrl">
                <img :src="activeShot.baseImageUrl" alt="3D 结构底图" class="stage-img" />
                <span class="corner-tag left">
                  {{ activeShot.label }} · 3D 构图底图（右侧滑块可实时微调机位）
                </span>
              </template>

              <div v-if="batchRendering" class="rendering-overlay">
                <div class="spinner"></div>
                <strong>{{ batchProgressText || '正在批量 AI 实景渲染...' }}</strong>
                <div class="ov-progress"><div :style="{ width: `${batchProgressPct}%` }"></div></div>
              </div>
            </div>

            <!-- 多角度机位队列条 -->
            <div class="angles-section">
              <div class="angles-head">
                <span class="angles-title">
                  多角度机位队列（已选 {{ selectedShots.length }}/{{ shots.length }} 个参与一键渲染）
                </span>
                <button class="mini-btn" @click="addCustomAngle" :disabled="batchRendering">
                  <Plus :size="13" /><span>新增自定义角度</span>
                </button>
              </div>

              <div class="angles-strip">
                <div
                  v-for="(shot, idx) in shots"
                  :key="shot.id"
                  class="angle-card"
                  :class="{ active: activeShot?.id === shot.id }"
                  @click="activeShotId = shot.id"
                >
                  <div class="angle-thumb-wrap">
                    <img
                      v-if="shot.aiResultUrl || shot.baseImageUrl"
                      :src="shot.aiResultUrl || shot.baseImageUrl!"
                      :alt="shot.label"
                    />
                    <label class="angle-check" @click.stop>
                      <input type="checkbox" v-model="shot.selected" :disabled="batchRendering" />
                    </label>
                    <span v-if="shot.aiResultUrl" class="angle-status done">
                      <CheckCircle2 :size="11" /> 已出片
                    </span>
                    <span v-else-if="shot.status === 'rendering'" class="angle-status pending">
                      待回传
                    </span>
                    <button
                      v-if="shots.length > 1"
                      class="angle-del"
                      title="删除此角度"
                      @click.stop="removeShot(shot.id)"
                    >
                      <Trash2 :size="11" />
                    </button>
                  </div>
                  <div class="angle-meta">
                    <span class="angle-idx">0{{ idx + 1 }}</span>
                    <span class="angle-name">{{ shot.label }}</span>
                    <span class="angle-time">
                      {{ shot.timeOfDay === 'day' ? '日' : shot.timeOfDay === 'dusk' ? '昏' : '夜' }}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <!-- 底部操作与多图 ZIP 打包栏 -->
            <div class="stage-actions">
              <div class="stage-left-btns">
                <button class="mini-btn" @click="captureMainViewportToActive" :disabled="batchRendering">
                  <RefreshCw :size="12" /><span>抓取主画布视角</span>
                </button>
                <button class="mini-btn" @click="handleDownloadBaseImage" :disabled="!activeShot?.baseImageUrl">
                  <Download :size="12" /><span>下载本底图</span>
                </button>
                <button class="mini-btn" @click="checkAntigravityBridgeResults(true)">
                  <Sparkles :size="12" /><span>刷新回传成图</span>
                </button>
                <button
                  v-if="completedShots.length > 0"
                  class="mini-btn"
                  title="清空上次渲染的历史成图"
                  @click="handleClearAllResults"
                >
                  <Trash2 :size="12" /><span>清空成图</span>
                </button>
                <input
                  ref="localResultInputRef"
                  type="file"
                  accept="image/*"
                  class="hidden"
                  @change="handleLocalResultUpload"
                />
                <button class="mini-btn" @click="localResultInputRef?.click()">
                  <Upload :size="12" /><span>导入对比</span>
                </button>
              </div>

              <div v-if="completedShots.length > 0" class="stage-right-btns">
                <label class="footer-toggle">
                  <input type="checkbox" v-model="includeFooterOnExport" />
                  <span>合成方案底栏</span>
                </label>
                <button
                  v-if="activeShot?.aiResultUrl"
                  class="mini-btn accent-border"
                  @click="handleDownloadActiveAi"
                >
                  <Download :size="12" /><span>存当前图</span>
                </button>
                <button
                  class="pill-btn primary"
                  :disabled="zipping"
                  @click="handleDownloadAllZip"
                >
                  <Package :size="14" />
                  <span>{{ zipping ? '打包中...' : `打包 ${completedShots.length} 张成图 (.zip)` }}</span>
                </button>
              </div>
            </div>
          </div>

          <!-- 右栏：当前选中角度的独立机位微调 + 风格/提示词 + 批量通道 -->
          <div v-if="activeShot" class="right-controls">
            <!-- 1. 本角度 3D 机位与时段独立微调 -->
            <div class="block">
              <div class="block-head">
                <span class="block-title">
                  <SlidersHorizontal :size="13" />
                  独立调整：{{ activeShot.label }}
                </span>
                <div class="angle-inline-tools">
                  <input
                    v-model="activeShot.label"
                    type="text"
                    class="name-input"
                    maxlength="12"
                    title="自定义角度名称"
                  />
                  <button class="icon-text-btn" @click="resetActivePose">重置机位</button>
                </div>
              </div>

              <div class="pose-grid">
                <label class="pose-slider">
                  <div><span>水平环绕角</span><strong>{{ activeShot.pose.azimuthDeg }}°</strong></div>
                  <input
                    type="range"
                    min="-65"
                    max="65"
                    step="1"
                    v-model.number="activeShot.pose.azimuthDeg"
                    @input="handlePoseSliderChange"
                  />
                </label>
                <label class="pose-slider">
                  <div><span>镜头俯仰角</span><strong>{{ activeShot.pose.elevationDeg }}°</strong></div>
                  <input
                    type="range"
                    min="-15"
                    max="30"
                    step="1"
                    v-model.number="activeShot.pose.elevationDeg"
                    @input="handlePoseSliderChange"
                  />
                </label>
                <label class="pose-slider">
                  <div><span>机位推拉距离</span><strong>{{ activeShot.pose.distance.toFixed(1) }}m</strong></div>
                  <input
                    type="range"
                    min="3.5"
                    max="14.5"
                    step="0.2"
                    v-model.number="activeShot.pose.distance"
                    @input="handlePoseSliderChange"
                  />
                </label>
                <label class="pose-slider">
                  <div><span>视点高度偏移</span><strong>{{ activeShot.pose.heightOffset.toFixed(2) }}m</strong></div>
                  <input
                    type="range"
                    min="-1.4"
                    max="1.4"
                    step="0.05"
                    v-model.number="activeShot.pose.heightOffset"
                    @input="handlePoseSliderChange"
                  />
                </label>
              </div>

              <!-- 本角度独立时段与电源 -->
              <div class="shot-env-row">
                <div class="mini-tabs">
                  <button
                    :class="{ active: activeShot.timeOfDay === 'day' }"
                    @click="updateActiveShotMeta({ timeOfDay: 'day' })"
                  >
                    <Sun :size="12" /> 日间
                  </button>
                  <button
                    :class="{ active: activeShot.timeOfDay === 'dusk' }"
                    @click="updateActiveShotMeta({ timeOfDay: 'dusk' })"
                  >
                    <Sunset :size="12" /> 黄昏
                  </button>
                  <button
                    :class="{ active: activeShot.timeOfDay === 'night' }"
                    @click="updateActiveShotMeta({ timeOfDay: 'night' })"
                  >
                    <Moon :size="12" /> 夜景
                  </button>
                </div>

                <button
                  class="power-toggle"
                  :class="{ on: activeShot.powerOn }"
                  @click="updateActiveShotMeta({ powerOn: !activeShot.powerOn })"
                >
                  <Power :size="12" />
                  <span>{{ activeShot.powerOn ? '本角度开灯' : '本角度关灯' }}</span>
                </button>
              </div>
            </div>

            <!-- 2. 本角度实景摄影风格与自动提示词 -->
            <div class="block">
              <div class="block-head">
                <span class="block-title"><Sparkles :size="13" /> 风格与专属提示词</span>
                <div class="prompt-tools">
                  <div class="lang-switch">
                    <button :class="{ active: promptLang === 'en' }" @click="promptLang = 'en'">
                      英文
                    </button>
                    <button :class="{ active: promptLang === 'zh' }" @click="promptLang = 'zh'">
                      中文
                    </button>
                  </div>
                  <button class="icon-text-btn" @click="regenerateShotPrompt(activeShot)">重置</button>
                  <button class="icon-text-btn accent" @click="handleCopyPrompt">
                    <Check v-if="copied" :size="11" />
                    <Copy v-else :size="11" />
                    <span>{{ copied ? '已复制' : '复制' }}</span>
                  </button>
                </div>
              </div>

              <div class="style-pills">
                <button
                  v-for="s in AI_PHOTO_STYLES"
                  :key="s.id"
                  class="style-pill"
                  :class="{ active: activeShot.photoStyle === s.id }"
                  @click="updateActiveShotMeta({ photoStyle: s.id })"
                >
                  {{ s.label }}
                </button>
              </div>

              <textarea v-model="activePromptText" rows="3" class="prompt-editor"></textarea>
            </div>

            <!-- 3. 渲染通道与香蕉模型选择 -->
            <div class="block">
              <div class="block-title"><Settings2 :size="13" /> AI 渲染通道 & 香蕉模型</div>
              <div class="provider-tabs">
                <button
                  :class="{ active: channel === 'antigravity' }"
                  @click="selectChannel('antigravity')"
                >
                  Antigravity 会员
                </button>
                <button
                  :class="{ active: channel === 'gemini' }"
                  @click="selectChannel('gemini')"
                >
                  🍌 香蕉 API
                </button>
                <button
                  :class="{ active: channel === 'openai-compatible' }"
                  @click="selectChannel('openai-compatible')"
                >
                  OpenAI 兼容
                </button>
                <button
                  :class="{ active: channel === 'sd-webui' }"
                  @click="selectChannel('sd-webui')"
                >
                  本地 WebUI
                </button>
              </div>

              <!-- 香蕉模型版本与画质选择（Antigravity 会员与 Gemini 香蕉 API 共用） -->
              <div v-if="channel === 'antigravity' || channel === 'gemini'" class="banana-picker">
                <div class="banana-grid">
                  <button
                    v-for="m in NANO_BANANA_MODELS"
                    :key="m.id"
                    class="banana-btn"
                    :class="{ active: bananaModel === m.id }"
                    :title="m.desc"
                    @click="selectBananaModel(m.id)"
                  >
                    <span class="b-name">🍌 {{ m.label }}</span>
                    <span class="b-badge">{{ m.badge }}</span>
                  </button>
                </div>
                <div class="size-row">
                  <span>出图分辨率 (16:9)</span>
                  <div class="mini-tabs">
                    <button
                      v-for="sz in (['1K', '2K', '4K'] as const)"
                      :key="sz"
                      :class="{ active: bananaSize === sz }"
                      @click="selectBananaSize(sz)"
                    >
                      {{ sz }}
                    </button>
                  </div>
                </div>
              </div>

              <div v-if="channel === 'antigravity'" class="ag-guide">
                <div class="watcher-status" :class="{ online: watcherOnline }">
                  <span class="watcher-dot"></span>
                  <span v-if="watcherOnline">
                    Antigravity 实时联动在线 · 点「一键提交」后对话立即反馈并自动并发出片
                  </span>
                  <span v-else>
                    自动联动未连接 · 提交后请在对话回复 <code>帮我渲染</code> 即可回传
                  </span>
                </div>
                <p>
                  已锁定 <strong>{{ bananaModel }}</strong>（{{ bananaSize }}）通过 Antigravity 会员额度出图，成图后自动回填进左侧对比视图。
                </p>
                <div v-if="waitingAntigravity" class="waiting-pill">
                  <span class="dot-pulse"></span>
                  <span>
                    {{
                      bridgeProgressText ||
                      `任务已实时推送给 Antigravity（${bananaModel} · ${bananaSize}），正在等待回传...`
                    }}
                    <strong v-if="waitingElapsedSec > 0">（已用时 {{ waitingElapsedSec }}s）</strong>
                  </span>
                </div>
              </div>

              <div v-else class="config-body">
                <div class="cfg-grid">
                  <label class="cfg-field">
                    <span>接口地址 (Base URL)</span>
                    <input v-model="settings.baseUrl" type="text" @change="persistSettings" />
                  </label>
                  <label class="cfg-field">
                    <span>模型名称</span>
                    <input v-model="settings.model" type="text" @change="persistSettings" />
                  </label>
                </div>

                <label v-if="channel !== 'sd-webui'" class="cfg-field">
                  <span>API Key（支持 Google AI Studio 官方密钥，仅存本地浏览器）</span>
                  <div class="key-input-wrap">
                    <input
                      v-model="settings.apiKey"
                      :type="showApiKey ? 'text' : 'password'"
                      placeholder="粘贴 AIzaSy... 官方密钥或中转站 Key"
                      @change="persistSettings"
                    />
                    <button type="button" class="eye-btn" @click="showApiKey = !showApiKey">
                      <EyeOff v-if="showApiKey" :size="14" />
                      <Eye v-else :size="14" />
                    </button>
                  </div>
                </label>

                <label v-if="channel !== 'sd-webui'" class="cfg-field">
                  <span>本地代理端口（可选，留空自动识别系统代理）</span>
                  <input
                    v-model="settings.proxyUrl"
                    type="text"
                    placeholder="如 http://127.0.0.1:7890（默认留空即可）"
                    @change="persistSettings"
                  />
                </label>

                <label v-else class="cfg-field">
                  <span>重绘幅度：{{ settings.denoisingStrength.toFixed(2) }}</span>
                  <input
                    type="range"
                    min="0.25"
                    max="0.7"
                    step="0.02"
                    v-model.number="settings.denoisingStrength"
                    @change="persistSettings"
                  />
                </label>
              </div>
            </div>

            <div v-if="errorMessage" class="err-banner">
              <AlertCircle :size="15" />
              <span>{{ errorMessage }}</span>
            </div>

            <div class="submit-row">
              <button
                class="mini-btn"
                :disabled="submittingJob || batchRendering"
                @click="handleRenderCurrent"
              >
                <Send :size="12" />
                <span>{{ channel === 'antigravity' ? '仅发当前角度' : '仅渲当前角度' }}</span>
              </button>

              <button
                class="render-cta"
                :disabled="submittingJob || batchRendering || selectedShots.length === 0"
                @click="handleRenderBatch"
              >
                <Wand2 :size="14" />
                <span>
                  {{
                    submittingJob
                      ? '正在提交多角度任务...'
                      : batchRendering
                        ? '正在批量 AI 渲染...'
                        : channel === 'antigravity'
                          ? `一键提交 ${selectedShots.length} 个角度给 Antigravity`
                          : `一键批量 AI 渲染 ${selectedShots.length} 个角度`
                  }}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.hidden {
  display: none;
}

.backdrop {
  position: fixed;
  inset: 0;
  z-index: 55;
  background: rgba(6, 9, 15, 0.78);
  backdrop-filter: blur(12px);
  display: grid;
  place-items: center;
  padding: 16px;
}

.ai-modal {
  width: min(1260px, 97vw);
  max-height: 95vh;
  border-radius: 22px;
  padding: 16px 20px;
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
  width: 34px;
  height: 34px;
  border-radius: 11px;
  background: linear-gradient(135deg, rgba(167, 139, 250, 0.28), rgba(240, 185, 91, 0.25));
  color: #e9d5ff;
  display: grid;
  place-items: center;
}

.modal-head h3 {
  font-size: 15.5px;
  font-weight: 650;
}

.modal-head p {
  font-size: 11.5px;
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

.close-btn:hover {
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-main);
}

.workspace-grid {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 16px;
  min-height: 0;
  overflow-y: auto;
}

.left-stage {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.compare-box {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 15px;
  overflow: hidden;
  border: 1px solid var(--border);
  background: #07090e;
}

.stage-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.before-clip {
  position: absolute;
  inset: 0;
}

.split-line {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  background: #f0b95b;
  box-shadow: 0 0 12px rgba(240, 185, 91, 0.8);
  pointer-events: none;
}

.split-knob {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: #f0b95b;
  color: #16130d;
  font-weight: 700;
  display: grid;
  place-items: center;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);
}

.split-range {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  cursor: ew-resize;
  z-index: 4;
}

.corner-tag {
  position: absolute;
  top: 10px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(10, 13, 20, 0.74);
  border: 1px solid rgba(255, 255, 255, 0.16);
  font-size: 11px;
  color: var(--text-main);
  z-index: 3;
  pointer-events: none;
}

.corner-tag.left {
  left: 10px;
}

.corner-tag.right {
  right: 10px;
  color: #f5d28a;
  border-color: rgba(240, 185, 91, 0.55);
}

.rendering-overlay {
  position: absolute;
  inset: 0;
  z-index: 6;
  background: rgba(8, 11, 18, 0.82);
  backdrop-filter: blur(6px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
}

.rendering-overlay strong {
  font-size: 13.5px;
  color: #f5d28a;
}

.ov-progress {
  width: 240px;
  height: 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.14);
  overflow: hidden;
}

.ov-progress div {
  height: 100%;
  background: linear-gradient(90deg, #c084fc, #f0b95b);
  transition: width 0.25s ease;
}

.spinner {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 2.5px solid rgba(240, 185, 91, 0.25);
  border-top-color: #f0b95b;
  animation: spin 0.85s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* 多角度队列 */
.angles-section {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.angles-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.angles-title {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--text-sub);
}

.angles-strip {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 3px;
}

.angle-card {
  width: 148px;
  flex-shrink: 0;
  border-radius: 11px;
  border: 1.5px solid var(--border);
  background: rgba(255, 255, 255, 0.03);
  overflow: hidden;
  cursor: pointer;
  transition: all 0.16s ease;
}

.angle-card:hover {
  border-color: var(--border-hover);
}

.angle-card.active {
  border-color: var(--accent);
  box-shadow: 0 0 0 2px var(--accent-soft);
}

.angle-thumb-wrap {
  position: relative;
  width: 100%;
  height: 76px;
  background: #0a0d14;
}

.angle-thumb-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.angle-check {
  position: absolute;
  top: 5px;
  left: 5px;
  width: 18px;
  height: 18px;
  border-radius: 5px;
  background: rgba(10, 13, 20, 0.72);
  display: grid;
  place-items: center;
  cursor: pointer;
}

.angle-check input {
  accent-color: var(--accent);
  cursor: pointer;
}

.angle-status {
  position: absolute;
  bottom: 5px;
  left: 5px;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 6px;
  border-radius: 999px;
  font-size: 9.5px;
  font-weight: 600;
}

.angle-status.done {
  background: rgba(22, 163, 74, 0.85);
  color: #ecfdf5;
}

.angle-status.pending {
  background: rgba(234, 179, 8, 0.85);
  color: #1a1506;
}

.angle-del {
  position: absolute;
  top: 5px;
  right: 5px;
  width: 20px;
  height: 20px;
  border-radius: 5px;
  border: none;
  background: rgba(10, 13, 20, 0.72);
  color: rgba(255, 255, 255, 0.65);
  display: grid;
  place-items: center;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.15s ease;
}

.angle-card:hover .angle-del {
  opacity: 1;
}

.angle-del:hover {
  color: #f87171;
}

.angle-meta {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 6px 7px;
  font-size: 11px;
}

.angle-idx {
  font-size: 10px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.angle-name {
  flex: 1;
  color: var(--text-main);
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.angle-card.active .angle-name {
  color: var(--accent);
}

.angle-time {
  font-size: 10px;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-sub);
}

.stage-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.stage-left-btns,
.stage-right-btns {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.mini-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 10px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-sub);
  font-size: 11.5px;
  cursor: pointer;
  white-space: nowrap;
}

.mini-btn:hover {
  color: var(--text-main);
  border-color: var(--border-hover);
}

.mini-btn.accent-border {
  border-color: var(--accent);
  color: var(--accent);
}

.footer-toggle {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: var(--text-sub);
  cursor: pointer;
}

.footer-toggle input {
  accent-color: var(--accent);
}

/* 右栏独立机位控制 */
.right-controls {
  display: flex;
  flex-direction: column;
  gap: 10px;
  overflow-y: auto;
  padding-right: 2px;
}

.block {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 13px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid var(--border);
}

.block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}

.block-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-main);
}

.angle-inline-tools {
  display: flex;
  align-items: center;
  gap: 6px;
}

.name-input {
  width: 112px;
  height: 24px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: rgba(8, 11, 17, 0.65);
  color: var(--text-main);
  padding: 0 7px;
  font-size: 11px;
  outline: none;
}

.name-input:focus {
  border-color: var(--accent);
}

.pose-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px 12px;
}

.pose-slider {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.pose-slider div {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--text-muted);
}

.pose-slider strong {
  color: var(--text-main);
  font-variant-numeric: tabular-nums;
}

.pose-slider input[type='range'] {
  width: 100%;
  accent-color: var(--accent);
  cursor: pointer;
}

.shot-env-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 4px;
  border-top: 1px solid var(--border);
}

.mini-tabs {
  display: flex;
  gap: 4px;
}

.mini-tabs button,
.power-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 9px;
  border-radius: 7px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text-sub);
  font-size: 11px;
  cursor: pointer;
}

.mini-tabs button.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}

.power-toggle.on {
  border-color: rgba(74, 222, 128, 0.55);
  background: rgba(74, 222, 128, 0.14);
  color: #86efac;
}

.style-pills {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 5px;
}

.style-pill {
  height: 27px;
  border-radius: 7px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text-sub);
  font-size: 11px;
  cursor: pointer;
}

.style-pill.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}

.prompt-tools {
  display: flex;
  align-items: center;
  gap: 5px;
}

.lang-switch {
  display: flex;
  border: 1px solid var(--border);
  border-radius: 6px;
  overflow: hidden;
}

.lang-switch button {
  height: 22px;
  padding: 0 7px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 10.5px;
  cursor: pointer;
}

.lang-switch button.active {
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}

.icon-text-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 22px;
  padding: 0 7px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text-sub);
  font-size: 10.5px;
  cursor: pointer;
}

.icon-text-btn.accent {
  border-color: var(--accent);
  color: var(--accent);
}

.prompt-editor {
  width: 100%;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: rgba(8, 11, 17, 0.72);
  color: var(--text-main);
  padding: 8px 10px;
  font-size: 11.5px;
  line-height: 1.5;
  font-family: inherit;
  resize: vertical;
  outline: none;
}

.prompt-editor:focus {
  border-color: var(--accent);
}

.provider-tabs {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 5px;
}

.provider-tabs button {
  height: 27px;
  border-radius: 7px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text-sub);
  font-size: 11px;
  cursor: pointer;
}

.provider-tabs button.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}

.banana-picker {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding-top: 2px;
}

.banana-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
}

.banana-btn {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  height: 29px;
  padding: 0 8px;
  border-radius: 7px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.025);
  color: var(--text-sub);
  font-size: 11px;
  cursor: pointer;
}

.banana-btn.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--text-main);
}

.b-name {
  font-weight: 600;
  white-space: nowrap;
}

.b-badge {
  font-size: 9.5px;
  padding: 1px 5px;
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-muted);
}

.banana-btn.active .b-badge {
  background: rgba(240, 185, 91, 0.25);
  color: var(--accent);
}

.size-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  color: var(--text-muted);
}

.ag-guide {
  font-size: 11px;
  line-height: 1.5;
  color: var(--text-sub);
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.watcher-status {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 9px;
  border-radius: 9px;
  font-size: 11px;
  border: 1px solid rgba(251, 191, 36, 0.35);
  background: rgba(251, 191, 36, 0.08);
  color: #fde68a;
}

.watcher-status.online {
  border-color: rgba(74, 222, 128, 0.45);
  background: rgba(74, 222, 128, 0.1);
  color: #bbf7d0;
}

.watcher-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #fbbf24;
  flex-shrink: 0;
}

.watcher-status.online .watcher-dot {
  background: #4ade80;
  box-shadow: 0 0 8px #4ade80;
}

.ag-guide code {
  padding: 1px 5px;
  border-radius: 5px;
  background: rgba(240, 185, 91, 0.16);
  color: var(--accent);
  font-family: inherit;
  font-weight: 600;
}

.waiting-pill {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 8px;
  background: rgba(74, 222, 128, 0.12);
  border: 1px solid rgba(74, 222, 128, 0.38);
  color: #86efac;
  font-size: 11px;
}

.dot-pulse {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #4ade80;
  flex-shrink: 0;
  animation: pulse 1.2s ease-in-out infinite;
}

@keyframes pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.35;
  }
}

.config-body {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.cfg-grid {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 8px;
}

.cfg-field {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 11px;
  color: var(--text-muted);
}

.cfg-field input[type='text'],
.cfg-field input[type='password'] {
  width: 100%;
  height: 29px;
  border-radius: 7px;
  border: 1px solid var(--border);
  background: rgba(8, 11, 17, 0.7);
  color: var(--text-main);
  padding: 0 9px;
  font-size: 11.5px;
  outline: none;
}

.key-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.key-input-wrap input {
  padding-right: 32px;
}

.eye-btn {
  position: absolute;
  right: 5px;
  width: 24px;
  height: 24px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  display: grid;
  place-items: center;
  cursor: pointer;
}

.err-banner {
  padding: 8px 11px;
  border-radius: 9px;
  background: rgba(248, 113, 113, 0.14);
  border: 1px solid rgba(248, 113, 113, 0.35);
  color: #fca5a5;
  font-size: 11.5px;
  display: flex;
  align-items: center;
  gap: 7px;
}

.submit-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: auto;
}

.render-cta {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  height: 37px;
  padding: 0 16px;
  border-radius: 999px;
  border: none;
  background: linear-gradient(135deg, #c084fc, #f0b95b);
  color: #14110e;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 8px 24px rgba(192, 132, 252, 0.3);
}

.render-cta:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@media (max-width: 1000px) {
  .workspace-grid {
    grid-template-columns: 1fr;
  }
}
</style>
