<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import * as THREE from 'three'
import {
  Sun,
  Sunset,
  Moon,
  Power,
  Camera,
  SlidersHorizontal,
  Sparkles,
  Eye,
  Cpu,
  Zap,
  Pause,
  Play,
  RotateCcw,
  Wand2,
  Video,
  Save,
  FolderOpen
} from 'lucide-vue-next'
import type {
  Image3DParams,
  PhotoSceneParams,
  SignageConfig,
  SignagePreset,
  SvgLayerItem,
  TextLayerTransform,
  TimeOfDay
} from './types/signage'
import { DEFAULT_SIGNAGE_CONFIG, SIGNAGE_PRESETS } from './three/SignageBuilder'
import { STREET_SCENE_PRESETS, type StreetScenePreset } from './three/StreetSceneCatalog'
import { SIGNAGE_SCENE_PRESETS, type SignageScenePreset } from './three/SignageSceneCatalog'
import { renderCutoutPreviewDataUrl } from './three/ShapeVectorizer'
import {
  SignageEngine,
  type CameraAnglePreset,
  type PathTracingStatus,
  type RenderEngineMode
} from './three/SignageEngine'
import { runAutomatedFullPromoDirector } from './three/FullPromoDirector'
import ControlPanel from './components/ControlPanel.vue'
import RenderStudioModal from './components/RenderStudioModal.vue'
import AiRenderModal from './components/AiRenderModal.vue'
import VideoRecorderModal from './components/VideoRecorderModal.vue'
import PhotoRegionModal from './components/PhotoRegionModal.vue'
import SchemeManagerModal from './components/SchemeManagerModal.vue'
import {
  buildSchemeSummaryLabels,
  deleteSavedScheme,
  exportSchemeToJsonFile,
  listSavedSchemes,
  loadAutoDraft,
  loadSavedScheme,
  normalizeLoadedConfig,
  parseImportedSchemeFile,
  saveAutoDraft,
  saveSignageScheme,
  type SavedCameraPose,
  type SavedSignageScheme,
  type SavedSignageSchemeMeta
} from './services/schemeStorage'
import {
  deleteCustomStreetScene,
  listCustomStreetScenes,
  optimizePhotoForLibrary,
  saveCustomStreetScene
} from './services/customStreetLibrary'

const stageRef = ref<HTMLElement | null>(null)
const engineRef = shallowRef<SignageEngine | null>(null)

const config = reactive<SignageConfig>({
  ...DEFAULT_SIGNAGE_CONFIG,
  mainTextTransform: { ...DEFAULT_SIGNAGE_CONFIG.mainTextTransform },
  subTextTransform: { ...DEFAULT_SIGNAGE_CONFIG.subTextTransform },
  image3d: { ...DEFAULT_SIGNAGE_CONFIG.image3d },
  photoScene: { ...DEFAULT_SIGNAGE_CONFIG.photoScene }
})
const panelOpen = ref(true)
const renderStudioVisible = ref(false)
const aiRenderVisible = ref(false)
const videoRecorderVisible = ref(false)
const photoRegionVisible = ref(false)
const schemeModalVisible = ref(false)
const savedSchemes = ref<SavedSignageSchemeMeta[]>([])
const customStreetScenes = ref<StreetScenePreset[]>([])
const activeSchemeId = ref<string | null>(null)
const schemeBusy = ref(false)
const cutoutPreviewUrl = ref<string | null>(null)
const toastMessage = ref<string | null>(null)

const ptStatus = reactive<PathTracingStatus>({
  mode: 'realtime',
  samples: 0,
  targetSamples: 128,
  isBuildingBvh: false,
  paused: false,
  fStop: 16
})

const ptProgress = computed(() =>
  Math.min(100, Math.round((ptStatus.samples / Math.max(1, ptStatus.targetSamples)) * 100))
)

let toastTimer: number | null = null
let debounceTimer: number | null = null
let draftSaveTimer: number | null = null
let isHydratingState = false

function captureSavedCameraPose(): SavedCameraPose | null {
  const cam = engineRef.value?.getCameraState()
  if (!cam) return null
  return {
    position: [
      Number(cam.position.x.toFixed(4)),
      Number(cam.position.y.toFixed(4)),
      Number(cam.position.z.toFixed(4))
    ],
    target: [
      Number(cam.target.x.toFixed(4)),
      Number(cam.target.y.toFixed(4)),
      Number(cam.target.z.toFixed(4))
    ]
  }
}

function scheduleAutoDraftSave() {
  if (isHydratingState) return
  if (draftSaveTimer) window.clearTimeout(draftSaveTimer)
  draftSaveTimer = window.setTimeout(() => {
    void saveAutoDraft(cloneConfig(), captureSavedCameraPose())
  }, 900)
}

async function refreshSchemesList() {
  savedSchemes.value = await listSavedSchemes()
}

async function hydrateConfigAndCamera(
  nextConfig: SignageConfig,
  cameraPose: SavedCameraPose | null
) {
  if (!engineRef.value) return
  isHydratingState = true
  try {
    const normalized = normalizeLoadedConfig(nextConfig)
    Object.assign(config, normalized)
    config.mainTextTransform = { ...normalized.mainTextTransform }
    config.subTextTransform = { ...normalized.subTextTransform }
    config.image3d = { ...normalized.image3d }
    config.photoScene = { ...normalized.photoScene }

    if (config.sourceMode === 'image-3d' && config.image3d.imageDataUrl) {
      try {
        await engineRef.value.loadCustomLogoImage(config.image3d.imageDataUrl)
        updateCutoutPreview()
      } catch {
        // ignore broken image
      }
    } else {
      cutoutPreviewUrl.value = null
    }

    if (
      (config.sceneType === 'photo-scene' || config.sceneType === 'lobby') &&
      config.photoScene.photoDataUrl
    ) {
      try {
        const ratio = await ensurePhotoSceneLoaded(config.photoScene.photoDataUrl)
        if (ratio) config.photoScene.aspectRatio = ratio
      } catch {
        // ignore broken photo
      }
    }

    engineRef.value.applyConfig(cloneConfig(), !cameraPose)

    if (cameraPose) {
      engineRef.value.restoreCameraState({
        position: new THREE.Vector3(...cameraPose.position),
        target: new THREE.Vector3(...cameraPose.target)
      })
    }
  } finally {
    isHydratingState = false
  }
}

function showToast(msg: string) {
  toastMessage.value = msg
  if (toastTimer) window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    toastMessage.value = null
  }, 3200)
}

onMounted(async () => {
  if (!stageRef.value) return
  const inst = new SignageEngine(stageRef.value, {
    onStatusChange: (status) => {
      Object.assign(ptStatus, status)
    },
    onCameraChangeEnd: () => {
      scheduleAutoDraftSave()
    }
  })
  engineRef.value = inst

  // 自动宣传片导演模式：通过 ?autopromo=1 触发 7 幕 1080P 全功能炫技自动录制
  if (new URLSearchParams(window.location.search).get('autopromo') === '1') {
    panelOpen.value = false
    document.title = 'PROMO_RECORDING'
    void runAutomatedFullPromoDirector(inst, (msg) => {
      toastMessage.value = msg
    })
      .then((res) => {
        document.title = res.ok ? 'PROMO_UPLOAD_DONE' : 'PROMO_UPLOAD_FAILED'
        toastMessage.value = res.ok
          ? `1080P 全功能炫技原片已保存：${res.outPath}`
          : `录制保存失败：${res.error}`
      })
      .catch((err) => {
        document.title = 'PROMO_UPLOAD_FAILED'
        toastMessage.value = err instanceof Error ? err.message : '自动导演录制异常'
      })
    return
  }

  // 读取已保存方案列表，同时尝试自动恢复上次工作现场（防止刷新/重启丢失）
  await refreshSchemesList()
  customStreetScenes.value = await listCustomStreetScenes()
  const draft = await loadAutoDraft()
  if (draft?.config) {
    await hydrateConfigAndCamera(draft.config, draft.camera)
    showToast('已自动恢复上次编辑现场（含门头与视角），可点顶部「方案库」管理存档')
    return
  }

  if (
    (config.sceneType === 'photo-scene' || config.sceneType === 'lobby') &&
    config.photoScene.photoDataUrl
  ) {
    try {
      const { aspectRatio } = await inst.loadCustomPhotoScene(config.photoScene.photoDataUrl)
      loadedPhotoSceneUrl = config.photoScene.photoDataUrl
      config.photoScene.aspectRatio = aspectRatio
    } catch {
      // 回退到默认程序底图
    }
  }
  inst.applyConfig(cloneConfig(), true)
})

watch(
  () => config,
  () => {
    scheduleAutoDraftSave()
  },
  { deep: true }
)

onBeforeUnmount(() => {
  if (toastTimer) window.clearTimeout(toastTimer)
  if (debounceTimer) window.clearTimeout(debounceTimer)
  if (draftSaveTimer) window.clearTimeout(draftSaveTimer)
  engineRef.value?.dispose()
  engineRef.value = null
})

function cloneConfig(): SignageConfig {
  return {
    ...config,
    mainTextTransform: { ...config.mainTextTransform },
    subTextTransform: { ...config.subTextTransform },
    image3d: { ...config.image3d },
    photoScene: { ...config.photoScene },
    svgLayers: (config.svgLayers ?? []).map((l) => ({ ...l }))
  }
}

function updateCutoutPreview() {
  const img = engineRef.value?.getLoadedLogoImage()
  if (!img) {
    cutoutPreviewUrl.value = null
    return
  }
  cutoutPreviewUrl.value = renderCutoutPreviewDataUrl(img, {
    cutoutMode: config.image3d.cutoutMode,
    threshold: config.image3d.threshold,
    invert: config.image3d.invert,
    smoothness: config.image3d.smoothness
  })
}

function createSampleLogoDataUrl(): string {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 280
  const ctx = c.getContext('2d')!
  ctx.clearRect(0, 0, c.width, c.height)

  // 高级复古暖金/墨绿咖啡盾牌标（透明底，展示图片转 3D 彩色灯箱与轮廓工艺）
  const grad = ctx.createLinearGradient(40, 20, 470, 260)
  grad.addColorStop(0, '#f3c96b')
  grad.addColorStop(0.5, '#d88b3a')
  grad.addColorStop(1, '#c85a32')

  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.roundRect(24, 34, 464, 212, 46)
  ctx.fill()

  ctx.fillStyle = '#18362a'
  ctx.beginPath()
  ctx.roundRect(42, 52, 428, 176, 34)
  ctx.fill()

  ctx.fillStyle = '#fff5dc'
  ctx.font = '900 72px "Microsoft YaHei", "PingFang SC", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('森屿烘焙', 256, 122)

  ctx.fillStyle = '#f3c96b'
  ctx.font = '700 28px "Inter", sans-serif'
  ctx.fillText('FOREST BAKERY · 3D', 256, 186)

  return c.toDataURL('image/png')
}

let loadedPhotoSceneUrl: string | null = null

async function ensurePhotoSceneLoaded(url: string): Promise<number | null> {
  if (!engineRef.value) return null
  if (loadedPhotoSceneUrl === url) return config.photoScene.aspectRatio
  const { aspectRatio } = await engineRef.value.loadCustomPhotoScene(url)
  loadedPhotoSceneUrl = url
  return aspectRatio
}

async function handleSelectStreetScene(preset: StreetScenePreset) {
  if (!engineRef.value) return
  try {
    const aspectRatio = (await ensurePhotoSceneLoaded(preset.imageUrl)) ?? preset.aspectRatio
    config.sceneType = 'photo-scene'
    config.mountMode = 'wall'
    config.includeSideLightbox = false
    config.photoScene = {
      streetSceneId: preset.id,
      photoDataUrl: preset.imageUrl,
      fileName: preset.name,
      aspectRatio,
      boxX: preset.boxX,
      boxY: preset.boxY,
      boxWidth: preset.boxWidth,
      yawDeg: preset.yawDeg,
      pitchDeg: preset.pitchDeg,
      rollDeg: preset.rollDeg,
      nightDarken: preset.nightDarken
    }
    engineRef.value.applyConfig(cloneConfig(), true)
    showToast(`已切换真实街景：${preset.name}（${preset.tag}）`)
  } catch (err) {
    showToast(err instanceof Error ? err.message : '加载真实街景失败')
  }
}

async function handleSelectSignageScene(preset: SignageScenePreset) {
  if (!engineRef.value) return
  try {
    const aspectRatio = (await ensurePhotoSceneLoaded(preset.imageUrl)) ?? preset.aspectRatio
    config.sceneType = 'lobby'
    config.signageSceneStyle = preset.id
    config.mountMode = 'wall'
    config.includeSideLightbox = false
    config.photoScene = {
      streetSceneId: preset.id,
      photoDataUrl: preset.imageUrl,
      fileName: preset.name,
      aspectRatio,
      boxX: preset.boxX,
      boxY: preset.boxY,
      boxWidth: preset.boxWidth,
      yawDeg: preset.yawDeg,
      pitchDeg: preset.pitchDeg,
      rollDeg: preset.rollDeg,
      nightDarken: preset.nightDarken
    }
    engineRef.value.applyConfig(cloneConfig(), true)
    showToast(`已切换标识实景：${preset.name}（${preset.tag}）`)
  } catch (err) {
    showToast(err instanceof Error ? err.message : '加载标识实景失败')
  }
}

async function handleUpdate(patch: Partial<SignageConfig>) {
  const needsTextDebounce = 'mainText' in patch || 'subText' in patch
  const switchingToStreet = patch.sceneType === 'photo-scene' && config.sceneType !== 'photo-scene'
  const switchingToSignage = patch.sceneType === 'lobby' && config.sceneType !== 'lobby'
  Object.assign(config, patch)

  if (!engineRef.value) return
  if (switchingToStreet) {
    const isCurrentStreet = STREET_SCENE_PRESETS.some((s) => s.id === config.photoScene.streetSceneId)
    if (!config.photoScene.photoDataUrl || (!isCurrentStreet && config.photoScene.streetSceneId)) {
      await handleSelectStreetScene(STREET_SCENE_PRESETS[0])
      return
    }
    try {
      const ratio = await ensurePhotoSceneLoaded(config.photoScene.photoDataUrl)
      if (ratio) config.photoScene.aspectRatio = ratio
    } catch {
      // ignore
    }
    engineRef.value.applyConfig(cloneConfig(), true)
    return
  }

  if (switchingToSignage) {
    const matchedSignage =
      SIGNAGE_SCENE_PRESETS.find((s) => s.id === config.photoScene.streetSceneId) ??
      SIGNAGE_SCENE_PRESETS.find((s) => s.id === config.signageSceneStyle)
    if (!config.photoScene.photoDataUrl || config.photoScene.streetSceneId !== matchedSignage?.id) {
      await handleSelectSignageScene(matchedSignage ?? SIGNAGE_SCENE_PRESETS[0])
      return
    }
    try {
      const ratio = await ensurePhotoSceneLoaded(config.photoScene.photoDataUrl)
      if (ratio) config.photoScene.aspectRatio = ratio
    } catch {
      // ignore
    }
    engineRef.value.applyConfig(cloneConfig(), true)
    return
  }

  if (needsTextDebounce) {
    if (debounceTimer) window.clearTimeout(debounceTimer)
    debounceTimer = window.setTimeout(() => {
      engineRef.value?.applyConfig(cloneConfig(), false)
    }, 180)
  } else {
    engineRef.value.applyConfig(cloneConfig(), false)
  }
}

function handleUpdateImage3d(patch: Partial<Image3DParams>) {
  Object.assign(config.image3d, patch)
  updateCutoutPreview()
  if (debounceTimer) window.clearTimeout(debounceTimer)
  debounceTimer = window.setTimeout(() => {
    engineRef.value?.applyConfig(cloneConfig(), false)
  }, 60)
}

const PHOTO_REGION_MEMORY_KEY = 'signage3d_photo_region_memory_v1'

type SavedRegionMemory = Pick<
  PhotoSceneParams,
  'boxX' | 'boxY' | 'boxWidth' | 'boxHeight' | 'quadCorners' | 'yawDeg' | 'pitchDeg' | 'rollDeg'
>

function savePhotoRegionMemory(fileName: string | undefined, ps: PhotoSceneParams) {
  try {
    const raw = localStorage.getItem(PHOTO_REGION_MEMORY_KEY)
    const map: Record<string, SavedRegionMemory> = raw ? JSON.parse(raw) : {}
    const entry: SavedRegionMemory = {
      boxX: ps.boxX,
      boxY: ps.boxY,
      boxWidth: ps.boxWidth,
      boxHeight: ps.boxHeight,
      quadCorners: ps.quadCorners ? ps.quadCorners.map((c) => ({ x: c.x, y: c.y })) : undefined,
      yawDeg: ps.yawDeg,
      pitchDeg: ps.pitchDeg,
      rollDeg: ps.rollDeg
    }
    if (fileName) map[fileName] = entry
    map.__last__ = entry
    localStorage.setItem(PHOTO_REGION_MEMORY_KEY, JSON.stringify(map))
  } catch {
    // ignore storage quota errors
  }
}

function loadPhotoRegionMemory(fileName?: string): SavedRegionMemory | null {
  try {
    const raw = localStorage.getItem(PHOTO_REGION_MEMORY_KEY)
    if (!raw) return null
    const map: Record<string, SavedRegionMemory> = JSON.parse(raw)
    if (fileName && map[fileName]) return map[fileName]
    return null
  } catch {
    return null
  }
}

function handleUpdatePhotoScene(patch: Partial<PhotoSceneParams>) {
  Object.assign(config.photoScene, patch)
  savePhotoRegionMemory(config.photoScene.fileName, config.photoScene)
  engineRef.value?.applyConfig(cloneConfig(), false)
}

function handleUpdateTextTransform(target: 'main' | 'sub', patch: Partial<TextLayerTransform>) {
  if (target === 'main') {
    Object.assign(config.mainTextTransform, patch)
  } else {
    Object.assign(config.subTextTransform, patch)
  }
  engineRef.value?.applyConfig(cloneConfig(), false)
}

async function handleUseSampleLogoImage() {
  if (!engineRef.value) return
  const sampleUrl = createSampleLogoDataUrl()
  await engineRef.value.loadCustomLogoImage(sampleUrl)
  config.image3d.imageDataUrl = sampleUrl
  config.image3d.fileName = '示例彩色徽标.png'
  config.sourceMode = 'image-3d'
  updateCutoutPreview()
  engineRef.value.applyConfig(cloneConfig(), false)
  showToast('已载入示例彩色 Logo，可调节下方参数或上传你自己的图片')
}

async function handleUploadLogoImage(file: File) {
  if (!engineRef.value) return
  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as string)
      reader.onerror = () => reject(new Error('读取图片失败'))
      reader.readAsDataURL(file)
    })
    await engineRef.value.loadCustomLogoImage(dataUrl)
    config.sourceMode = 'image-3d'
    config.image3d.imageDataUrl = dataUrl
    config.image3d.fileName = file.name
    const isPhotoLightbox =
      (config.sceneType === 'photo-scene' || config.sceneType === 'lobby') &&
      config.image3d.faceStyle !== 'craft-only'
    if (isPhotoLightbox) {
      // 导入灯箱图时自动复位缩放为 100%，直接严丝合缝贴合已记忆的门头选区
      config.scale = 1
    }
    updateCutoutPreview()
    engineRef.value.applyConfig(cloneConfig(), false)
    showToast(
      isPhotoLightbox && config.photoScene.boxHeight
        ? `已导入灯箱图「${file.name}」，并自动贴合已记忆的门头选区`
        : `已导入「${file.name}」生成 3D 灯箱`
    )
  } catch (err) {
    showToast(err instanceof Error ? err.message : '图片转 3D 建模失败')
  }
}

function handleClearLogoImage() {
  engineRef.value?.clearCustomLogoImage()
  config.image3d.imageDataUrl = undefined
  config.image3d.fileName = undefined
  cutoutPreviewUrl.value = null
  engineRef.value?.applyConfig(cloneConfig(), false)
  showToast('已清除当前灯箱画面')
}

async function handleUploadPhotoScene(file: File) {
  if (!engineRef.value) return
  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as string)
      reader.onerror = () => reject(new Error('读取现场实拍照片失败'))
      reader.readAsDataURL(file)
    })
    const { aspectRatio } = await engineRef.value.loadCustomPhotoScene(dataUrl)
    loadedPhotoSceneUrl = dataUrl
    const keepSignageMode = config.sceneType === 'lobby'
    config.sceneType = keepSignageMode ? 'lobby' : 'photo-scene'
    config.mountMode = 'wall'
    config.photoScene.streetSceneId = undefined
    config.photoScene.photoDataUrl = dataUrl
    config.photoScene.fileName = file.name
    config.photoScene.aspectRatio = aspectRatio
    const remembered = loadPhotoRegionMemory(file.name)
    if (remembered) {
      Object.assign(config.photoScene, remembered)
      engineRef.value.applyConfig(cloneConfig(), true)
      showToast(`已导入「${file.name}」，并自动恢复上次记忆的门头选区（如需微调可点「框选招牌区」）`)
    } else {
      engineRef.value.applyConfig(cloneConfig(), true)
      photoRegionVisible.value = true
      showToast(
        keepSignageMode
          ? `已导入标识实拍图「${file.name}」，请框选标牌/标志安装区`
          : `已导入现场实拍图「${file.name}」，请框选门头招牌安装区`
      )
    }
  } catch (err) {
    showToast(err instanceof Error ? err.message : '导入现场照片失败')
  }
}

async function applyPreset(preset: SignagePreset) {
  const nextPhoto = preset.config.photoScene
    ? { ...DEFAULT_SIGNAGE_CONFIG.photoScene, ...preset.config.photoScene }
    : { ...config.photoScene }

  Object.assign(config, {
    ...DEFAULT_SIGNAGE_CONFIG,
    ...preset.config,
    mainTextTransform: { ...DEFAULT_SIGNAGE_CONFIG.mainTextTransform },
    subTextTransform: { ...DEFAULT_SIGNAGE_CONFIG.subTextTransform },
    image3d: { ...config.image3d },
    photoScene: nextPhoto,
    presetId: preset.id
  })

  if (config.sceneType === 'photo-scene' && config.photoScene.photoDataUrl && engineRef.value) {
    try {
      const ratio = await ensurePhotoSceneLoaded(config.photoScene.photoDataUrl)
      if (ratio) config.photoScene.aspectRatio = ratio
    } catch {
      // ignore
    }
  }

  engineRef.value?.applyConfig(cloneConfig(), true)
  showToast(`已切换案例：${preset.name}（${preset.tag}）`)
}

function setTimeOfDay(timeOfDay: TimeOfDay) {
  config.timeOfDay = timeOfDay
  engineRef.value?.applyConfig({ ...config }, false)
}

function togglePower() {
  config.powerOn = !config.powerOn
  engineRef.value?.applyConfig({ ...config }, false)
  showToast(config.powerOn ? '已接通 LED 标识电源' : '已关闭标识电源（可对比断电外观）')
}

function setRenderMode(mode: RenderEngineMode) {
  engineRef.value?.setRenderMode(mode)
  if (mode === 'pathtracing') {
    showToast('已开启 GPU 物理路径追踪（真实全局光照、玻璃折射与金属反弹正在逐帧收敛）')
  } else {
    showToast('已切换回 60fps 实时交互编辑模式')
  }
}

function setTargetSamples(n: number) {
  engineRef.value?.setTargetSamples(n)
}

function setFStop(f: number) {
  engineRef.value?.setCameraFStop(f)
}

function togglePtPause() {
  engineRef.value?.setPathTracingPaused(!ptStatus.paused)
}

function resetPt() {
  engineRef.value?.resetPathTracing()
}

function setCamera(angle: CameraAnglePreset) {
  engineRef.value?.setCameraAngle(angle, { ...config }, false)
}

async function handleUploadSvg(files: File[]) {
  try {
    const list: SvgLayerItem[] = [...(config.svgLayers ?? [])]
    if (list.length === 0 && config.svgContent) {
      list.push({
        id: `svg-legacy-${Date.now().toString(36)}`,
        fileName: config.svgFileName || '矢量标识.svg',
        svgContent: config.svgContent,
        scale: 1,
        offsetX: config.svgOffsetX || 0,
        offsetY: config.svgOffsetY || 0,
        visible: true
      })
    }

    let lastAddedId = config.activeSvgLayerId
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const svgContent = await file.text()
      const idx = list.length
      const id = `svg-${Date.now().toString(36)}-${i}`
      const autoOffsetY = idx === 0 ? 0 : idx % 2 === 1 ? -0.55 : 0.55
      list.push({
        id,
        fileName: file.name,
        svgContent,
        scale: idx === 0 ? 1 : 0.72,
        offsetX: 0,
        offsetY: autoOffsetY,
        visible: true
      })
      lastAddedId = id
    }

    config.sourceMode = 'svg'
    config.svgLayers = list
    config.activeSvgLayerId = lastAddedId
    config.svgContent = list[0]?.svgContent
    config.svgFileName = list.map((l) => l.fileName).join(' + ')
    if (config.sceneType === 'outdoor') {
      config.sceneType = 'storefront'
      config.mountMode = 'wall'
    }
    engineRef.value?.applyConfig(cloneConfig(), list.length === files.length)
    showToast(`已添加 ${files.length} 个 SVG 图层（共 ${list.length} 层），点击列表项可单独缩放、移动与换工艺`)
  } catch (err) {
    showToast(err instanceof Error ? err.message : 'SVG 解析失败，请确认路径已转曲')
  }
}

function handleSelectSvgLayer(id: string) {
  config.activeSvgLayerId = id
}

function handleUpdateSvgLayer(id: string, patch: Partial<SvgLayerItem>) {
  const list = config.svgLayers ?? []
  const hit = list.find((l) => l.id === id)
  if (!hit) return
  Object.assign(hit, patch)
  engineRef.value?.applyConfig(cloneConfig(), false)
}

function handleDeleteSvgLayer(id: string) {
  const next = (config.svgLayers ?? []).filter((l) => l.id !== id)
  config.svgLayers = next
  if (config.activeSvgLayerId === id) {
    config.activeSvgLayerId = next[0]?.id
  }
  config.svgContent = next[0]?.svgContent
  config.svgFileName = next.length ? next.map((l) => l.fileName).join(' + ') : undefined
  engineRef.value?.applyConfig(cloneConfig(), false)
  showToast('已删除该 SVG 图层')
}

function handleClearAllSvgLayers() {
  config.svgLayers = []
  config.activeSvgLayerId = undefined
  config.svgContent = undefined
  config.svgFileName = undefined
  config.svgOffsetX = 0
  config.svgOffsetY = 0
  config.scale = 1
  engineRef.value?.applyConfig(cloneConfig(), false)
  showToast('已清空全部 SVG 图层')
}

async function handleUploadModel(file: File) {
  if (!engineRef.value) return
  try {
    await engineRef.value.loadCustomModelFile(file)
    config.sourceMode = 'model'
    config.customModelName = file.name
    engineRef.value.applyConfig(cloneConfig(), true)
    showToast(`已加载 3D 标识模型：${file.name}`)
  } catch (err) {
    showToast(err instanceof Error ? err.message : '3D 模型加载失败')
  }
}

function openRenderStudio() {
  renderStudioVisible.value = true
}

async function handleSaveCustomStreetScene(name: string) {
  const dataUrl = config.photoScene.photoDataUrl
  if (!dataUrl) {
    showToast('请先上传一张自己的实拍门头照片')
    return
  }
  try {
    const { imageUrl, aspectRatio } = await optimizePhotoForLibrary(dataUrl)
    const id = `custom-street-${Date.now().toString(36)}`
    const preset: StreetScenePreset = {
      id,
      group: 'custom',
      name,
      category: '我的自定义',
      tag: '自定义实拍 · 已校准定位与透视',
      description: `用户上传并校准的实拍门头：${name}`,
      imageUrl,
      aspectRatio,
      boxX: config.photoScene.boxX,
      boxY: config.photoScene.boxY,
      boxWidth: config.photoScene.boxWidth,
      yawDeg: config.photoScene.yawDeg,
      pitchDeg: config.photoScene.pitchDeg,
      rollDeg: config.photoScene.rollDeg,
      nightDarken: config.photoScene.nightDarken,
      recommendedTime: config.timeOfDay,
      promptEn: `authentic real commercial storefront facade photographed on site (${name}), preserving exact storefront architecture, perspective and ambient lighting`,
      promptZh: `用户实拍商业门头实景（${name}），完整保留现场建筑材质、透视与环境光影`
    }
    await saveCustomStreetScene(preset)
    customStreetScenes.value = await listCustomStreetScenes()
    config.photoScene.streetSceneId = id
    config.photoScene.fileName = name
    showToast(`已永久保存到「真实街景门头库」：${name}（含招牌定位与透视）`)
  } catch (err) {
    showToast(err instanceof Error ? err.message : '保存到门头库失败')
  }
}

async function handleDeleteCustomStreetScene(id: string) {
  await deleteCustomStreetScene(id)
  customStreetScenes.value = await listCustomStreetScenes()
  if (config.photoScene.streetSceneId === id) {
    config.photoScene.streetSceneId = ''
  }
  showToast('已从真实街景门头库移除该自定义门头')
}

function handleClearPhotoScene() {
  if (!engineRef.value) return
  loadedPhotoSceneUrl = ''
  engineRef.value.clearCustomPhotoScene()
  config.photoScene.photoDataUrl = undefined
  config.photoScene.fileName = ''
  config.photoScene.streetSceneId = ''
  config.photoScene.aspectRatio = 16 / 9
  config.photoScene.boxX = 0.5
  config.photoScene.boxY = 0.34
  config.photoScene.boxWidth = 0.52
  config.photoScene.yawDeg = 0
  config.photoScene.pitchDeg = 0
  config.photoScene.rollDeg = 0
  engineRef.value.applyConfig(cloneConfig(), true)
  showToast('已清除当前背景图，已恢复纯净默认舞台')
}

async function handleRectifiedPhoto(dataUrl: string) {
  if (!engineRef.value) return
  try {
    const { aspectRatio } = await engineRef.value.loadCustomPhotoScene(dataUrl)
    loadedPhotoSceneUrl = dataUrl
    config.photoScene.photoDataUrl = dataUrl
    config.photoScene.aspectRatio = aspectRatio
    config.photoScene.streetSceneId = ''
    config.photoScene.boxX = 0.5
    config.photoScene.boxY = 0.34
    config.photoScene.boxWidth = 0.52
    config.photoScene.yawDeg = 0
    config.photoScene.pitchDeg = 0
    config.photoScene.rollDeg = 0
    engineRef.value.applyConfig(cloneConfig(), true)
    showToast('AI 已将斜拍门头矫正为正视空门头！3D 标识已自动正面对齐，可一键保存到门头库')
  } catch (err) {
    showToast(err instanceof Error ? err.message : '加载矫正后的门头图失败')
  }
}

function captureThumbnailDataUrl(): string | null {
  if (!engineRef.value) return null
  try {
    const canvas = engineRef.value.renderHighResCanvas(640, 360)
    return canvas.toDataURL('image/jpeg', 0.82)
  } catch {
    return null
  }
}

async function handleSaveNewScheme(name: string) {
  if (schemeBusy.value) return
  schemeBusy.value = true
  try {
    const now = Date.now()
    const snapshot = cloneConfig()
    const labels = buildSchemeSummaryLabels(snapshot)
    const scheme: SavedSignageScheme = {
      id: `scheme-${now.toString(36)}`,
      name: name.trim() || `${labels.brandLabel} · ${labels.sceneLabel}`,
      createdAt: now,
      updatedAt: now,
      thumbnailDataUrl: captureThumbnailDataUrl(),
      sourceMode: snapshot.sourceMode,
      sceneLabel: labels.sceneLabel,
      craftLabel: labels.craftLabel,
      brandLabel: labels.brandLabel,
      config: snapshot,
      camera: captureSavedCameraPose()
    }
    await saveSignageScheme(scheme)
    activeSchemeId.value = scheme.id
    await refreshSchemesList()
    showToast(`已保存方案「${scheme.name}」（含 SVG/素材与当前 3D 镜头角度）`)
  } catch (err) {
    showToast(err instanceof Error ? err.message : '保存方案失败')
  } finally {
    schemeBusy.value = false
  }
}

async function handleOverwriteActiveScheme(id: string, name: string) {
  if (schemeBusy.value) return
  schemeBusy.value = true
  try {
    const existing = await loadSavedScheme(id)
    const now = Date.now()
    const snapshot = cloneConfig()
    const labels = buildSchemeSummaryLabels(snapshot)
    const scheme: SavedSignageScheme = {
      id,
      name: name.trim() || existing?.name || `${labels.brandLabel} · ${labels.sceneLabel}`,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
      thumbnailDataUrl: captureThumbnailDataUrl(),
      sourceMode: snapshot.sourceMode,
      sceneLabel: labels.sceneLabel,
      craftLabel: labels.craftLabel,
      brandLabel: labels.brandLabel,
      config: snapshot,
      camera: captureSavedCameraPose()
    }
    await saveSignageScheme(scheme)
    activeSchemeId.value = scheme.id
    await refreshSchemesList()
    showToast(`已覆盖更新方案「${scheme.name}」`)
  } catch (err) {
    showToast(err instanceof Error ? err.message : '更新方案失败')
  } finally {
    schemeBusy.value = false
  }
}

async function handleQuickSave() {
  if (activeSchemeId.value) {
    const hit = savedSchemes.value.find((s) => s.id === activeSchemeId.value)
    if (hit) {
      await handleOverwriteActiveScheme(hit.id, hit.name)
      return
    }
  }
  const labels = buildSchemeSummaryLabels(config)
  await handleSaveNewScheme(`${labels.brandLabel} · ${labels.sceneLabel}`)
}

async function handleLoadScheme(id: string) {
  if (schemeBusy.value) return
  schemeBusy.value = true
  try {
    const scheme = await loadSavedScheme(id)
    if (!scheme) {
      showToast('未找到该方案，可能已被删除')
      return
    }
    await hydrateConfigAndCamera(scheme.config, scheme.camera)
    activeSchemeId.value = scheme.id
    schemeModalVisible.value = false
    scheduleAutoDraftSave()
    showToast(`已调用方案「${scheme.name}」${scheme.camera ? '（含精确 3D 视角）' : ''}`)
  } catch (err) {
    showToast(err instanceof Error ? err.message : '调用方案失败')
  } finally {
    schemeBusy.value = false
  }
}

async function handleDeleteScheme(id: string) {
  await deleteSavedScheme(id)
  if (activeSchemeId.value === id) activeSchemeId.value = null
  await refreshSchemesList()
  showToast('已删除该保存方案')
}

async function handleExportScheme(id: string) {
  const scheme = await loadSavedScheme(id)
  if (!scheme) return
  exportSchemeToJsonFile(scheme)
  showToast(`已导出方案工程文件：${scheme.name}.signage.json`)
}

async function handleImportSchemeFile(file: File) {
  if (schemeBusy.value) return
  schemeBusy.value = true
  try {
    const scheme = await parseImportedSchemeFile(file)
    await saveSignageScheme(scheme)
    await refreshSchemesList()
    await hydrateConfigAndCamera(scheme.config, scheme.camera)
    activeSchemeId.value = scheme.id
    schemeModalVisible.value = false
    scheduleAutoDraftSave()
    showToast(`已导入并载入方案「${scheme.name}」`)
  } catch (err) {
    showToast(err instanceof Error ? err.message : '导入方案文件失败')
  } finally {
    schemeBusy.value = false
  }
}
</script>

<template>
  <div class="signage-app">
    <div ref="stageRef" class="webgl-canvas"></div>

    <!-- 顶部悬浮工具栏 -->
    <header class="top-bar">
      <div class="brand glass">
        <div class="brand-badge">
          <Sparkles :size="15" />
        </div>
        <div class="brand-info">
          <strong>SIGNAGE 3D</strong>
          <span>物理光追广告标识实景平台</span>
        </div>
      </div>

      <!-- 核心双模式引擎 + 日夜对比与电源开关 -->
      <div class="center-bar glass">
        <button
          class="pill-btn"
          :class="{ active: ptStatus.mode === 'realtime' }"
          @click="setRenderMode('realtime')"
          title="60fps 流畅实时交互编辑"
        >
          <Zap :size="13" />
          <span>实时编辑</span>
        </button>
        <button
          class="pill-btn pt-btn"
          :class="{ active: ptStatus.mode === 'pathtracing' }"
          @click="setRenderMode('pathtracing')"
          title="开启浏览器 GPU 物理路径追踪（真实全局光照 GI）"
        >
          <Cpu :size="13" />
          <span>物理光追</span>
        </button>

        <div class="divider"></div>

        <button
          class="pill-btn"
          :class="{ active: config.timeOfDay === 'day' }"
          @click="setTimeOfDay('day')"
        >
          <Sun :size="14" />
          <span>日间</span>
        </button>
        <button
          class="pill-btn"
          :class="{ active: config.timeOfDay === 'dusk' }"
          @click="setTimeOfDay('dusk')"
        >
          <Sunset :size="14" />
          <span>黄昏</span>
        </button>
        <button
          class="pill-btn"
          :class="{ active: config.timeOfDay === 'night' }"
          @click="setTimeOfDay('night')"
        >
          <Moon :size="14" />
          <span>夜景</span>
        </button>

        <div class="divider"></div>

        <button
          class="pill-btn"
          :class="{ 'power-on': config.powerOn }"
          @click="togglePower"
          title="切换标识通电开灯 / 断电关灯"
        >
          <Power :size="14" />
          <span>{{ config.powerOn ? '开灯' : '关灯' }}</span>
        </button>
      </div>

      <!-- 视角与出图 -->
      <div class="right-actions">
        <div class="camera-group glass">
          <button class="cam-btn" @click="setCamera('perspective')" title="斜侧商业透视">
            <Eye :size="13" /><span>透视</span>
          </button>
          <button class="cam-btn" @click="setCamera('front')" title="正面平视">正视</button>
          <button class="cam-btn" @click="setCamera('closeup')" title="近景看工艺细节">特写</button>
        </div>

        <button
          class="pill-btn save-btn"
          :disabled="schemeBusy"
          @click="handleQuickSave"
          title="一键保存当前 SVG/文案、门头实景与 3D 镜头角度"
        >
          <Save :size="14" />
          <span>保存</span>
        </button>

        <button
          class="pill-btn"
          @click="schemeModalVisible = true"
          title="打开已保存方案库，随时调用或导入导出"
        >
          <FolderOpen :size="14" />
          <span>方案库{{ savedSchemes.length ? ` (${savedSchemes.length})` : '' }}</span>
        </button>

        <button
          class="pill-btn video-rec-btn"
          @click="videoRecorderVisible = true"
          title="一键自动平滑运镜、日夜亮灯渐变并导出 60fps 高清视频素材"
        >
          <Video :size="14" />
          <span>自动运镜录制</span>
        </button>

        <button class="pill-btn ai-btn" @click="aiRenderVisible = true" title="自动生成提示词并调用 AI 实景重绘">
          <Wand2 :size="14" />
          <span>AI 实景渲染</span>
        </button>

        <button class="pill-btn primary" @click="openRenderStudio">
          <Camera :size="14" />
          <span>渲染套图</span>
        </button>

        <button
          class="pill-btn"
          :class="{ active: panelOpen }"
          @click="panelOpen = !panelOpen"
          title="展开 / 收起工艺面板"
        >
          <SlidersHorizontal :size="14" />
          <span>{{ panelOpen ? '收起' : '定制' }}</span>
        </button>
      </div>
    </header>

    <!-- 物理光线追踪实时采样与景深控制 HUD -->
    <Transition name="fade-toast">
      <div v-if="ptStatus.mode === 'pathtracing'" class="pt-hud glass">
        <div class="pt-left">
          <span
            class="pulse-dot"
            :class="{ done: ptStatus.samples >= ptStatus.targetSamples || ptStatus.paused }"
          ></span>
          <span class="pt-label">
            {{
              ptStatus.isBuildingBvh
                ? '正在构建 BVH 光追加速结构...'
                : ptStatus.samples >= ptStatus.targetSamples
                  ? `光追收敛完成 · ${ptStatus.samples} SPP`
                  : `GPU PATH TRACING · ${ptStatus.samples} / ${ptStatus.targetSamples} SPP`
            }}
          </span>
          <div class="pt-mini-track">
            <div class="pt-mini-fill" :style="{ width: `${ptProgress}%` }"></div>
          </div>
        </div>

        <div class="pt-controls">
          <div class="pt-group">
            <span>目标采样</span>
            <button
              v-for="s in [64, 128, 256]"
              :key="s"
              :class="{ active: ptStatus.targetSamples === s }"
              @click="setTargetSamples(s)"
            >
              {{ s }}
            </button>
          </div>

          <div class="pt-group">
            <span>景深光圈</span>
            <button :class="{ active: ptStatus.fStop >= 12 }" @click="setFStop(16)">f/16</button>
            <button :class="{ active: ptStatus.fStop === 4 }" @click="setFStop(4)">f/4</button>
            <button :class="{ active: ptStatus.fStop <= 2 }" @click="setFStop(1.8)">f/1.8</button>
          </div>

          <button class="pt-icon-btn" @click="togglePtPause" :title="ptStatus.paused ? '继续采样' : '暂停采样'">
            <Play v-if="ptStatus.paused" :size="13" />
            <Pause v-else :size="13" />
          </button>
          <button class="pt-icon-btn" @click="resetPt" title="重新累积采样">
            <RotateCcw :size="13" />
          </button>
        </div>
      </div>
    </Transition>

    <!-- 左下角行业经典案例快捷切换 -->
    <section class="preset-dock">
      <div class="dock-label">行业实景案例</div>
      <div class="preset-list">
        <button
          v-for="preset in SIGNAGE_PRESETS"
          :key="preset.id"
          class="preset-card glass"
          :class="{ active: config.presetId === preset.id }"
          @click="applyPreset(preset)"
        >
          <div class="preset-top">
            <span class="preset-name">{{ preset.name }}</span>
            <span class="preset-tag">{{ preset.tag }}</span>
          </div>
          <p class="preset-desc">{{ preset.description }}</p>
        </button>
      </div>
    </section>

    <!-- 右侧工艺定制面板 -->
    <Transition name="panel-slide">
      <ControlPanel
        v-if="panelOpen"
        :config="config"
        :cutout-preview-url="cutoutPreviewUrl"
        :custom-street-scenes="customStreetScenes"
        @update="handleUpdate"
        @update-image3d="handleUpdateImage3d"
        @update-photo-scene="handleUpdatePhotoScene"
        @update-text-transform="handleUpdateTextTransform"
        @upload-logo-image="handleUploadLogoImage"
        @clear-logo-image="handleClearLogoImage"
        @use-sample-logo-image="handleUseSampleLogoImage"
        @upload-photo-scene="handleUploadPhotoScene"
        @select-street-scene="handleSelectStreetScene"
        @save-custom-street-scene="handleSaveCustomStreetScene"
        @delete-custom-street-scene="handleDeleteCustomStreetScene"
        @clear-photo-scene="handleClearPhotoScene"
        @select-signage-scene="handleSelectSignageScene"
        @open-photo-region="photoRegionVisible = true"
        @upload-svg="handleUploadSvg"
        @select-svg-layer="handleSelectSvgLayer"
        @update-svg-layer="handleUpdateSvgLayer"
        @delete-svg-layer="handleDeleteSvgLayer"
        @clear-all-svg-layers="handleClearAllSvgLayers"
        @upload-model="handleUploadModel"
      />
    </Transition>

    <!-- 现场实拍照片交互式框选招牌区弹窗 -->
    <PhotoRegionModal
      :visible="photoRegionVisible"
      :photo-url="config.photoScene.photoDataUrl ?? null"
      :params="config.photoScene"
      @close="photoRegionVisible = false"
      @apply="handleUpdatePhotoScene"
      @rectified-photo="handleRectifiedPhoto"
    />

    <!-- 实景效果图渲染中心弹窗 -->
    <RenderStudioModal
      :visible="renderStudioVisible"
      :engine="engineRef"
      :config="config"
      @close="renderStudioVisible = false"
      @notify="showToast"
    />

    <!-- AI 自动提示词与实景重绘工坊 -->
    <AiRenderModal
      :visible="aiRenderVisible"
      :engine="engineRef"
      :config="config"
      @close="aiRenderVisible = false"
      @notify="showToast"
    />

    <!-- 60fps 电影级自动运镜高清视频录制工坊 -->
    <VideoRecorderModal
      :visible="videoRecorderVisible"
      :engine="engineRef"
      :config="config"
      @close="videoRecorderVisible = false"
      @notify="showToast"
    />

    <!-- 方案保存与随时调用管理库 -->
    <SchemeManagerModal
      :visible="schemeModalVisible"
      :schemes="savedSchemes"
      :active-scheme-id="activeSchemeId"
      :config="config"
      :busy="schemeBusy"
      @close="schemeModalVisible = false"
      @save-new="handleSaveNewScheme"
      @overwrite-active="handleOverwriteActiveScheme"
      @load="handleLoadScheme"
      @delete="handleDeleteScheme"
      @export="handleExportScheme"
      @import-file="handleImportSchemeFile"
    />

    <!-- 提示气泡 -->
    <Transition name="fade-toast">
      <div v-if="toastMessage" class="toast glass">{{ toastMessage }}</div>
    </Transition>
  </div>
</template>

<style scoped>
.signage-app {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.webgl-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.top-bar {
  position: fixed;
  top: 14px;
  left: 16px;
  right: 16px;
  z-index: 25;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  pointer-events: none;
}

.brand,
.center-bar,
.right-actions {
  pointer-events: auto;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 14px 6px 8px;
  border-radius: 999px;
}

.brand-badge {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--accent-soft);
  color: var(--accent);
  display: grid;
  place-items: center;
}

.brand-info {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
}

.brand-info strong {
  font-size: 13px;
  letter-spacing: 0.12em;
}

.brand-info span {
  font-size: 10.5px;
  color: var(--text-muted);
}

.center-bar {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 6px;
  border-radius: 999px;
}

.center-bar .pill-btn {
  height: 30px;
  padding: 0 10px;
  background: transparent;
  border-color: transparent;
  box-shadow: none;
}

.center-bar .pill-btn.active {
  background: var(--accent-soft);
  border-color: var(--accent);
}

.center-bar .pill-btn.pt-btn.active {
  background: rgba(56, 189, 248, 0.16);
  border-color: #38bdf8;
  color: #7dd3fc;
}

.center-bar .pill-btn.power-on {
  background: rgba(74, 222, 128, 0.14);
  border-color: rgba(74, 222, 128, 0.55);
}

.divider {
  width: 1px;
  height: 18px;
  background: var(--border);
  margin: 0 3px;
}

.right-actions {
  display: flex;
  align-items: center;
  gap: 7px;
}

.save-btn {
  border-color: rgba(74, 222, 128, 0.5);
  background: rgba(74, 222, 128, 0.14);
  color: #bbf7d0;
}

.save-btn:hover {
  border-color: #4ade80;
  filter: brightness(1.08);
}

.video-rec-btn {
  border-color: rgba(251, 113, 133, 0.58);
  background: linear-gradient(135deg, rgba(225, 29, 72, 0.26), rgba(217, 119, 6, 0.22));
  color: #ffe4e6;
}

.video-rec-btn:hover {
  border-color: #fda4af;
  filter: brightness(1.1);
}

.ai-btn {
  border-color: rgba(192, 132, 252, 0.55);
  background: linear-gradient(135deg, rgba(168, 85, 247, 0.24), rgba(240, 185, 91, 0.2));
  color: #f3e8ff;
}

.ai-btn:hover {
  border-color: #d8b4fe;
  filter: brightness(1.1);
}

.camera-group {
  display: flex;
  align-items: center;
  padding: 3px;
  border-radius: 999px;
  gap: 2px;
}

.cam-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 9px;
  border-radius: 999px;
  border: none;
  background: transparent;
  color: var(--text-sub);
  font-size: 12px;
  cursor: pointer;
}

.cam-btn:hover {
  background: rgba(255, 255, 255, 0.09);
  color: var(--text-main);
}

/* 光追状态监视条 */
.pt-hud {
  position: fixed;
  top: 66px;
  left: 16px;
  z-index: 22;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 7px 14px;
  border-radius: 14px;
  border-color: rgba(56, 189, 248, 0.35);
}

.pt-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pulse-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #38bdf8;
  box-shadow: 0 0 10px #38bdf8;
  animation: pulse 1.2s ease-in-out infinite;
}

.pulse-dot.done {
  background: #4ade80;
  box-shadow: 0 0 8px #4ade80;
  animation: none;
}

@keyframes pulse {
  0%,
  100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.45;
    transform: scale(0.85);
  }
}

.pt-label {
  font-size: 11.5px;
  font-weight: 600;
  font-family: ui-monospace, 'Segoe UI', monospace;
  color: #bae6fd;
  white-space: nowrap;
}

.pt-mini-track {
  width: 72px;
  height: 4px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  overflow: hidden;
}

.pt-mini-fill {
  height: 100%;
  background: linear-gradient(90deg, #38bdf8, #4ade80);
  transition: width 0.2s ease;
}

.pt-controls {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-left: 10px;
  border-left: 1px solid var(--border);
}

.pt-group {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--text-muted);
}

.pt-group button {
  height: 22px;
  padding: 0 7px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text-sub);
  font-size: 11px;
  cursor: pointer;
}

.pt-group button.active {
  border-color: #38bdf8;
  background: rgba(56, 189, 248, 0.16);
  color: #bae6fd;
}

.pt-icon-btn {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text-sub);
  display: grid;
  place-items: center;
  cursor: pointer;
}

.pt-icon-btn:hover {
  color: var(--text-main);
  border-color: var(--border-hover);
}

.preset-dock {
  position: fixed;
  left: 18px;
  bottom: 18px;
  z-index: 18;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: calc(100vw - 400px);
}

.dock-label {
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.08em;
  color: var(--text-sub);
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.7);
  padding-left: 4px;
}

.preset-list {
  display: flex;
  gap: 10px;
  overflow-x: auto;
  padding-bottom: 2px;
}

.preset-card {
  width: 192px;
  flex-shrink: 0;
  padding: 10px 12px;
  border-radius: 14px;
  text-align: left;
  cursor: pointer;
  transition: all 0.2s ease;
}

.preset-card:hover {
  border-color: var(--border-hover);
  transform: translateY(-2px);
}

.preset-card.active {
  border-color: var(--accent);
  background: rgba(25, 22, 16, 0.86);
}

.preset-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.preset-name {
  font-size: 12.5px;
  font-weight: 650;
  color: var(--text-main);
}

.preset-tag {
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 6px;
  background: var(--accent-soft);
  color: var(--accent);
  white-space: nowrap;
}

.preset-desc {
  margin-top: 5px;
  font-size: 11px;
  line-height: 1.45;
  color: var(--text-muted);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.toast {
  position: fixed;
  top: 114px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 40;
  padding: 9px 18px;
  border-radius: 999px;
  font-size: 12.5px;
  color: var(--text-main);
}

.panel-slide-enter-active,
.panel-slide-leave-active {
  transition: all 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.panel-slide-enter-from,
.panel-slide-leave-to {
  opacity: 0;
  transform: translateX(24px);
}

.fade-toast-enter-active,
.fade-toast-leave-active {
  transition: opacity 0.22s ease, transform 0.22s ease;
}

.fade-toast-enter-from,
.fade-toast-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

@media (max-width: 1180px) {
  .brand-info span,
  .camera-group {
    display: none;
  }
  .preset-dock {
    max-width: calc(100vw - 36px);
  }
}
</style>
