<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref } from 'vue'
import {
  Type,
  ImagePlus,
  FileCode2,
  Landmark,
  Box,
  Upload,
  Sliders,
  Building2,
  Sparkles,
  Crop,
  Camera,
  Minus,
  Plus,
  RotateCcw,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Check,
  BookmarkPlus,
  Trash2,
  Eye,
  EyeOff
} from 'lucide-vue-next'
import type {
  Image3DParams,
  ImageFaceStyle,
  MountMode,
  PhotoSceneParams,
  SceneEnvironmentType,
  ShellFinishType,
  SignageConfig,
  SignageCraftType,
  SignageModelPresetId,
  SignageSourceMode,
  StorefrontStyleType,
  SvgLayerItem,
  TextLayerTransform,
  WallMaterialType
} from '../types/signage'
import { STOREFRONT_STYLES } from '../three/StorefrontPresets'
import {
  SIGNAGE_SCENE_GROUPS,
  SIGNAGE_SCENE_PRESETS,
  type SignageSceneGroupId,
  type SignageScenePreset
} from '../three/SignageSceneCatalog'
import { SIGNAGE_MODEL_PRESETS, getSignageModelPresetById } from '../three/SignageModels'
import {
  STREET_SCENE_GROUPS,
  STREET_SCENE_PRESETS,
  type StreetSceneGroupId,
  type StreetScenePreset
} from '../three/StreetSceneCatalog'
import {
  SIGNAGE_FONTS,
  SIGNAGE_FONT_GROUPS,
  type SignageFontGroupId,
  type SignageFontOption
} from '../three/FontCatalog'

const props = defineProps<{
  config: SignageConfig
  cutoutPreviewUrl: string | null
  customStreetScenes: StreetScenePreset[]
}>()

const emit = defineEmits<{
  (e: 'update', patch: Partial<SignageConfig>): void
  (e: 'update-image3d', patch: Partial<Image3DParams>): void
  (e: 'update-photo-scene', patch: Partial<PhotoSceneParams>): void
  (e: 'update-text-transform', target: 'main' | 'sub', patch: Partial<TextLayerTransform>): void
  (e: 'upload-logo-image', file: File): void
  (e: 'clear-logo-image'): void
  (e: 'use-sample-logo-image'): void
  (e: 'upload-photo-scene', file: File): void
  (e: 'select-street-scene', preset: StreetScenePreset): void
  (e: 'save-custom-street-scene', name: string): void
  (e: 'delete-custom-street-scene', id: string): void
  (e: 'clear-photo-scene'): void
  (e: 'select-signage-scene', preset: SignageScenePreset): void
  (e: 'open-photo-region'): void
  (e: 'upload-svg', files: File[]): void
  (e: 'select-svg-layer', id: string): void
  (e: 'update-svg-layer', id: string, patch: Partial<SvgLayerItem>): void
  (e: 'delete-svg-layer', id: string): void
  (e: 'clear-all-svg-layers'): void
  (e: 'upload-model', file: File): void
}>()

const logoImgInputRef = ref<HTMLInputElement | null>(null)
const photoSceneInputRef = ref<HTMLInputElement | null>(null)
const svgInputRef = ref<HTMLInputElement | null>(null)
const modelInputRef = ref<HTMLInputElement | null>(null)

const SOURCE_MODES: Array<{ id: SignageSourceMode; label: string }> = [
  { id: 'text', label: '发光字' },
  { id: 'image-3d', label: '灯箱' },
  { id: 'svg', label: 'SVG' },
  { id: 'pylon', label: '堡垒' },
  { id: 'model', label: '3D模型' }
]

const CRAFT_OPTIONS: Array<{ id: SignageCraftType; label: string; desc: string }> = [
  { id: 'back-lit', label: '背发光字', desc: '不锈钢壳 · 墙面光晕' },
  { id: 'front-lit', label: '正面无边字', desc: '树脂/亚克力正面亮' },
  { id: 'trim-lit', label: '包边发光字', desc: '金属包边 · 经典正面亮' },
  { id: 'blister-lit', label: '吸塑发光字', desc: '高鼓面亚克力 · 立体透光' },
  { id: 'mini-lit', label: '迷你双面字', desc: '斜边精雕 · 正背双亮' },
  { id: 'neon', label: '柔性霓虹灯', desc: '亚克力背板 · 立体灯管' },
  { id: 'pvc-letter', label: 'PVC字', desc: '雪弗板雕刻 · 哑光不发光' },
  { id: 'crystal-letter', label: '水晶字', desc: '透明水晶底 · 高光贴面' },
  { id: 'metal-solid', label: '精工金属字', desc: '实心拉丝 · 不发光' }
]

const SHELL_FINISHES: Array<{ id: ShellFinishType; label: string; swatch: string }> = [
  { id: 'brushed-gold', label: '香槟金', swatch: 'linear-gradient(135deg,#f3d492,#b88c3d)' },
  { id: 'brushed-steel', label: '不锈钢', swatch: 'linear-gradient(135deg,#f0f4f8,#9aa5b4)' },
  { id: 'black-titanium', label: '黑钛金', swatch: 'linear-gradient(135deg,#434854,#14171e)' },
  { id: 'rose-gold', label: '玫瑰金', swatch: 'linear-gradient(135deg,#f3baa5,#b26853)' },
  { id: 'matte-white', label: '烤漆白', swatch: '#f3f4f6' },
  { id: 'matte-black', label: '哑光黑', swatch: '#1c1e24' }
]

const LED_PRESETS = [
  { label: '3000K 暖白', color: '#ffd28a' },
  { label: '6000K 正白', color: '#f2f7ff' },
  { label: '冰川蓝', color: '#7be3ff' },
  { label: '琥珀金', color: '#ffae38' },
  { label: '赛博粉', color: '#ff4fa3' },
  { label: '翡翠绿', color: '#47f5a3' }
]

const SCENE_OPTIONS: Array<{ id: SceneEnvironmentType; label: string }> = [
  { id: 'photo-scene', label: '真实街景' },
  { id: 'storefront', label: '3D门头' },
  { id: 'lobby', label: '标识场景' },
  { id: 'outdoor', label: '户外广场' }
]

const WALL_OPTIONS: Array<{ id: WallMaterialType; label: string }> = [
  { id: 'dark-slate', label: '深灰岩板' },
  { id: 'brushed-black-alu', label: '黑钛铝板' },
  { id: 'warm-marble', label: '暖白大理石' },
  { id: 'wood-slat', label: '胡桃木格栅' },
  { id: 'concrete', label: '清水混凝土' }
]

function patch(p: Partial<SignageConfig>) {
  emit('update', p)
}

function patchImg(p: Partial<Image3DParams>) {
  emit('update-image3d', p)
}

function patchPhoto(p: Partial<PhotoSceneParams>) {
  emit('update-photo-scene', p)
}

function patchTextTransform(target: 'main' | 'sub', p: Partial<TextLayerTransform>) {
  emit('update-text-transform', target, p)
}

function getLayerTransform(target: 'main' | 'sub'): TextLayerTransform {
  return target === 'main' ? props.config.mainTextTransform : props.config.subTextTransform
}

// 独立文字图层对数无极缩放：20% ~ 500%（100% 居中）
function layerScaleToSlider(scale: number): number {
  const s = Math.max(0.05, scale || 1)
  const minLog = Math.log10(0.2)
  const maxLog = Math.log10(5.0)
  return Math.max(0, Math.min(1, (Math.log10(s) - minLog) / (maxLog - minLog)))
}

function sliderToLayerScale(t: number): number {
  const minLog = Math.log10(0.2)
  const maxLog = Math.log10(5.0)
  return Number(Math.pow(10, minLog + t * (maxLog - minLog)).toFixed(4))
}

function onLayerScaleSlider(target: 'main' | 'sub', e: Event) {
  const t = Number((e.target as HTMLInputElement).value)
  patchTextTransform(target, { scale: sliderToLayerScale(t) })
}

function onLayerScalePercent(target: 'main' | 'sub', e: Event) {
  const val = Number((e.target as HTMLInputElement).value)
  if (Number.isFinite(val) && val > 0) {
    patchTextTransform(target, { scale: Math.max(0.05, Number((val / 100).toFixed(4))) })
  }
}

function stepLayerScale(target: 'main' | 'sub', dir: 1 | -1) {
  const cur = getLayerTransform(target).scale || 1
  const next = Math.max(0.05, cur * (dir > 0 ? 1.06 : 1 / 1.06))
  patchTextTransform(target, { scale: Number(next.toFixed(4)) })
}

function nudgeLayerOffset(target: 'main' | 'sub', axis: 'offsetX' | 'offsetY', delta: number) {
  const cur = getLayerTransform(target)[axis] || 0
  patchTextTransform(target, { [axis]: Number((cur + delta).toFixed(2)) })
}

function resetLayerTransform(target: 'main' | 'sub') {
  patchTextTransform(target, {
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    letterSpacing: target === 'main' ? 0 : 0.13
  })
}

function getLayerLetterSpacing(target: 'main' | 'sub'): number {
  const val = getLayerTransform(target).letterSpacing
  return typeof val === 'number' && Number.isFinite(val) ? val : target === 'main' ? 0 : 0.13
}

function nudgeLayerLetterSpacing(target: 'main' | 'sub', delta: number) {
  const cur = getLayerLetterSpacing(target)
  const next = Math.max(-0.12, Math.min(0.8, Number((cur + delta).toFixed(2))))
  patchTextTransform(target, { letterSpacing: next })
}

function handleLogoImageSelect(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) emit('upload-logo-image', file)
  input.value = ''
}

function handlePhotoSceneSelect(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) emit('upload-photo-scene', file)
  input.value = ''
}

function handleSvgSelect(e: Event) {
  const input = e.target as HTMLInputElement
  const files = input.files ? Array.from(input.files) : []
  if (files.length > 0) emit('upload-svg', files)
  input.value = ''
}

const activeSvgLayer = computed<SvgLayerItem | null>(() => {
  const list = props.config.svgLayers ?? []
  if (!list.length) return null
  return list.find((l) => l.id === props.config.activeSvgLayerId) ?? list[0]
})

const isPerSvgCraftMode = computed(
  () => props.config.sourceMode === 'svg' && Boolean(activeSvgLayer.value)
)

const effectiveCraft = computed(
  () => (isPerSvgCraftMode.value ? activeSvgLayer.value?.craft : undefined) ?? props.config.craft
)
const effectiveShellFinish = computed(
  () =>
    (isPerSvgCraftMode.value ? activeSvgLayer.value?.shellFinish : undefined) ??
    props.config.shellFinish
)
const effectiveLedColor = computed(
  () =>
    (isPerSvgCraftMode.value ? activeSvgLayer.value?.ledColor : undefined) ?? props.config.ledColor
)
const effectiveLedIntensity = computed(
  () =>
    (isPerSvgCraftMode.value ? activeSvgLayer.value?.ledIntensity : undefined) ??
    props.config.ledIntensity
)
const effectiveDepthCm = computed(
  () =>
    (isPerSvgCraftMode.value ? activeSvgLayer.value?.depthCm : undefined) ?? props.config.depthCm
)
const effectiveStandoffCm = computed(
  () =>
    (isPerSvgCraftMode.value ? activeSvgLayer.value?.standoffCm : undefined) ??
    props.config.standoffCm
)

function patchCraftParam(
  p: Partial<
    Pick<
      SignageConfig,
      'craft' | 'shellFinish' | 'ledColor' | 'ledIntensity' | 'depthCm' | 'standoffCm'
    >
  >
) {
  if (isPerSvgCraftMode.value && activeSvgLayer.value) {
    emit('update-svg-layer', activeSvgLayer.value.id, p)
  } else {
    patch(p)
  }
}

function stepSvgLayerScale(layer: SvgLayerItem, dir: 1 | -1) {
  const cur = layer.scale || 1
  const next = Math.max(0.05, Number((cur * (dir > 0 ? 1.06 : 1 / 1.06)).toFixed(4)))
  emit('update-svg-layer', layer.id, { scale: next })
}

function onSvgLayerScaleSlider(layer: SvgLayerItem, e: Event) {
  const t = Number((e.target as HTMLInputElement).value)
  emit('update-svg-layer', layer.id, { scale: sliderToLayerScale(t) })
}

function onSvgLayerScalePercent(layer: SvgLayerItem, e: Event) {
  const val = Number((e.target as HTMLInputElement).value)
  if (Number.isFinite(val) && val > 0) {
    emit('update-svg-layer', layer.id, { scale: Math.max(0.05, Number((val / 100).toFixed(4))) })
  }
}

function handleModelSelect(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) emit('upload-model', file)
  input.value = ''
}

function selectSourceMode(mode: SignageSourceMode) {
  if (mode === 'pylon') {
    patch({ sourceMode: 'pylon', mountMode: 'ground', sceneType: 'outdoor' })
  } else if (mode === 'image-3d') {
    patch({
      sourceMode: 'image-3d',
      mountMode: props.config.sceneType === 'outdoor' ? 'ground' : 'wall'
    })
    if (!props.config.image3d.imageDataUrl) {
      emit('use-sample-logo-image')
    }
  } else if (mode === 'text') {
    patch({
      sourceMode: 'text',
      mountMode: props.config.sceneType === 'outdoor' ? 'ground' : 'wall'
    })
  } else {
    patch({ sourceMode: mode })
  }
}

function selectScene(sceneType: SceneEnvironmentType) {
  const mountMode: MountMode =
    sceneType === 'outdoor' || props.config.sourceMode === 'pylon' ? 'ground' : 'wall'
  patch({ sceneType, mountMode })
}

function setFaceStyle(faceStyle: ImageFaceStyle) {
  patchImg({ faceStyle })
}

function selectStorefrontStyle(storefrontStyle: StorefrontStyleType) {
  patch({ storefrontStyle })
}

function selectSignageModel(modelId: SignageModelPresetId) {
  const model = getSignageModelPresetById(modelId)
  patch({ signageModel: modelId })
  if (model.defaultPlacement) {
    patchPhoto({
      boxX: model.defaultPlacement.boxX,
      boxY: model.defaultPlacement.boxY,
      boxWidth: model.defaultPlacement.boxWidth,
      yawDeg: model.defaultPlacement.yawDeg,
      pitchDeg: model.defaultPlacement.pitchDeg,
      rollDeg: 0
    })
  } else {
    // 切回纯标识上墙时恢复当前实景的默认招牌区定位
    const scene = activeSignageScene.value
    patchPhoto({
      boxX: scene.boxX,
      boxY: scene.boxY,
      boxWidth: scene.boxWidth,
      yawDeg: scene.yawDeg,
      pitchDeg: scene.pitchDeg,
      rollDeg: scene.rollDeg
    })
  }
}

// 标识整体比例无极缩放：对数滑块（10% ~ 1000%，100% 居正中）+ 长按无上限连续缩放 + 手动输入任意百分比
const scaleSliderValue = computed(() => {
  const s = Math.max(0.01, props.config.scale || 1)
  const t = (Math.log10(s) + 1) / 2 // 0.1 -> 0, 1.0 -> 0.5, 10.0 -> 1
  return Math.max(0, Math.min(1, t))
})

const scalePercentText = computed(() => {
  const pct = (props.config.scale || 1) * 100
  return pct < 10 ? pct.toFixed(1) : String(Math.round(pct))
})

function onScaleSliderInput(e: Event) {
  const t = Number((e.target as HTMLInputElement).value)
  const raw = Math.pow(10, t * 2 - 1)
  patch({ scale: Number(raw.toFixed(4)) })
}

function onScalePercentInput(e: Event) {
  const val = Number((e.target as HTMLInputElement).value)
  if (Number.isFinite(val) && val > 0) {
    patch({ scale: Math.max(0.01, Number((val / 100).toFixed(4))) })
  }
}

function onScaleWheel(e: WheelEvent) {
  e.preventDefault()
  const factor = e.deltaY < 0 ? 1.04 : 1 / 1.04
  const next = Math.max(0.01, (props.config.scale || 1) * factor)
  patch({ scale: Number(next.toFixed(4)) })
}

let holdRaf: number | null = null
let holdLastTs = 0

function stopContinuousScale() {
  if (holdRaf !== null) {
    cancelAnimationFrame(holdRaf)
    holdRaf = null
  }
}

function startContinuousScale(direction: 1 | -1) {
  stopContinuousScale()
  // 单击立即微调 4%
  const immediate = Math.max(0.01, (props.config.scale || 1) * (direction > 0 ? 1.04 : 1 / 1.04))
  patch({ scale: Number(immediate.toFixed(4)) })

  holdLastTs = performance.now() + 220 // 短按后 220ms 进入丝滑连续无极缩放
  const tick = (now: number) => {
    if (now > holdLastTs) {
      const dt = Math.min(0.05, (now - holdLastTs) / 1000)
      holdLastTs = now
      // 每秒平滑缩放约 2.1 倍，完全无上限/无卡顿
      const factor = Math.pow(2.1, direction * dt)
      const next = Math.max(0.01, (props.config.scale || 1) * factor)
      patch({ scale: Number(next.toFixed(4)) })
    }
    holdRaf = requestAnimationFrame(tick)
  }
  holdRaf = requestAnimationFrame(tick)
}

// 真实街景 / 标识实景 统一可视化下拉菜单状态、业态分组与关键词检索
const streetDropdownOpen = ref(false)
const activeStreetGroup = ref<StreetSceneGroupId>('all')
const activeSignageGroup = ref<SignageSceneGroupId>('all')
const streetSearchQuery = ref('')

const isSignagePhotoMode = computed(() => props.config.sceneType === 'lobby')
const isPhotoBasedScene = computed(
  () => props.config.sceneType === 'photo-scene' || props.config.sceneType === 'lobby'
)

const allStreetPresets = computed<StreetScenePreset[]>(() => [
  ...props.customStreetScenes,
  ...STREET_SCENE_PRESETS
])

const activeStreetScene = computed(
  () =>
    allStreetPresets.value.find((s) => s.id === props.config.photoScene.streetSceneId) ??
    STREET_SCENE_PRESETS[0]
)

const activeSignageScene = computed(
  () =>
    SIGNAGE_SCENE_PRESETS.find((s) => s.id === props.config.photoScene.streetSceneId) ??
    SIGNAGE_SCENE_PRESETS.find((s) => s.id === props.config.signageSceneStyle) ??
    SIGNAGE_SCENE_PRESETS[0]
)

const currentPhotoPresets = computed(() =>
  isSignagePhotoMode.value ? SIGNAGE_SCENE_PRESETS : allStreetPresets.value
)

const saveStreetOpen = ref(false)
const customStreetName = ref('')

function openSaveStreetBox() {
  const raw = props.config.photoScene.fileName || ''
  const cleaned = raw.replace(/\.[^.]+$/, '').trim()
  customStreetName.value = cleaned || '我的实拍门头'
  saveStreetOpen.value = true
}

function confirmSaveCustomStreet() {
  const name = customStreetName.value.trim() || '我的实拍门头'
  emit('save-custom-street-scene', name)
  saveStreetOpen.value = false
}

const currentPhotoGroups = computed(() =>
  isSignagePhotoMode.value ? SIGNAGE_SCENE_GROUPS : STREET_SCENE_GROUPS
)

const activePhotoGroupId = computed(() =>
  isSignagePhotoMode.value ? activeSignageGroup.value : activeStreetGroup.value
)

function setActivePhotoGroup(id: string) {
  if (isSignagePhotoMode.value) {
    activeSignageGroup.value = id as SignageSceneGroupId
  } else {
    activeStreetGroup.value = id as StreetSceneGroupId
  }
}

const activePhotoScenePreset = computed(() =>
  isSignagePhotoMode.value ? activeSignageScene.value : activeStreetScene.value
)

const isCurrentPhotoPresetMatched = computed(() =>
  currentPhotoPresets.value.some((s) => s.id === props.config.photoScene.streetSceneId)
)

function getPhotoGroupCount(groupId: string): number {
  const list = currentPhotoPresets.value
  if (groupId === 'all') return list.length
  return list.filter((s) => s.group === groupId).length
}

const filteredPhotoScenes = computed(() => {
  const q = streetSearchQuery.value.trim().toLowerCase()
  const grp = activePhotoGroupId.value
  return currentPhotoPresets.value.filter((s) => {
    const groupMatch = grp === 'all' || s.group === grp
    if (!groupMatch) return false
    if (!q) return true
    return (
      s.name.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q) ||
      s.tag.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q)
    )
  })
})

function pickPhotoScene(scene: StreetScenePreset | SignageScenePreset) {
  if (isSignagePhotoMode.value) {
    emit('select-signage-scene', scene as SignageScenePreset)
  } else {
    emit('select-street-scene', scene as StreetScenePreset)
  }
  streetDropdownOpen.value = false
}

function cyclePhotoScene(delta: 1 | -1) {
  const list = currentPhotoPresets.value
  const curIdx = list.findIndex((s) => s.id === props.config.photoScene.streetSceneId)
  const nextIdx = curIdx < 0 ? 0 : (curIdx + delta + list.length) % list.length
  pickPhotoScene(list[nextIdx])
}

// 主品牌文字 & 宣传语独立字体选择 + 本地自定义字体导入
const customFonts = ref<SignageFontOption[]>([])
const openFontPicker = ref<'main' | 'sub' | null>(null)
const activeFontGroup = ref<SignageFontGroupId>('all')
const fontUploadTarget = ref<'main' | 'sub'>('main')
const customFontInputRef = ref<HTMLInputElement | null>(null)

const allFonts = computed<SignageFontOption[]>(() => [...customFonts.value, ...SIGNAGE_FONTS])

const activeMainFont = computed<SignageFontOption>(
  () => allFonts.value.find((f) => f.family === props.config.fontFamily) ?? SIGNAGE_FONTS[0]
)

const activeSubFont = computed<SignageFontOption>(
  () => allFonts.value.find((f) => f.family === props.config.subFontFamily) ?? SIGNAGE_FONTS[0]
)

const filteredFonts = computed(() => {
  if (activeFontGroup.value === 'all') return allFonts.value
  return allFonts.value.filter((f) => f.group === activeFontGroup.value)
})

function toggleFontPicker(target: 'main' | 'sub') {
  if (openFontPicker.value === target) {
    openFontPicker.value = null
  } else {
    openFontPicker.value = target
    activeFontGroup.value = 'all'
  }
}

function pickFont(target: 'main' | 'sub', font: SignageFontOption) {
  if (target === 'main') {
    patch({ fontFamily: font.family })
  } else {
    patch({ subFontFamily: font.family })
  }
  openFontPicker.value = null
}

function cycleFont(target: 'main' | 'sub', delta: 1 | -1) {
  const list = allFonts.value
  const currentFamily = target === 'main' ? props.config.fontFamily : props.config.subFontFamily
  const curIdx = list.findIndex((f) => f.family === currentFamily)
  const nextIdx = curIdx < 0 ? 0 : (curIdx + delta + list.length) % list.length
  const next = list[nextIdx]
  if (target === 'main') patch({ fontFamily: next.family })
  else patch({ subFontFamily: next.family })
}

function triggerCustomFontUpload(target: 'main' | 'sub') {
  fontUploadTarget.value = target
  customFontInputRef.value?.click()
}

async function handleCustomFontSelect(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  try {
    const buffer = await file.arrayBuffer()
    const cleanName = file.name.replace(/\.(ttf|otf|woff2?|ttc)$/i, '').slice(0, 22)
    const familyKey = `CustomSignFont_${Date.now().toString(36)}`
    const face = new FontFace(familyKey, buffer)
    const loaded = await face.load()
    document.fonts.add(loaded)
    const familyValue = `"${familyKey}", "Microsoft YaHei", sans-serif`
    const item: SignageFontOption = {
      id: familyKey,
      name: `${cleanName}（本地导入）`,
      tag: '自定义品牌字体',
      group: 'sans',
      family: familyValue,
      weight: 400,
      sample: props.config.mainText || '星辰咖啡'
    }
    customFonts.value = [item, ...customFonts.value]
    pickFont(fontUploadTarget.value, item)
  } catch {
    // 无效字体文件静默忽略
  }
}

// 三大主分区折叠/展开状态与折叠态实时摘要
type PanelSectionKey = 'content' | 'craft' | 'scene'

const openSections = reactive<Record<PanelSectionKey, boolean>>({
  content: true,
  craft: false,
  scene: true
})

function toggleSection(key: PanelSectionKey) {
  openSections[key] = !openSections[key]
}

const allSectionsOpen = computed(() => {
  const craftVisible = props.config.sourceMode !== 'model'
  return openSections.content && openSections.scene && (!craftVisible || openSections.craft)
})

function toggleAllSections() {
  const next = !allSectionsOpen.value
  openSections.content = next
  openSections.craft = next
  openSections.scene = next
}

const contentSummary = computed(() => {
  if (props.config.sourceMode === 'image-3d') {
    return props.config.image3d.fileName ? `图片 · ${props.config.image3d.fileName}` : '图片转 3D'
  }
  if (props.config.sourceMode === 'svg') return props.config.svgFileName || 'SVG 矢量'
  if (props.config.sourceMode === 'model') return props.config.customModelName || '3D 模型'
  if (props.config.sourceMode === 'pylon') return `堡垒 · ${props.config.mainText || '未命名'}`
  return props.config.mainText.trim() || '发光字'
})

const craftSummary = computed(() => {
  const craftLabel =
    props.config.sourceMode === 'pylon'
      ? '精神堡垒'
      : CRAFT_OPTIONS.find((c) => c.id === props.config.craft)?.label ?? '发光字'
  const finishLabel =
    SHELL_FINISHES.find((f) => f.id === props.config.shellFinish)?.label ?? ''
  return finishLabel ? `${craftLabel} · ${finishLabel}` : craftLabel
})

const sceneSummary = computed(() => {
  if (props.config.sceneType === 'photo-scene') {
    return props.config.photoScene.streetSceneId
      ? activeStreetScene.value.category
      : props.config.photoScene.fileName || '自定义实拍'
  }
  if (props.config.sceneType === 'storefront') {
    const st = STOREFRONT_STYLES.find((s) => s.id === props.config.storefrontStyle)?.label
    return st ? `3D · ${st}` : '3D门头'
  }
  if (props.config.sceneType === 'lobby') {
    return isCurrentPhotoPresetMatched.value
      ? `标识 · ${activeSignageScene.value.category}`
      : props.config.photoScene.fileName || '自定义标识实拍'
  }
  return SCENE_OPTIONS.find((s) => s.id === props.config.sceneType)?.label ?? '实景环境'
})

onBeforeUnmount(() => {
  stopContinuousScale()
})
</script>

<template>
  <aside class="panel glass">
    <div class="panel-top-bar">
      <span class="panel-top-title">参数定制面板</span>
      <button type="button" class="toggle-all-btn" @click="toggleAllSections">
        {{ allSectionsOpen ? '全部折叠' : '全部展开' }}
      </button>
    </div>

    <!-- 1. 标识来源与文案 / 图片转 3D 参数建模 -->
    <section class="section" :class="{ collapsed: !openSections.content }">
      <button
        type="button"
        class="sec-header"
        :aria-expanded="openSections.content"
        @click="toggleSection('content')"
      >
        <div class="sec-title"><Sparkles :size="14" /><span>标识内容与参数建模</span></div>
        <div class="sec-header-right">
          <span class="sec-summary">{{ contentSummary }}</span>
          <ChevronDown
            :size="15"
            class="sec-chevron"
            :class="{ rotated: openSections.content }"
          />
        </div>
      </button>

      <div v-show="openSections.content" class="sec-body">

      <div class="seg-tabs">
        <button
          v-for="m in SOURCE_MODES"
          :key="m.id"
          class="seg-btn"
          :class="{ active: config.sourceMode === m.id }"
          @click="selectSourceMode(m.id)"
        >
          <Type v-if="m.id === 'text'" :size="13" />
          <ImagePlus v-else-if="m.id === 'image-3d'" :size="13" />
          <FileCode2 v-else-if="m.id === 'svg'" :size="13" />
          <Landmark v-else-if="m.id === 'pylon'" :size="13" />
          <Box v-else :size="13" />
          <span>{{ m.label }}</span>
        </button>
      </div>

      <!-- 文字模式 -->
      <div v-if="config.sourceMode === 'text' || config.sourceMode === 'pylon'" class="input-group">
        <input
          ref="customFontInputRef"
          type="file"
          accept=".ttf,.otf,.woff,.woff2"
          class="hidden"
          @change="handleCustomFontSelect"
        />

        <!-- 主品牌文字 + 独立字体选择 -->
        <label class="field">
          <div class="field-head-row">
            <span>主品牌文字（支持中文 / 英文实时挤出 3D）</span>
            <button
              v-if="config.mainText.trim() || config.subText.trim()"
              type="button"
              class="clear-text-btn"
              title="一键清空主品牌文字与副标宣传语"
              @click.prevent="patch({ mainText: '', subText: '' })"
            >
              <Trash2 :size="11" />
              <span>清除文字</span>
            </button>
          </div>
          <input
            type="text"
            :value="config.mainText"
            maxlength="14"
            placeholder="例如：星辰咖啡 / ATELIER"
            @input="patch({ mainText: ($event.target as HTMLInputElement).value })"
          />
        </label>

        <div class="font-picker-wrap">
          <div class="font-row">
            <span class="font-row-label">主标字体</span>
            <button
              type="button"
              class="font-trigger"
              :class="{ open: openFontPicker === 'main' }"
              @click="toggleFontPicker('main')"
            >
              <span
                class="font-trigger-name"
                :style="{ fontFamily: activeMainFont.family, fontWeight: activeMainFont.weight }"
              >
                {{ activeMainFont.name }}
              </span>
              <ChevronDown
                :size="13"
                class="trigger-arrow"
                :class="{ rotated: openFontPicker === 'main' }"
              />
            </button>
            <button
              type="button"
              class="cycle-btn"
              title="切换上一款主标字体"
              @click="cycleFont('main', -1)"
            >
              <ChevronLeft :size="12" />
            </button>
            <button
              type="button"
              class="cycle-btn"
              title="切换下一款主标字体"
              @click="cycleFont('main', 1)"
            >
              <ChevronRight :size="12" />
            </button>
          </div>

          <div v-if="openFontPicker === 'main'" class="font-menu">
            <div class="street-group-bar">
              <button
                v-for="g in SIGNAGE_FONT_GROUPS"
                :key="g.id"
                type="button"
                class="group-pill"
                :class="{ active: activeFontGroup === g.id }"
                @click="activeFontGroup = g.id"
              >
                {{ g.label }}
              </button>
            </div>
            <div class="font-menu-list">
              <button
                v-for="f in filteredFonts"
                :key="f.id"
                type="button"
                class="font-option"
                :class="{ active: config.fontFamily === f.family }"
                @click="pickFont('main', f)"
              >
                <div class="font-option-left">
                  <span
                    class="font-option-preview"
                    :style="{ fontFamily: f.family, fontWeight: f.weight }"
                  >
                    {{ config.mainText.trim() || f.sample }}
                  </span>
                  <span class="font-option-meta">{{ f.name }} · {{ f.tag }}</span>
                </div>
                <Check v-if="config.fontFamily === f.family" :size="13" class="option-check" />
              </button>
            </div>
            <button
              type="button"
              class="font-upload-btn"
              @click="triggerCustomFontUpload('main')"
            >
              <Upload :size="12" />
              <span>导入本地自定义字体 (.ttf / .otf / .woff2)</span>
            </button>
          </div>
        </div>

        <!-- 主品牌文字独立缩放 & 上下左右移动 -->
        <div v-if="config.sourceMode === 'text'" class="text-xform-card">
          <div class="xform-head">
            <span>主标单独缩放与移动</span>
            <button
              type="button"
              class="xform-reset-btn"
              title="恢复主标默认大小与位置"
              @click="resetLayerTransform('main')"
            >
              <RotateCcw :size="10" /><span>复位</span>
            </button>
          </div>
          <div class="xform-row">
            <span class="xform-label">大小</span>
            <button type="button" class="xform-mini-btn" title="缩小主标" @click="stepLayerScale('main', -1)">
              <Minus :size="10" />
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.001"
              :value="layerScaleToSlider(config.mainTextTransform.scale)"
              @input="onLayerScaleSlider('main', $event)"
            />
            <button type="button" class="xform-mini-btn" title="放大主标" @click="stepLayerScale('main', 1)">
              <Plus :size="10" />
            </button>
            <div class="xform-pct">
              <input
                type="number"
                min="5"
                step="any"
                :value="Math.round(config.mainTextTransform.scale * 100)"
                @change="onLayerScalePercent('main', $event)"
              />
              <span>%</span>
            </div>
          </div>
          <div class="xform-row">
            <span class="xform-label">左右</span>
            <button type="button" class="xform-mini-btn" title="向左微移" @click="nudgeLayerOffset('main', 'offsetX', -0.15)">
              <ChevronLeft :size="11" />
            </button>
            <input
              type="range"
              min="-4.5"
              max="4.5"
              step="0.02"
              :value="config.mainTextTransform.offsetX"
              @input="patchTextTransform('main', { offsetX: Number(($event.target as HTMLInputElement).value) })"
            />
            <button type="button" class="xform-mini-btn" title="向右微移" @click="nudgeLayerOffset('main', 'offsetX', 0.15)">
              <ChevronRight :size="11" />
            </button>
            <strong class="xform-val">{{ config.mainTextTransform.offsetX >= 0 ? '+' : '' }}{{ config.mainTextTransform.offsetX.toFixed(2) }}</strong>
          </div>
          <div class="xform-row">
            <span class="xform-label">上下</span>
            <button type="button" class="xform-mini-btn" title="向下微移" @click="nudgeLayerOffset('main', 'offsetY', -0.12)">
              <ChevronDown :size="11" />
            </button>
            <input
              type="range"
              min="-3.2"
              max="3.2"
              step="0.02"
              :value="config.mainTextTransform.offsetY"
              @input="patchTextTransform('main', { offsetY: Number(($event.target as HTMLInputElement).value) })"
            />
            <button type="button" class="xform-mini-btn" title="向上微移" @click="nudgeLayerOffset('main', 'offsetY', 0.12)">
              <ChevronUp :size="11" />
            </button>
            <strong class="xform-val">{{ config.mainTextTransform.offsetY >= 0 ? '+' : '' }}{{ config.mainTextTransform.offsetY.toFixed(2) }}</strong>
          </div>
          <div class="xform-row">
            <span class="xform-label">字距</span>
            <button type="button" class="xform-mini-btn" title="收紧字间距" @click="nudgeLayerLetterSpacing('main', -0.04)">
              <Minus :size="10" />
            </button>
            <input
              type="range"
              min="-0.12"
              max="0.8"
              step="0.01"
              :value="getLayerLetterSpacing('main')"
              @input="patchTextTransform('main', { letterSpacing: Number(($event.target as HTMLInputElement).value) })"
            />
            <button type="button" class="xform-mini-btn" title="拉宽字间距" @click="nudgeLayerLetterSpacing('main', 0.04)">
              <Plus :size="10" />
            </button>
            <strong class="xform-val">{{ getLayerLetterSpacing('main') >= 0 ? '+' : '' }}{{ Math.round(getLayerLetterSpacing('main') * 100) }}%</strong>
          </div>
          <div class="xform-row">
            <span class="xform-label">厚度</span>
            <button
              type="button"
              class="xform-mini-btn"
              title="减薄发光字厚度"
              @click="patch({ depthCm: Math.max(1, Number((config.depthCm - 0.5).toFixed(1))) })"
            >
              <Minus :size="10" />
            </button>
            <input
              type="range"
              min="1"
              max="15"
              step="0.5"
              :value="config.depthCm"
              @input="patch({ depthCm: Number(($event.target as HTMLInputElement).value) })"
            />
            <button
              type="button"
              class="xform-mini-btn"
              title="加厚发光字厚度"
              @click="patch({ depthCm: Math.min(15, Number((config.depthCm + 0.5).toFixed(1))) })"
            >
              <Plus :size="10" />
            </button>
            <strong class="xform-val">{{ config.depthCm.toFixed(1) }}cm</strong>
          </div>
        </div>

        <!-- 宣传语 / 英文副标 + 独立字体选择 -->
        <label class="field">
          <span>英文副标 / 宣传语</span>
          <input
            type="text"
            :value="config.subText"
            maxlength="28"
            placeholder="例如：STARLIGHT COFFEE"
            @input="patch({ subText: ($event.target as HTMLInputElement).value })"
          />
        </label>

        <div class="font-picker-wrap">
          <div class="font-row">
            <span class="font-row-label">副标字体</span>
            <button
              type="button"
              class="font-trigger"
              :class="{ open: openFontPicker === 'sub' }"
              @click="toggleFontPicker('sub')"
            >
              <span
                class="font-trigger-name"
                :style="{ fontFamily: activeSubFont.family, fontWeight: activeSubFont.weight }"
              >
                {{ activeSubFont.name }}
              </span>
              <ChevronDown
                :size="13"
                class="trigger-arrow"
                :class="{ rotated: openFontPicker === 'sub' }"
              />
            </button>
            <button
              type="button"
              class="sync-font-btn"
              title="将宣传语字体同步为主标字体"
              @click="patch({ subFontFamily: config.fontFamily })"
            >
              同主标
            </button>
            <button
              type="button"
              class="cycle-btn"
              title="切换上一款副标字体"
              @click="cycleFont('sub', -1)"
            >
              <ChevronLeft :size="12" />
            </button>
            <button
              type="button"
              class="cycle-btn"
              title="切换下一款副标字体"
              @click="cycleFont('sub', 1)"
            >
              <ChevronRight :size="12" />
            </button>
          </div>

          <div v-if="openFontPicker === 'sub'" class="font-menu">
            <div class="street-group-bar">
              <button
                v-for="g in SIGNAGE_FONT_GROUPS"
                :key="g.id"
                type="button"
                class="group-pill"
                :class="{ active: activeFontGroup === g.id }"
                @click="activeFontGroup = g.id"
              >
                {{ g.label }}
              </button>
            </div>
            <div class="font-menu-list">
              <button
                v-for="f in filteredFonts"
                :key="f.id"
                type="button"
                class="font-option"
                :class="{ active: config.subFontFamily === f.family }"
                @click="pickFont('sub', f)"
              >
                <div class="font-option-left">
                  <span
                    class="font-option-preview sub"
                    :style="{ fontFamily: f.family, fontWeight: f.weight }"
                  >
                    {{ config.subText.trim() || f.sample }}
                  </span>
                  <span class="font-option-meta">{{ f.name }} · {{ f.tag }}</span>
                </div>
                <Check v-if="config.subFontFamily === f.family" :size="13" class="option-check" />
              </button>
            </div>
            <button
              type="button"
              class="font-upload-btn"
              @click="triggerCustomFontUpload('sub')"
            >
              <Upload :size="12" />
              <span>导入本地自定义字体 (.ttf / .otf / .woff2)</span>
            </button>
          </div>
        </div>

        <!-- 英文副标 / 宣传语独立缩放 & 上下左右移动 -->
        <div v-if="config.sourceMode === 'text' && config.subText.trim()" class="text-xform-card">
          <div class="xform-head">
            <span>副标 / 宣传语单独缩放与移动</span>
            <button
              type="button"
              class="xform-reset-btn"
              title="恢复副标默认大小与位置"
              @click="resetLayerTransform('sub')"
            >
              <RotateCcw :size="10" /><span>复位</span>
            </button>
          </div>
          <div class="xform-row">
            <span class="xform-label">大小</span>
            <button type="button" class="xform-mini-btn" title="缩小副标" @click="stepLayerScale('sub', -1)">
              <Minus :size="10" />
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.001"
              :value="layerScaleToSlider(config.subTextTransform.scale)"
              @input="onLayerScaleSlider('sub', $event)"
            />
            <button type="button" class="xform-mini-btn" title="放大副标" @click="stepLayerScale('sub', 1)">
              <Plus :size="10" />
            </button>
            <div class="xform-pct">
              <input
                type="number"
                min="5"
                step="any"
                :value="Math.round(config.subTextTransform.scale * 100)"
                @change="onLayerScalePercent('sub', $event)"
              />
              <span>%</span>
            </div>
          </div>
          <div class="xform-row">
            <span class="xform-label">左右</span>
            <button type="button" class="xform-mini-btn" title="向左微移" @click="nudgeLayerOffset('sub', 'offsetX', -0.15)">
              <ChevronLeft :size="11" />
            </button>
            <input
              type="range"
              min="-4.5"
              max="4.5"
              step="0.02"
              :value="config.subTextTransform.offsetX"
              @input="patchTextTransform('sub', { offsetX: Number(($event.target as HTMLInputElement).value) })"
            />
            <button type="button" class="xform-mini-btn" title="向右微移" @click="nudgeLayerOffset('sub', 'offsetX', 0.15)">
              <ChevronRight :size="11" />
            </button>
            <strong class="xform-val">{{ config.subTextTransform.offsetX >= 0 ? '+' : '' }}{{ config.subTextTransform.offsetX.toFixed(2) }}</strong>
          </div>
          <div class="xform-row">
            <span class="xform-label">上下</span>
            <button type="button" class="xform-mini-btn" title="向下微移" @click="nudgeLayerOffset('sub', 'offsetY', -0.12)">
              <ChevronDown :size="11" />
            </button>
            <input
              type="range"
              min="-3.2"
              max="3.2"
              step="0.02"
              :value="config.subTextTransform.offsetY"
              @input="patchTextTransform('sub', { offsetY: Number(($event.target as HTMLInputElement).value) })"
            />
            <button type="button" class="xform-mini-btn" title="向上微移" @click="nudgeLayerOffset('sub', 'offsetY', 0.12)">
              <ChevronUp :size="11" />
            </button>
            <strong class="xform-val">{{ config.subTextTransform.offsetY >= 0 ? '+' : '' }}{{ config.subTextTransform.offsetY.toFixed(2) }}</strong>
          </div>
          <div class="xform-row">
            <span class="xform-label">字距</span>
            <button type="button" class="xform-mini-btn" title="收紧副标字间距" @click="nudgeLayerLetterSpacing('sub', -0.04)">
              <Minus :size="10" />
            </button>
            <input
              type="range"
              min="-0.12"
              max="0.8"
              step="0.01"
              :value="getLayerLetterSpacing('sub')"
              @input="patchTextTransform('sub', { letterSpacing: Number(($event.target as HTMLInputElement).value) })"
            />
            <button type="button" class="xform-mini-btn" title="拉宽副标字间距" @click="nudgeLayerLetterSpacing('sub', 0.04)">
              <Plus :size="10" />
            </button>
            <strong class="xform-val">{{ getLayerLetterSpacing('sub') >= 0 ? '+' : '' }}{{ Math.round(getLayerLetterSpacing('sub') * 100) }}%</strong>
          </div>
        </div>
      </div>

      <!-- 图片转 3D 立体标识参数建模模式 -->
      <div v-if="config.sourceMode === 'image-3d'" class="image3d-box">
        <input
          ref="logoImgInputRef"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          class="hidden"
          @change="handleLogoImageSelect"
        />
        <div class="upload-row">
          <button class="upload-trigger" @click="logoImgInputRef?.click()">
            <Upload :size="14" />
            <span>{{
              config.image3d.fileName ? `更换灯箱图：${config.image3d.fileName}` : '上传灯箱画面 / Logo 图片 (PNG / JPG)'
            }}</span>
          </button>
          <button
            v-if="config.image3d.imageDataUrl || config.image3d.fileName"
            type="button"
            class="photo-clear-btn"
            title="清除当前灯箱画面"
            @click="$emit('clear-logo-image')"
          >
            <Trash2 :size="13" />
            <span>清除灯箱图</span>
          </button>
        </div>

        <button
          v-if="(config.sceneType === 'photo-scene' || config.sceneType === 'lobby') && config.image3d.faceStyle !== 'craft-only'"
          type="button"
          class="upload-trigger"
          style="margin-top: 6px; border-color: rgba(245, 194, 107, 0.45); color: #f6d38b; background: rgba(245, 194, 107, 0.1)"
          @click="patch({ scale: 1 })"
        >
          <span>✨ 一键贴合门头选区</span>
        </button>

        <!-- 灯箱呈现方式：软膜灯箱 / UV刀刮布灯箱 / 吸塑灯箱 / 纯轮廓工艺 -->
        <div class="sub-label">灯箱类型</div>
        <div class="quad-tabs">
          <button
            :class="{ active: config.image3d.faceStyle === 'soft-film-lightbox' }"
            @click="setFaceStyle('soft-film-lightbox')"
          >
            软膜灯箱
          </button>
          <button
            :class="{ active: config.image3d.faceStyle === 'uv-knife-lightbox' }"
            @click="setFaceStyle('uv-knife-lightbox')"
          >
            UV刀刮布
          </button>
          <button
            :class="{ active: config.image3d.faceStyle === 'blister-lightbox' }"
            @click="setFaceStyle('blister-lightbox')"
          >
            吸塑灯箱
          </button>
          <button
            :class="{ active: config.image3d.faceStyle === 'craft-only' }"
            @click="setFaceStyle('craft-only')"
          >
            纯轮廓字
          </button>
        </div>

        <p v-if="config.image3d.faceStyle === 'soft-film-lightbox'" class="tip">
          软膜卡布灯箱：正面极窄边，侧边有铝合金型材厚度，背面均匀透光打光
        </p>
        <p v-else-if="config.image3d.faceStyle === 'uv-knife-lightbox'" class="tip">
          UV 刀刮布灯箱：外圈带明显金属包边压条，画面均匀背打光，适合户外大型门头
        </p>
        <p v-else-if="config.image3d.faceStyle === 'blister-lightbox'" class="tip">
          吸塑灯箱：外圈金属包边 + 多块亚克力鼓面无缝拼接（块间无压条）+ 文字/Logo 立体吸塑凸起
        </p>

        <!-- 实时抠图预览框（仅吸塑立体凸起或纯轮廓模式显示） -->
        <div
          v-if="cutoutPreviewUrl && (config.image3d.faceStyle === 'blister-lightbox' || config.image3d.faceStyle === 'craft-only')"
          class="cutout-preview"
        >
          <img :src="cutoutPreviewUrl" alt="抠图轮廓预览" />
          <span class="cutout-badge">{{
            config.image3d.faceStyle === 'blister-lightbox' ? '高亮区 = 吸塑立体凸起字' : '高亮区 = 3D 挤出实体'
          }}</span>
        </div>

        <div class="sliders">
          <template v-if="config.image3d.faceStyle === 'blister-lightbox'">
            <label class="slider-item">
              <div class="slider-head">
                <span>吸塑分块数量（块间无压条）</span>
                <strong>{{ config.image3d.blisterPanels ?? 3 }} 块</strong>
              </div>
              <input
                type="range"
                min="1"
                max="6"
                step="1"
                :value="config.image3d.blisterPanels ?? 3"
                @input="patchImg({ blisterPanels: Number(($event.target as HTMLInputElement).value) })"
              />
            </label>

            <label class="slider-item">
              <div class="slider-head">
                <span>面板鼓起高度</span>
                <strong>{{ (config.image3d.blisterDomeCm ?? 2.5).toFixed(1) }} cm</strong>
              </div>
              <input
                type="range"
                min="1"
                max="6"
                step="0.5"
                :value="config.image3d.blisterDomeCm ?? 2.5"
                @input="patchImg({ blisterDomeCm: Number(($event.target as HTMLInputElement).value) })"
              />
            </label>

            <label class="slider-item">
              <div class="slider-head">
                <span>文字/Logo 吸起厚度</span>
                <strong>{{ (config.image3d.blisterTextHeightCm ?? 2.5).toFixed(1) }} cm</strong>
              </div>
              <input
                type="range"
                min="0"
                max="5"
                step="0.5"
                :value="config.image3d.blisterTextHeightCm ?? 2.5"
                @input="patchImg({ blisterTextHeightCm: Number(($event.target as HTMLInputElement).value) })"
              />
            </label>

            <label class="slider-item">
              <div class="slider-head">
                <span>外圈包边宽度</span>
                <strong>{{ (config.image3d.blisterFrameCm ?? 4.0).toFixed(1) }} cm</strong>
              </div>
              <input
                type="range"
                min="1.5"
                max="8"
                step="0.5"
                :value="config.image3d.blisterFrameCm ?? 4.0"
                @input="patchImg({ blisterFrameCm: Number(($event.target as HTMLInputElement).value) })"
              />
            </label>
          </template>

          <template v-if="config.image3d.faceStyle === 'blister-lightbox' || config.image3d.faceStyle === 'craft-only'">
            <label class="slider-item">
              <div class="slider-head">
                <span>抠图阈值</span>
                <strong>{{ config.image3d.threshold }}</strong>
              </div>
              <input
                type="range"
                min="15"
                max="245"
                step="2"
                :value="config.image3d.threshold"
                @input="patchImg({ threshold: Number(($event.target as HTMLInputElement).value) })"
              />
            </label>

            <label class="slider-item">
              <div class="slider-head">
                <span>轮廓平滑度</span>
                <strong>{{ config.image3d.smoothness }} 级</strong>
              </div>
              <input
                type="range"
                min="0"
                max="5"
                step="1"
                :value="config.image3d.smoothness"
                @input="patchImg({ smoothness: Number(($event.target as HTMLInputElement).value) })"
              />
            </label>

            <label class="slider-item">
              <div class="slider-head">
                <span>立体倒角圆润度</span>
                <strong>{{ config.image3d.bevelMm.toFixed(1) }} mm</strong>
              </div>
              <input
                type="range"
                min="0"
                max="8"
                step="0.5"
                :value="config.image3d.bevelMm"
                @input="patchImg({ bevelMm: Number(($event.target as HTMLInputElement).value) })"
              />
            </label>
          </template>

          <label class="slider-item">
            <div class="slider-head">
              <span>{{ config.image3d.faceStyle === 'soft-film-lightbox' ? '灯箱物理宽度' : '3D 标识物理宽度' }}</span>
              <strong>{{ config.image3d.widthMeters.toFixed(1) }} m</strong>
            </div>
            <input
              type="range"
              min="1.6"
              max="6.2"
              step="0.1"
              :value="config.image3d.widthMeters"
              @input="patchImg({ widthMeters: Number(($event.target as HTMLInputElement).value) })"
            />
          </label>
        </div>
      </div>

      <!-- 多 SVG 图层模式（支持同时导入多个 .svg 并独立选中操作） -->
      <div v-if="config.sourceMode === 'svg'" class="upload-box">
        <input
          ref="svgInputRef"
          type="file"
          accept=".svg"
          multiple
          class="hidden"
          @change="handleSvgSelect"
        />
        <button class="upload-trigger" @click="svgInputRef?.click()">
          <Upload :size="15" />
          <span>{{
            config.svgLayers && config.svgLayers.length
              ? `继续添加 .svg 图层（已导入 ${config.svgLayers.length} 个，支持多选）`
              : '添加 .svg 矢量 Logo / 文字（支持一次多选多个）'
          }}</span>
        </button>

        <!-- SVG 图层列表：点击切换当前操作图层，支持显示/隐藏与单层删除 -->
        <div v-if="config.svgLayers && config.svgLayers.length" class="svg-layer-list">
          <div class="svg-layer-list-head">
            <span>SVG 图层列表（点击选中操作）</span>
            <button
              type="button"
              class="clear-text-btn"
              title="清空全部 SVG 图层"
              @click="$emit('clear-all-svg-layers')"
            >
              <Trash2 :size="11" />
              <span>清空全部</span>
            </button>
          </div>
          <div
            v-for="(layer, idx) in config.svgLayers"
            :key="layer.id"
            class="svg-layer-row"
            :class="{ active: activeSvgLayer?.id === layer.id, hiddenLayer: !layer.visible }"
            @click="$emit('select-svg-layer', layer.id)"
          >
            <span class="svg-layer-idx">#{{ idx + 1 }}</span>
            <span class="svg-layer-name" :title="layer.fileName">{{ layer.fileName }}</span>
            <span v-if="activeSvgLayer?.id === layer.id" class="svg-layer-badge">操作中</span>
            <button
              type="button"
              class="svg-layer-icon-btn"
              :title="layer.visible ? '隐藏此图层' : '显示此图层'"
              @click.stop="$emit('update-svg-layer', layer.id, { visible: !layer.visible })"
            >
              <Eye v-if="layer.visible" :size="12" />
              <EyeOff v-else :size="12" />
            </button>
            <button
              type="button"
              class="svg-layer-icon-btn danger"
              title="删除此 SVG 图层"
              @click.stop="$emit('delete-svg-layer', layer.id)"
            >
              <Trash2 :size="12" />
            </button>
          </div>
        </div>

        <!-- 当前选中 SVG 图层的独立操控区（60fps 无极缩放、独立平移、独立工艺/配色覆盖） -->
        <div v-if="activeSvgLayer" class="text-xform-card">
          <div class="xform-head">
            <span>当前图层：{{ activeSvgLayer.fileName }}</span>
            <button
              type="button"
              class="xform-reset-btn"
              title="恢复此 SVG 图层默认大小、居中与全局工艺"
              @click="$emit('update-svg-layer', activeSvgLayer.id, { scale: 1, offsetX: 0, offsetY: 0, craft: undefined, shellFinish: undefined, ledColor: undefined, depthCm: undefined })"
            >
              <RotateCcw :size="10" /><span>复位</span>
            </button>
          </div>
          <div class="xform-row">
            <span class="xform-label">大小</span>
            <button
              type="button"
              class="xform-mini-btn"
              title="缩小当前 SVG"
              @click="stepSvgLayerScale(activeSvgLayer, -1)"
            >
              <Minus :size="10" />
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.001"
              :value="layerScaleToSlider(activeSvgLayer.scale)"
              @input="onSvgLayerScaleSlider(activeSvgLayer, $event)"
            />
            <button
              type="button"
              class="xform-mini-btn"
              title="放大当前 SVG"
              @click="stepSvgLayerScale(activeSvgLayer, 1)"
            >
              <Plus :size="10" />
            </button>
            <div class="xform-pct">
              <input
                type="number"
                min="5"
                step="any"
                :value="Math.round((activeSvgLayer.scale || 1) * 100)"
                @change="onSvgLayerScalePercent(activeSvgLayer, $event)"
              />
              <span>%</span>
            </div>
          </div>
          <div class="xform-row">
            <span class="xform-label">左右</span>
            <button
              type="button"
              class="xform-mini-btn"
              title="向左微移"
              @click="$emit('update-svg-layer', activeSvgLayer.id, { offsetX: Number(((activeSvgLayer.offsetX || 0) - 0.15).toFixed(2)) })"
            >
              <ChevronLeft :size="11" />
            </button>
            <input
              type="range"
              min="-5.5"
              max="5.5"
              step="0.02"
              :value="activeSvgLayer.offsetX"
              @input="$emit('update-svg-layer', activeSvgLayer.id, { offsetX: Number(($event.target as HTMLInputElement).value) })"
            />
            <button
              type="button"
              class="xform-mini-btn"
              title="向右微移"
              @click="$emit('update-svg-layer', activeSvgLayer.id, { offsetX: Number(((activeSvgLayer.offsetX || 0) + 0.15).toFixed(2)) })"
            >
              <ChevronRight :size="11" />
            </button>
            <strong class="xform-val">{{ activeSvgLayer.offsetX >= 0 ? '+' : '' }}{{ activeSvgLayer.offsetX.toFixed(2) }}</strong>
          </div>
          <div class="xform-row">
            <span class="xform-label">上下</span>
            <button
              type="button"
              class="xform-mini-btn"
              title="向下微移"
              @click="$emit('update-svg-layer', activeSvgLayer.id, { offsetY: Number(((activeSvgLayer.offsetY || 0) - 0.12).toFixed(2)) })"
            >
              <ChevronDown :size="11" />
            </button>
            <input
              type="range"
              min="-3.5"
              max="3.5"
              step="0.02"
              :value="activeSvgLayer.offsetY"
              @input="$emit('update-svg-layer', activeSvgLayer.id, { offsetY: Number(($event.target as HTMLInputElement).value) })"
            />
            <button
              type="button"
              class="xform-mini-btn"
              title="向上微移"
              @click="$emit('update-svg-layer', activeSvgLayer.id, { offsetY: Number(((activeSvgLayer.offsetY || 0) + 0.12).toFixed(2)) })"
            >
              <ChevronUp :size="11" />
            </button>
            <strong class="xform-val">{{ activeSvgLayer.offsetY >= 0 ? '+' : '' }}{{ activeSvgLayer.offsetY.toFixed(2) }}</strong>
          </div>
          <div class="xform-row">
            <span class="xform-label">厚度</span>
            <button
              type="button"
              class="xform-mini-btn"
              title="减薄当前 SVG 发光字厚度"
              @click="$emit('update-svg-layer', activeSvgLayer.id, { depthCm: Math.max(1, Number(((activeSvgLayer.depthCm ?? config.depthCm) - 0.5).toFixed(1))) })"
            >
              <Minus :size="10" />
            </button>
            <input
              type="range"
              min="1"
              max="15"
              step="0.5"
              :value="activeSvgLayer.depthCm ?? config.depthCm"
              @input="$emit('update-svg-layer', activeSvgLayer.id, { depthCm: Number(($event.target as HTMLInputElement).value) })"
            />
            <button
              type="button"
              class="xform-mini-btn"
              title="加厚当前 SVG 发光字厚度"
              @click="$emit('update-svg-layer', activeSvgLayer.id, { depthCm: Math.min(15, Number(((activeSvgLayer.depthCm ?? config.depthCm) + 0.5).toFixed(1))) })"
            >
              <Plus :size="10" />
            </button>
            <strong class="xform-val">{{ (activeSvgLayer.depthCm ?? config.depthCm).toFixed(1) }}cm</strong>
          </div>

          <!-- 单层独立工艺/材质/灯色覆盖（复杂门头多色混搭必备） -->
          <div class="svg-override-row">
            <select
              class="svg-override-select"
              :value="activeSvgLayer.craft ?? ''"
              @change="$emit('update-svg-layer', activeSvgLayer.id, { craft: (($event.target as HTMLSelectElement).value || undefined) as SignageCraftType | undefined })"
            >
              <option value="">工艺：跟随全局</option>
              <option v-for="c in CRAFT_OPTIONS" :key="c.id" :value="c.id">{{ c.label }}</option>
            </select>
            <select
              class="svg-override-select"
              :value="activeSvgLayer.shellFinish ?? ''"
              @change="$emit('update-svg-layer', activeSvgLayer.id, { shellFinish: (($event.target as HTMLSelectElement).value || undefined) as ShellFinishType | undefined })"
            >
              <option value="">材质：跟随全局</option>
              <option v-for="f in SHELL_FINISHES" :key="f.id" :value="f.id">{{ f.label }}</option>
            </select>
            <input
              type="color"
              class="svg-override-color"
              title="为此 SVG 图层单独指定灯光颜色"
              :value="activeSvgLayer.ledColor || config.ledColor"
              @input="$emit('update-svg-layer', activeSvgLayer.id, { ledColor: ($event.target as HTMLInputElement).value })"
            />
          </div>
        </div>

        <p class="tip">可同时导入多个 SVG（如 Logo + 主字 + 电话），点击列表项单独调整大小、位置与发光工艺</p>
      </div>

      <!-- 外部 3D 模型模式 -->
      <div v-if="config.sourceMode === 'model'" class="upload-box">
        <input
          ref="modelInputRef"
          type="file"
          accept=".glb,.gltf,.obj"
          class="hidden"
          @change="handleModelSelect"
        />
        <button class="upload-trigger" @click="modelInputRef?.click()">
          <Upload :size="15" />
          <span>{{ config.customModelName ? `已加载：${config.customModelName}` : '上传 .glb / .gltf / .obj 3D 标识模型' }}</span>
        </button>

        <div class="text-xform-card">
          <div class="xform-head">
            <span>3D 模型大小（无极缩放）</span>
            <button
              type="button"
              class="xform-reset-btn"
              title="恢复 100%"
              @click="patch({ scale: 1 })"
            >
              <RotateCcw :size="10" /><span>复位</span>
            </button>
          </div>
          <div class="xform-row">
            <span class="xform-label">大小</span>
            <button
              type="button"
              class="xform-mini-btn"
              title="点击或长按连续缩小"
              @pointerdown.prevent="startContinuousScale(-1)"
              @pointerup="stopContinuousScale"
              @pointerleave="stopContinuousScale"
              @pointercancel="stopContinuousScale"
            >
              <Minus :size="10" />
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.0005"
              :value="scaleSliderValue"
              @input="onScaleSliderInput"
            />
            <button
              type="button"
              class="xform-mini-btn"
              title="点击或长按连续放大（无上限）"
              @pointerdown.prevent="startContinuousScale(1)"
              @pointerup="stopContinuousScale"
              @pointerleave="stopContinuousScale"
              @pointercancel="stopContinuousScale"
            >
              <Plus :size="10" />
            </button>
            <div class="xform-pct" title="可直接输入任意百分比，或滚轮微调" @wheel="onScaleWheel">
              <input
                type="number"
                min="1"
                step="any"
                :value="scalePercentText"
                @change="onScalePercentInput"
              />
              <span>%</span>
            </div>
          </div>
        </div>
        <div class="mount-row">
          <span>安装方式</span>
          <div class="mini-seg">
            <button
              :class="{ active: config.mountMode === 'wall' }"
              @click="patch({ mountMode: 'wall' })"
            >
              挂墙安装
            </button>
            <button
              :class="{ active: config.mountMode === 'ground' }"
              @click="patch({ mountMode: 'ground' })"
            >
              落地摆放
            </button>
          </div>
        </div>
      </div>

      <label
        v-if="config.sceneType === 'storefront' && config.sourceMode === 'text'"
        class="check-row"
      >
        <input
          type="checkbox"
          :checked="config.includeSideLightbox"
          @change="patch({ includeSideLightbox: ($event.target as HTMLInputElement).checked })"
        />
        <span>门头附带圆形双面发光侧招灯箱</span>
      </label>
      </div>
    </section>

    <!-- 2. 发光字工艺与材质 -->
    <section
      v-if="config.sourceMode !== 'model'"
      class="section"
      :class="{ collapsed: !openSections.craft }"
    >
      <button
        type="button"
        class="sec-header"
        :aria-expanded="openSections.craft"
        @click="toggleSection('craft')"
      >
        <div class="sec-title"><Sliders :size="14" /><span>制作工艺与灯光参数</span></div>
        <div class="sec-header-right">
          <span class="sec-summary">{{ craftSummary }}</span>
          <ChevronDown
            :size="15"
            class="sec-chevron"
            :class="{ rotated: openSections.craft }"
          />
        </div>
      </button>

      <div v-show="openSections.craft" class="sec-body">

      <!-- 多 SVG 模式下提示：当前工艺与灯光参数独立作用于所选 SVG 图层 -->
      <div v-if="isPerSvgCraftMode && activeSvgLayer" class="svg-craft-banner">
        <span :title="activeSvgLayer.fileName">🎯 独立调节图层：<strong>{{ activeSvgLayer.fileName }}</strong></span>
        <button
          type="button"
          class="xform-reset-btn"
          title="清除此图层独立覆盖，恢复跟随全局工艺与灯光"
          @click="$emit('update-svg-layer', activeSvgLayer.id, { craft: undefined, shellFinish: undefined, ledColor: undefined, ledIntensity: undefined, depthCm: undefined, standoffCm: undefined })"
        >
          恢复全局
        </button>
      </div>

      <div v-if="config.sourceMode !== 'pylon'" class="craft-grid">
        <button
          v-for="c in CRAFT_OPTIONS"
          :key="c.id"
          class="craft-card"
          :class="{ active: effectiveCraft === c.id }"
          @click="patchCraftParam({ craft: c.id })"
        >
          <span class="craft-name">{{ c.label }}</span>
          <span class="craft-desc">{{ c.desc }}</span>
        </button>
      </div>

      <div class="sub-label">字壳 / 围边金属材质</div>
      <div class="finish-grid">
        <button
          v-for="f in SHELL_FINISHES"
          :key="f.id"
          class="finish-item"
          :class="{ active: effectiveShellFinish === f.id }"
          @click="patchCraftParam({ shellFinish: f.id })"
        >
          <span class="finish-dot" :style="{ background: f.swatch }"></span>
          <span>{{ f.label }}</span>
        </button>
      </div>

      <div class="sub-label">LED 发光色温 / 色彩</div>
      <div class="led-row">
        <button
          v-for="led in LED_PRESETS"
          :key="led.color"
          class="led-dot"
          :class="{ active: effectiveLedColor.toLowerCase() === led.color.toLowerCase() }"
          :style="{ backgroundColor: led.color }"
          :title="led.label"
          @click="patchCraftParam({ ledColor: led.color })"
        ></button>
        <label class="color-picker" title="自定义灯色">
          <input
            type="color"
            :value="effectiveLedColor"
            @input="patchCraftParam({ ledColor: ($event.target as HTMLInputElement).value })"
          />
          <span>自定义</span>
        </label>
      </div>

      <div class="sliders">
        <label class="slider-item">
          <div class="slider-head">
            <span>发光亮度（Bloom / 光追）</span>
            <strong>{{ Math.round(effectiveLedIntensity * 100) }}%</strong>
          </div>
          <input
            type="range"
            min="0.4"
            max="2.4"
            step="0.05"
            :value="effectiveLedIntensity"
            @input="patchCraftParam({ ledIntensity: Number(($event.target as HTMLInputElement).value) })"
          />
        </label>

        <label v-if="config.sourceMode !== 'pylon'" class="slider-item">
          <div class="slider-head">
            <span>字壳挤出厚度</span>
            <strong>{{ effectiveDepthCm.toFixed(1) }} cm</strong>
          </div>
          <input
            type="range"
            min="1"
            max="15"
            step="0.5"
            :value="effectiveDepthCm"
            @input="patchCraftParam({ depthCm: Number(($event.target as HTMLInputElement).value) })"
          />
        </label>

        <label v-if="config.sourceMode !== 'pylon'" class="slider-item">
          <div class="slider-head">
            <span>离墙支脚距离</span>
            <strong>{{ effectiveStandoffCm.toFixed(1) }} cm</strong>
          </div>
          <input
            type="range"
            min="0"
            max="8"
            step="0.5"
            :value="effectiveStandoffCm"
            @input="patchCraftParam({ standoffCm: Number(($event.target as HTMLInputElement).value) })"
          />
        </label>

        <div class="slider-item scale-stepless">
          <div class="slider-head">
            <span>标识整体比例（无极缩放）</span>
            <div class="scale-tools">
              <button
                type="button"
                class="scale-step-btn"
                title="点击或长按连续缩小（无极）"
                @pointerdown.prevent="startContinuousScale(-1)"
                @pointerup="stopContinuousScale"
                @pointerleave="stopContinuousScale"
                @pointercancel="stopContinuousScale"
              >
                <Minus :size="11" />
              </button>
              <div class="scale-num-wrap" title="可直接输入任意百分比，或滚轮微调" @wheel="onScaleWheel">
                <input
                  type="number"
                  min="1"
                  step="any"
                  :value="scalePercentText"
                  @change="onScalePercentInput"
                />
                <span>%</span>
              </div>
              <button
                type="button"
                class="scale-step-btn"
                title="点击或长按连续放大（无上限）"
                @pointerdown.prevent="startContinuousScale(1)"
                @pointerup="stopContinuousScale"
                @pointerleave="stopContinuousScale"
                @pointercancel="stopContinuousScale"
              >
                <Plus :size="11" />
              </button>
              <button
                type="button"
                class="scale-step-btn"
                title="重置为 100%"
                @click="patch({ scale: 1 })"
              >
                <RotateCcw :size="10" />
              </button>
            </div>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.0005"
            :value="scaleSliderValue"
            @input="onScaleSliderInput"
          />
          <div class="scale-ticks">
            <span>10%</span>
            <span>100%</span>
            <span>1000%+</span>
          </div>
        </div>
      </div>
      </div>
    </section>

    <!-- 3. 实景安装环境与现场实拍上墙 -->
    <section class="section" :class="{ collapsed: !openSections.scene }">
      <button
        type="button"
        class="sec-header"
        :aria-expanded="openSections.scene"
        @click="toggleSection('scene')"
      >
        <div class="sec-title"><Building2 :size="14" /><span>实景安装环境</span></div>
        <div class="sec-header-right">
          <span class="sec-summary">{{ sceneSummary }}</span>
          <ChevronDown
            :size="15"
            class="sec-chevron"
            :class="{ rotated: openSections.scene }"
          />
        </div>
      </button>

      <div v-show="openSections.scene" class="sec-body">

      <div class="scene-tabs">
        <button
          v-for="s in SCENE_OPTIONS"
          :key="s.id"
          class="scene-btn"
          :class="{ active: config.sceneType === s.id }"
          @click="selectScene(s.id)"
        >
          {{ s.label }}
        </button>
      </div>

      <!-- 真实商业街景 / 实景标识标牌库 + 现场实拍照片上墙控制区 -->
      <div v-if="isPhotoBasedScene" class="photo-scene-box">
        <div class="street-head-row">
          <div class="sub-label">
            {{
              isSignagePhotoMode
                ? `标识标牌实景库（${SIGNAGE_SCENE_PRESETS.length} 套实拍标牌/冠名）`
                : `真实街景门头库（${allStreetPresets.length} 套实拍街景）`
            }}
          </div>
          <div class="street-cycle-btns">
            <button
              type="button"
              class="cycle-btn"
              :title="isSignagePhotoMode ? '切换到上一套标识实景' : '切换到上一套真实街景'"
              @click="cyclePhotoScene(-1)"
            >
              <ChevronLeft :size="13" />
            </button>
            <button
              type="button"
              class="cycle-btn"
              :title="isSignagePhotoMode ? '切换到下一套标识实景' : '切换到下一套真实街景'"
              @click="cyclePhotoScene(1)"
            >
              <ChevronRight :size="13" />
            </button>
          </div>
        </div>

        <!-- 可视化缩略图下拉菜单 -->
        <div class="street-dropdown">
          <button
            type="button"
            class="street-trigger"
            :class="{ open: streetDropdownOpen }"
            @click="streetDropdownOpen = !streetDropdownOpen"
          >
            <div class="trigger-thumb">
              <img
                :src="
                  isCurrentPhotoPresetMatched
                    ? activePhotoScenePreset.imageUrl
                    : config.photoScene.photoDataUrl || activePhotoScenePreset.imageUrl
                "
                :alt="
                  isCurrentPhotoPresetMatched
                    ? activePhotoScenePreset.name
                    : config.photoScene.fileName || activePhotoScenePreset.name
                "
              />
            </div>
            <div class="trigger-info">
              <div class="trigger-top">
                <span class="trigger-cat">
                  {{ isCurrentPhotoPresetMatched ? activePhotoScenePreset.category : '自定义实拍' }}
                </span>
                <span class="trigger-name">
                  {{
                    isCurrentPhotoPresetMatched
                      ? activePhotoScenePreset.name
                      : config.photoScene.fileName || '自定义现场照片'
                  }}
                </span>
              </div>
              <span class="trigger-tag">
                {{
                  isCurrentPhotoPresetMatched
                    ? activePhotoScenePreset.tag
                    : `点击展开下拉菜单切换内置 ${currentPhotoPresets.length} 套实景`
                }}
              </span>
            </div>
            <ChevronDown :size="15" class="trigger-arrow" :class="{ rotated: streetDropdownOpen }" />
          </button>

          <div v-if="streetDropdownOpen" class="street-menu">
            <input
              v-model="streetSearchQuery"
              type="text"
              class="street-search-input"
              :placeholder="
                isSignagePhotoMode
                  ? '搜索标识场景（如：门楼、形象墙、写字楼、酒店、商场...）'
                  : '搜索门头品类（如：日料、珠宝、花店、电竞、口腔、健身、房产、园区...）'
              "
            />
            <div class="street-group-bar">
              <button
                v-for="g in currentPhotoGroups"
                :key="g.id"
                type="button"
                class="group-pill"
                :class="{ active: activePhotoGroupId === g.id }"
                @click="setActivePhotoGroup(g.id)"
              >
                {{ g.label }} ({{ getPhotoGroupCount(g.id) }})
              </button>
            </div>

            <div class="street-menu-list">
              <div v-if="!filteredPhotoScenes.length" class="street-empty">
                未找到匹配的实景模板，可清空搜索词或点击下方上传实拍图
              </div>
              <button
                v-for="scene in filteredPhotoScenes"
                :key="scene.id"
                type="button"
                class="street-option"
                :class="{ active: config.photoScene.streetSceneId === scene.id }"
                :title="scene.description"
                @click="pickPhotoScene(scene)"
              >
                <div class="option-thumb">
                  <img :src="scene.imageUrl" :alt="scene.name" loading="lazy" />
                </div>
                <div class="option-body">
                  <div class="option-title-row">
                    <span class="option-name">{{ scene.name }}</span>
                    <span class="option-cat">{{ scene.category }}</span>
                  </div>
                  <span class="option-tag">{{ scene.tag }}</span>
                </div>
                <button
                  v-if="!isSignagePhotoMode && scene.group === 'custom'"
                  type="button"
                  class="option-del-btn"
                  title="从门头库删除此自定义实拍"
                  @click.stop="emit('delete-custom-street-scene', scene.id)"
                >
                  <Trash2 :size="12" />
                </button>
                <Check
                  v-if="config.photoScene.streetSceneId === scene.id"
                  :size="14"
                  class="option-check"
                />
              </button>
            </div>
          </div>
        </div>

        <input
          ref="photoSceneInputRef"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          class="hidden"
          @change="handlePhotoSceneSelect"
        />
        <div class="photo-btn-row">
          <button class="upload-trigger" @click="photoSceneInputRef?.click()">
            <Camera :size="14" />
            <span>{{
              !isCurrentPhotoPresetMatched && config.photoScene.fileName
                ? `已上传：${config.photoScene.fileName}`
                : isSignagePhotoMode
                  ? '上传我自己的实拍标牌/导视照'
                  : '上传我自己的实拍门头照'
            }}</span>
          </button>
          <button class="region-btn" @click="$emit('open-photo-region')">
            <Crop :size="14" />
            <span>{{ isSignagePhotoMode ? '框选标牌区' : '框选招牌区' }}</span>
          </button>
          <button
            v-if="config.photoScene.photoDataUrl"
            type="button"
            class="clear-bg-btn"
            title="清除当前街景或上传的实拍背景图，恢复纯净默认底板"
            @click="$emit('clear-photo-scene')"
          >
            <Trash2 :size="13" />
            <span>清除背景</span>
          </button>
        </div>

        <!-- 将已上传并校准好的实拍门头永久保存到「真实街景门头库」 -->
        <div v-if="!isSignagePhotoMode && config.photoScene.photoDataUrl" class="save-street-wrap">
          <button
            v-if="!saveStreetOpen"
            type="button"
            class="save-street-btn"
            @click="openSaveStreetBox"
          >
            <BookmarkPlus :size="14" />
            <span>保存到真实街景门头库（含当前招牌定位与透视）</span>
          </button>
          <div v-else class="save-street-editor">
            <input
              v-model="customStreetName"
              type="text"
              class="save-street-input"
              placeholder="输入门头名称，例如：万达临街餐饮门头"
              @keyup.enter="confirmSaveCustomStreet"
            />
            <button type="button" class="save-street-confirm" @click="confirmSaveCustomStreet">
              确认入库
            </button>
            <button type="button" class="save-street-cancel" @click="saveStreetOpen = false">
              取消
            </button>
          </div>
        </div>

        <!-- 标识场景专属：常用 3D 标识标牌/导视模型库（直接叠加到当前实景上，支持缩放与透视旋转） -->
        <div v-if="isSignagePhotoMode" class="signage-models-block">
          <div class="sub-label">常用 3D 标识标牌模型（点击叠加到实景中）</div>
          <div class="industry-grid">
            <button
              v-for="m in SIGNAGE_MODEL_PRESETS"
              :key="m.id"
              type="button"
              class="industry-card"
              :class="{ active: config.signageModel === m.id }"
              :title="m.description"
              @click="selectSignageModel(m.id)"
            >
              <div class="ind-top">
                <span class="ind-dot" :style="{ backgroundColor: m.accentHex }"></span>
                <span class="ind-name">{{ m.name }}</span>
              </div>
              <span class="ind-tag">{{ m.tag }}</span>
            </button>
          </div>
        </div>

        <div class="sliders">
          <label class="slider-item">
            <div class="slider-head">
              <span>招牌水平位置 X</span>
              <strong>{{ Math.round(config.photoScene.boxX * 100) }}%</strong>
            </div>
            <input
              type="range"
              min="0.12"
              max="0.88"
              step="0.01"
              :value="config.photoScene.boxX"
              @input="patchPhoto({ boxX: Number(($event.target as HTMLInputElement).value) })"
            />
          </label>

          <label class="slider-item">
            <div class="slider-head">
              <span>招牌垂直高度 Y</span>
              <strong>{{ Math.round(config.photoScene.boxY * 100) }}%</strong>
            </div>
            <input
              type="range"
              min="0.1"
              max="0.85"
              step="0.01"
              :value="config.photoScene.boxY"
              @input="patchPhoto({ boxY: Number(($event.target as HTMLInputElement).value) })"
            />
          </label>

          <label class="slider-item">
            <div class="slider-head">
              <span>招牌宽度占比</span>
              <strong>{{ Math.round(config.photoScene.boxWidth * 100) }}%</strong>
            </div>
            <input
              type="range"
              min="0.05"
              max="2.5"
              step="0.001"
              :value="config.photoScene.boxWidth"
              @input="patchPhoto({ boxWidth: Number(($event.target as HTMLInputElement).value) })"
            />
          </label>

          <label class="slider-item">
            <div class="slider-head">
              <span>透视水平偏角 (Yaw)</span>
              <strong>{{ config.photoScene.yawDeg }}°</strong>
            </div>
            <input
              type="range"
              min="-35"
              max="35"
              step="1"
              :value="config.photoScene.yawDeg"
              @input="patchPhoto({ yawDeg: Number(($event.target as HTMLInputElement).value) })"
            />
          </label>

          <label class="slider-item">
            <div class="slider-head">
              <span>俯仰倾角 (Pitch)</span>
              <strong>{{ config.photoScene.pitchDeg }}°</strong>
            </div>
            <input
              type="range"
              min="-20"
              max="20"
              step="1"
              :value="config.photoScene.pitchDeg"
              @input="patchPhoto({ pitchDeg: Number(($event.target as HTMLInputElement).value) })"
            />
          </label>

          <label class="slider-item">
            <div class="slider-head">
              <span>夜景照片压暗深度</span>
              <strong>{{ Math.round(config.photoScene.nightDarken * 100) }}%</strong>
            </div>
            <input
              type="range"
              min="0.2"
              max="0.95"
              step="0.05"
              :value="config.photoScene.nightDarken"
              @input="patchPhoto({ nightDarken: Number(($event.target as HTMLInputElement).value) })"
            />
          </label>
        </div>
      </div>

      <template v-else-if="config.sceneType !== 'outdoor'">
        <!-- 商业门头专属：8 大行业业态门头样式库 -->
        <template v-if="config.sceneType === 'storefront'">
          <button class="street-jump-banner" @click="selectScene('photo-scene')">
            <span>想要更真实的实际商业街景效果？</span>
            <strong>切换真实街景库 →</strong>
          </button>
          <div class="sub-label">3D 自由旋转业态门头（8 大主流业态）</div>
          <div class="industry-grid">
            <button
              v-for="item in STOREFRONT_STYLES"
              :key="item.id"
              class="industry-card"
              :class="{ active: config.storefrontStyle === item.id }"
              :title="item.desc"
              @click="selectStorefrontStyle(item.id)"
            >
              <div class="ind-top">
                <span class="ind-dot" :style="{ backgroundColor: item.accentHex }"></span>
                <span class="ind-name">{{ item.label }}</span>
              </div>
              <span class="ind-tag">{{ item.tag }}</span>
            </button>
          </div>
        </template>

        <div class="sub-label">门头 / 背景墙材质</div>
        <div class="wall-chips">
          <button
            v-for="w in WALL_OPTIONS"
            :key="w.id"
            class="wall-chip"
            :class="{ active: config.wallMaterial === w.id }"
            @click="patch({ wallMaterial: w.id })"
          >
            {{ w.label }}
          </button>
        </div>
      </template>
      </div>
    </section>
  </aside>
</template>

<style scoped>
.panel {
  position: fixed;
  top: 72px;
  right: 18px;
  max-height: calc(100vh - 90px);
  width: 356px;
  z-index: 20;
  border-radius: 20px;
  padding: 12px;
  overflow-y: auto;
  overscroll-behavior: contain;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.panel-top-bar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 2px 4px 4px;
}

.panel-top-title {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--text-muted);
}

.toggle-all-btn {
  height: 22px;
  padding: 0 8px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-sub);
  font-size: 10.5px;
  cursor: pointer;
  transition: all 0.14s ease;
}

.toggle-all-btn:hover {
  border-color: var(--accent);
  color: var(--accent);
  background: var(--accent-soft);
}

.section {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  border-radius: 13px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.024);
  overflow: hidden;
  transition: border-color 0.16s ease, background 0.16s ease;
}

.section:hover {
  border-color: var(--border-hover);
}

.sec-header {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 11px;
  border: none;
  background: transparent;
  cursor: pointer;
  text-align: left;
  transition: background 0.14s ease;
}

.sec-header:hover {
  background: rgba(255, 255, 255, 0.04);
}

.sec-header-right {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.sec-summary {
  max-width: 118px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  color: var(--text-sub);
  font-size: 10px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sec-chevron {
  color: var(--text-muted);
  flex-shrink: 0;
  transition: transform 0.2s ease, color 0.15s ease;
}

.sec-chevron.rotated {
  transform: rotate(180deg);
  color: var(--accent);
}

.sec-body {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 2px 11px 12px;
  border-top: 1px solid rgba(255, 255, 255, 0.06);
}

.sec-title {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
  font-weight: 650;
  color: var(--accent);
  letter-spacing: 0.03em;
  white-space: nowrap;
  flex-shrink: 0;
}

.seg-tabs {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 4px;
}

.seg-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 7px 2px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.03);
  color: var(--text-sub);
  font-size: 10.5px;
  cursor: pointer;
  transition: all 0.16s ease;
}

.seg-btn:hover {
  border-color: var(--border-hover);
  color: var(--text-main);
}

.seg-btn.active {
  background: var(--accent-soft);
  border-color: var(--accent);
  color: var(--accent);
  font-weight: 600;
}

.input-group,
.image3d-box,
.photo-scene-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 11.5px;
  color: var(--text-muted);
}

.field input {
  height: 35px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-main);
  padding: 0 11px;
  font-size: 13px;
  outline: none;
}

.field input:focus {
  border-color: var(--accent);
}

.font-picker-wrap {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-top: -2px;
}

.font-row {
  display: flex;
  align-items: center;
  gap: 5px;
}

.font-row-label {
  font-size: 10.5px;
  color: var(--text-muted);
  white-space: nowrap;
  flex-shrink: 0;
}

.font-trigger {
  flex: 1;
  min-width: 0;
  height: 28px;
  padding: 0 8px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-main);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  cursor: pointer;
  transition: all 0.14s ease;
}

.font-trigger:hover,
.font-trigger.open {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.font-trigger-name {
  font-size: 11.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sync-font-btn {
  height: 22px;
  padding: 0 6px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-sub);
  font-size: 10px;
  white-space: nowrap;
  cursor: pointer;
  flex-shrink: 0;
}

.sync-font-btn:hover {
  border-color: var(--accent);
  color: var(--accent);
  background: var(--accent-soft);
}

.font-menu {
  border-radius: 11px;
  border: 1px solid var(--border-hover);
  background: rgba(14, 17, 24, 0.97);
  padding: 7px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.45);
}

.font-menu-list {
  max-height: 220px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-right: 2px;
}

.font-option {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: rgba(255, 255, 255, 0.025);
  cursor: pointer;
  text-align: left;
  transition: all 0.14s ease;
}

.font-option:hover {
  border-color: var(--border-hover);
  background: rgba(255, 255, 255, 0.06);
}

.font-option.active {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.font-option-left {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.font-option-preview {
  font-size: 15px;
  line-height: 1.25;
  color: var(--text-main);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.font-option-preview.sub {
  font-size: 13px;
}

.font-option.active .font-option-preview {
  color: var(--accent);
}

.font-option-meta {
  font-size: 9.5px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.font-upload-btn {
  width: 100%;
  height: 28px;
  border-radius: 8px;
  border: 1px dashed var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 11px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  cursor: pointer;
}

.font-upload-btn:hover {
  filter: brightness(1.08);
}

.text-xform-card {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 7px 8px;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(255, 255, 255, 0.025);
}

.xform-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 10.5px;
  color: var(--text-muted);
}

.xform-reset-btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 19px;
  padding: 0 6px;
  border-radius: 5px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text-sub);
  font-size: 10px;
  cursor: pointer;
}

.xform-reset-btn:hover {
  border-color: var(--accent);
  color: var(--accent);
  background: var(--accent-soft);
}

.xform-row {
  display: flex;
  align-items: center;
  gap: 5px;
}

.xform-label {
  width: 24px;
  font-size: 10.5px;
  color: var(--text-sub);
  flex-shrink: 0;
}

.xform-row input[type='range'] {
  flex: 1;
  min-width: 0;
  accent-color: var(--accent);
  cursor: pointer;
}

.xform-mini-btn {
  width: 19px;
  height: 19px;
  border-radius: 5px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-sub);
  display: inline-grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
}

.xform-mini-btn:hover {
  border-color: var(--accent);
  color: var(--accent);
  background: var(--accent-soft);
}

.xform-pct {
  width: 48px;
  height: 19px;
  padding: 0 4px;
  border-radius: 5px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.05);
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 1px;
  font-size: 10px;
  color: var(--text-muted);
  flex-shrink: 0;
}

.xform-pct input {
  width: 30px;
  border: none;
  background: transparent;
  color: var(--text-main);
  font-size: 10.5px;
  font-weight: 600;
  text-align: right;
  outline: none;
  font-variant-numeric: tabular-nums;
  -moz-appearance: textfield;
}

.xform-pct input::-webkit-outer-spin-button,
.xform-pct input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.xform-val {
  width: 48px;
  text-align: right;
  font-size: 10.5px;
  color: var(--text-main);
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}

.hidden {
  display: none;
}

.upload-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.upload-trigger {
  width: 100%;
  min-height: 38px;
  padding: 6px 10px;
  border-radius: 10px;
  border: 1px dashed var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
  font-size: 12px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
}

.photo-btn-row {
  display: grid;
  grid-template-columns: 1.35fr 1fr;
  gap: 6px;
}

.street-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.street-cycle-btns {
  display: inline-flex;
  gap: 4px;
}

.cycle-btn {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-sub);
  display: inline-grid;
  place-items: center;
  cursor: pointer;
}

.cycle-btn:hover {
  border-color: var(--accent);
  color: var(--accent);
  background: var(--accent-soft);
}

.street-dropdown {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.street-trigger {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 6px 9px 6px 6px;
  border-radius: 11px;
  border: 1px solid var(--border-hover);
  background: rgba(255, 255, 255, 0.05);
  cursor: pointer;
  text-align: left;
  transition: all 0.16s ease;
}

.street-trigger:hover,
.street-trigger.open {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.trigger-thumb {
  width: 68px;
  height: 40px;
  border-radius: 7px;
  overflow: hidden;
  flex-shrink: 0;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: #10141c;
}

.trigger-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.trigger-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.trigger-top {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

.trigger-cat {
  padding: 1px 5px;
  border-radius: 4px;
  background: rgba(240, 185, 91, 0.18);
  color: var(--accent);
  font-size: 9.5px;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
}

.trigger-name {
  font-size: 11.5px;
  font-weight: 650;
  color: var(--text-main);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.trigger-tag {
  font-size: 10px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.trigger-arrow {
  color: var(--text-sub);
  flex-shrink: 0;
  transition: transform 0.18s ease;
}

.trigger-arrow.rotated {
  transform: rotate(180deg);
  color: var(--accent);
}

.street-menu {
  border-radius: 12px;
  border: 1px solid var(--border-hover);
  background: rgba(14, 17, 24, 0.96);
  padding: 7px;
  display: flex;
  flex-direction: column;
  gap: 7px;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.45);
}

.street-search-input {
  width: 100%;
  height: 29px;
  padding: 0 9px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-main);
  font-size: 11px;
  outline: none;
}

.street-search-input:focus {
  border-color: var(--accent);
}

.street-empty {
  padding: 16px 8px;
  text-align: center;
  font-size: 11px;
  color: var(--text-muted);
}

.street-group-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.group-pill {
  height: 23px;
  padding: 0 8px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.03);
  color: var(--text-sub);
  font-size: 10.5px;
  cursor: pointer;
}

.group-pill.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}

.street-menu-list {
  max-height: 280px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-right: 2px;
}

.street-option {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 7px 5px 5px;
  border-radius: 9px;
  border: 1px solid transparent;
  background: rgba(255, 255, 255, 0.025);
  cursor: pointer;
  text-align: left;
  transition: all 0.14s ease;
}

.street-option:hover {
  border-color: var(--border-hover);
  background: rgba(255, 255, 255, 0.06);
}

.street-option.active {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.option-thumb {
  width: 64px;
  height: 36px;
  border-radius: 6px;
  overflow: hidden;
  flex-shrink: 0;
  background: #0d1016;
}

.option-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.option-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.option-title-row {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

.option-name {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-main);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.street-option.active .option-name {
  color: var(--accent);
}

.option-cat {
  font-size: 9px;
  padding: 1px 4px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-muted);
  white-space: nowrap;
  flex-shrink: 0;
}

.option-tag {
  font-size: 9.5px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.option-check {
  color: var(--accent);
  flex-shrink: 0;
}

.street-jump-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 7px 10px;
  border-radius: 9px;
  border: 1px solid rgba(240, 185, 91, 0.35);
  background: rgba(240, 185, 91, 0.08);
  color: var(--text-sub);
  font-size: 11px;
  cursor: pointer;
}

.street-jump-banner strong {
  color: var(--accent);
  font-weight: 600;
}

.street-jump-banner:hover {
  border-color: var(--accent);
  background: rgba(240, 185, 91, 0.14);
}

.region-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border-radius: 10px;
  border: 1px solid var(--border-hover);
  background: rgba(255, 255, 255, 0.06);
  color: var(--text-main);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}

.region-btn:hover {
  border-color: var(--accent);
  color: var(--accent);
}

.cutout-preview {
  position: relative;
  width: 100%;
  height: 92px;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid var(--border);
  background: #141820;
  display: grid;
  place-items: center;
}

.cutout-preview img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.cutout-badge {
  position: absolute;
  bottom: 5px;
  right: 6px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(10, 13, 20, 0.78);
  color: var(--accent);
  font-size: 10px;
}

.dual-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
}

.quad-tabs {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 4px;
}

.dual-tabs button,
.quad-tabs button {
  height: 28px;
  padding: 0 6px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.03);
  color: var(--text-sub);
  font-size: 11px;
  cursor: pointer;
}

.dual-tabs button.active,
.quad-tabs button.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}

.tip {
  font-size: 11px;
  color: var(--text-muted);
  line-height: 1.45;
}

.mount-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-sub);
}

.mini-seg {
  display: flex;
  gap: 4px;
}

.mini-seg button {
  padding: 4px 10px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: transparent;
  color: var(--text-sub);
  font-size: 11.5px;
  cursor: pointer;
}

.mini-seg button.active {
  background: var(--accent-soft);
  border-color: var(--accent);
  color: var(--accent);
}

.check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11.5px;
  color: var(--text-sub);
  cursor: pointer;
}

.check-row input {
  accent-color: var(--accent);
}

.craft-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.craft-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 7px 9px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.03);
  cursor: pointer;
  text-align: left;
  transition: all 0.16s ease;
}

.craft-card:hover {
  border-color: var(--border-hover);
}

.craft-card.active {
  background: var(--accent-soft);
  border-color: var(--accent);
}

.craft-name {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-main);
}

.craft-card.active .craft-name {
  color: var(--accent);
}

.craft-desc {
  font-size: 10px;
  color: var(--text-muted);
}

.sub-label {
  font-size: 11px;
  color: var(--text-muted);
  margin-top: 1px;
}

.finish-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}

.finish-item {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 31px;
  padding: 0 8px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.03);
  color: var(--text-sub);
  font-size: 11px;
  cursor: pointer;
}

.finish-item.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--text-main);
}

.finish-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.25);
  flex-shrink: 0;
}

.led-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.led-dot {
  width: 23px;
  height: 23px;
  border-radius: 50%;
  border: 2px solid transparent;
  cursor: pointer;
  box-shadow: 0 0 10px rgba(0, 0, 0, 0.35);
}

.led-dot.active {
  border-color: #ffffff;
  transform: scale(1.14);
}

.color-picker {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 25px;
  padding: 0 8px;
  border-radius: 999px;
  border: 1px solid var(--border);
  font-size: 11px;
  color: var(--text-sub);
  cursor: pointer;
}

.color-picker input {
  width: 14px;
  height: 14px;
  border: none;
  background: transparent;
  cursor: pointer;
}

.sliders {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 2px;
}

.slider-item {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.slider-head {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--text-sub);
}

.slider-head strong {
  color: var(--text-main);
  font-variant-numeric: tabular-nums;
}

.slider-item input[type='range'] {
  width: 100%;
  accent-color: var(--accent);
  cursor: pointer;
}

.scale-tools {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.scale-step-btn {
  width: 21px;
  height: 21px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-sub);
  display: inline-grid;
  place-items: center;
  cursor: pointer;
  user-select: none;
  transition: all 0.14s ease;
}

.scale-step-btn:hover {
  border-color: var(--accent);
  color: var(--accent);
  background: var(--accent-soft);
}

.scale-num-wrap {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 21px;
  padding: 0 5px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.05);
  color: var(--text-main);
  font-size: 11px;
}

.scale-num-wrap:focus-within {
  border-color: var(--accent);
}

.scale-num-wrap input {
  width: 44px;
  border: none;
  background: transparent;
  color: var(--text-main);
  font-size: 11px;
  font-weight: 600;
  text-align: right;
  outline: none;
  font-variant-numeric: tabular-nums;
  -moz-appearance: textfield;
}

.scale-num-wrap input::-webkit-outer-spin-button,
.scale-num-wrap input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.scale-ticks {
  display: flex;
  justify-content: space-between;
  font-size: 9.5px;
  color: var(--text-muted);
  margin-top: -1px;
}

.scene-tabs {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 5px;
}

.scene-btn {
  height: 32px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.03);
  color: var(--text-sub);
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
}

.scene-btn.active {
  background: var(--accent-soft);
  border-color: var(--accent);
  color: var(--accent);
}

.wall-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.industry-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

.industry-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  padding: 7px 8px;
  border-radius: 9px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.03);
  color: var(--text-sub);
  cursor: pointer;
  text-align: left;
  transition: all 0.16s ease;
}

.industry-card:hover {
  border-color: var(--border-hover);
  color: var(--text-main);
}

.industry-card.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--text-main);
}

.ind-top {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

.ind-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.ind-name {
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.industry-card.active .ind-name {
  color: var(--accent);
}

.ind-tag {
  font-size: 9.5px;
  padding: 1px 5px;
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.07);
  color: var(--text-muted);
  white-space: nowrap;
  flex-shrink: 0;
}

.signage-models-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 6px;
  border-top: 1px dashed rgba(255, 255, 255, 0.1);
}

.wall-chip {
  height: 27px;
  padding: 0 9px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.03);
  color: var(--text-sub);
  font-size: 11px;
  cursor: pointer;
}

.wall-chip.active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent);
}

.save-street-wrap {
  margin-top: 6px;
}

.clear-bg-btn {
  height: 36px;
  padding: 0 10px;
  border-radius: 10px;
  border: 1px solid rgba(248, 113, 113, 0.38);
  background: rgba(239, 68, 68, 0.12);
  color: #fca5a5;
  font-size: 11.5px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.16s ease;
}

.clear-bg-btn:hover {
  border-color: #f87171;
  background: rgba(239, 68, 68, 0.22);
  color: #fecaca;
}

.clear-svg-full {
  width: 100%;
  justify-content: center;
  height: 32px;
}

.svg-layer-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 8px 9px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid var(--border);
}

.svg-layer-list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  color: var(--text-sub);
  margin-bottom: 2px;
}

.svg-layer-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.02);
  cursor: pointer;
  transition: all 0.14s ease;
}

.svg-layer-row:hover {
  border-color: var(--border-hover);
}

.svg-layer-row.active {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.svg-layer-row.hiddenLayer {
  opacity: 0.5;
}

.svg-layer-idx {
  font-size: 10px;
  font-weight: 700;
  color: var(--accent);
  font-family: ui-monospace, monospace;
}

.svg-layer-name {
  flex: 1;
  min-width: 0;
  font-size: 11.5px;
  color: var(--text-main);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.svg-layer-badge {
  font-size: 9.5px;
  padding: 1px 5px;
  border-radius: 5px;
  background: rgba(240, 185, 91, 0.25);
  color: var(--accent);
  white-space: nowrap;
}

.svg-layer-icon-btn {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--text-sub);
  display: grid;
  place-items: center;
  cursor: pointer;
}

.svg-layer-icon-btn:hover {
  background: rgba(255, 255, 255, 0.08);
  color: var(--text-main);
}

.svg-layer-icon-btn.danger:hover {
  background: rgba(239, 68, 68, 0.2);
  color: #fca5a5;
}

.svg-override-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px dashed rgba(255, 255, 255, 0.09);
}

.svg-override-select {
  flex: 1;
  min-width: 0;
  height: 26px;
  padding: 0 6px;
  border-radius: 7px;
  border: 1px solid var(--border);
  background: rgba(12, 15, 22, 0.85);
  color: var(--text-main);
  font-size: 11px;
  outline: none;
}

.svg-override-color {
  width: 28px;
  height: 26px;
  padding: 2px;
  border-radius: 7px;
  border: 1px solid var(--border);
  background: rgba(12, 15, 22, 0.85);
  cursor: pointer;
}

.svg-craft-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 9px;
  background: rgba(240, 185, 91, 0.12);
  border: 1px solid rgba(240, 185, 91, 0.42);
  font-size: 11.5px;
  color: #fde68a;
  margin-bottom: 8px;
}

.svg-craft-banner span {
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.field-head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.clear-text-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid rgba(248, 113, 113, 0.38);
  background: rgba(239, 68, 68, 0.12);
  color: #fca5a5;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.clear-text-btn:hover {
  border-color: #f87171;
  background: rgba(239, 68, 68, 0.24);
  color: #fecaca;
}

.save-street-btn {
  width: 100%;
  height: 34px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid rgba(74, 222, 128, 0.45);
  background: rgba(34, 197, 94, 0.14);
  color: #bbf7d0;
  font-size: 11.5px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  transition: all 0.16s ease;
}

.save-street-btn:hover {
  border-color: #4ade80;
  background: rgba(34, 197, 94, 0.24);
  color: #ecfdf5;
}

.save-street-editor {
  display: flex;
  align-items: center;
  gap: 6px;
}

.save-street-input {
  flex: 1;
  min-width: 0;
  height: 32px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--accent);
  background: rgba(12, 15, 22, 0.9);
  color: var(--text-main);
  font-size: 12px;
  outline: none;
}

.save-street-confirm {
  height: 32px;
  padding: 0 11px;
  border-radius: 8px;
  border: 1px solid rgba(74, 222, 128, 0.6);
  background: rgba(34, 197, 94, 0.28);
  color: #dcfce7;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.save-street-cancel {
  height: 32px;
  padding: 0 9px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.04);
  color: var(--text-sub);
  font-size: 11.5px;
  cursor: pointer;
  white-space: nowrap;
}

.option-del-btn {
  width: 24px;
  height: 24px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: rgba(248, 113, 113, 0.72);
  display: grid;
  place-items: center;
  flex-shrink: 0;
  cursor: pointer;
}

.option-del-btn:hover {
  background: rgba(239, 68, 68, 0.16);
  border-color: rgba(248, 113, 113, 0.45);
  color: #fca5a5;
}

@media (max-width: 900px) {
  .panel {
    width: calc(100vw - 24px);
    right: 12px;
    top: auto;
    height: 46vh;
  }
}
</style>
