export type SceneEnvironmentType = 'storefront' | 'lobby' | 'outdoor' | 'photo-scene'

export type SignageSceneStyleType = string

export type SignageModelPresetId =
  | 'none'
  | 'totem-wayfinding'
  | 'blade-round'
  | 'blade-rect'
  | 'hanging-sign'
  | 'directory-wall'
  | 'plaque-door'
  | 'a-frame-stand'
  | 'lawn-sign'

export type StorefrontStyleType =
  | 'cafe'
  | 'chinese-dining'
  | 'tea-beverage'
  | 'fashion-boutique'
  | 'bar-nightlife'
  | 'tech-retail'
  | 'beauty-clinic'
  | 'convenience-mart'

export type TimeOfDay = 'day' | 'dusk' | 'night'

export type WallMaterialType =
  | 'dark-slate'
  | 'brushed-black-alu'
  | 'warm-marble'
  | 'wood-slat'
  | 'concrete'

export type SignageCraftType =
  | 'front-lit'
  | 'trim-lit'
  | 'blister-lit'
  | 'back-lit'
  | 'mini-lit'
  | 'neon'
  | 'pvc-letter'
  | 'crystal-letter'
  | 'metal-solid'

export type ShellFinishType =
  | 'brushed-gold'
  | 'brushed-steel'
  | 'black-titanium'
  | 'rose-gold'
  | 'matte-white'
  | 'matte-black'

export type SignageSourceMode = 'text' | 'image-3d' | 'svg' | 'pylon' | 'model'

export type MountMode = 'wall' | 'ground'

export type ImageCutoutMode = 'auto' | 'remove-white' | 'remove-black' | 'alpha'

export type ImageFaceStyle =
  | 'soft-film-lightbox'
  | 'uv-knife-lightbox'
  | 'blister-lightbox'
  | 'original-color'
  | 'craft-only'

export interface Image3DParams {
  imageDataUrl?: string
  fileName?: string
  cutoutMode: ImageCutoutMode
  threshold: number // 10 ~ 245
  invert: boolean
  smoothness: number // 0 ~ 5
  bevelMm: number // 0 ~ 8 mm
  faceStyle: ImageFaceStyle
  widthMeters: number // 1.5 ~ 6.5 m
  /** 吸塑灯箱横向分块数量（1 ~ 6 块，默认 3 块） */
  blisterPanels?: number
  /** 吸塑面板鼓起高度（cm，1.0 ~ 6.0，默认 2.5） */
  blisterDomeCm?: number
  /** 吸塑文字/Logo 二次吸起厚度（cm，0 ~ 5.0，默认 2.5） */
  blisterTextHeightCm?: number
  /** 吸塑灯箱外圈包边宽度（cm，1.5 ~ 8.0，默认 4.0） */
  blisterFrameCm?: number
}

export interface PhotoSceneParams {
  /** 若使用内置真实商业街景库，则记录对应街景模板 ID；用户自定义上传时为 undefined */
  streetSceneId?: string
  photoDataUrl?: string
  fileName?: string
  /** 实拍图宽高比（宽 / 高） */
  aspectRatio: number
  /** 在实拍图上的归一化招牌安装框（0 ~ 1） */
  boxX: number // 中心 X (0.1 ~ 0.9)
  boxY: number // 中心 Y (0.1 ~ 0.9，从上往下)
  boxWidth: number // 宽度占比 (0.12 ~ 0.9)
  /** 框选招牌区域的归一化高度占比 (0.05 ~ 0.95，灯箱导入自动贴合选区高宽) */
  boxHeight?: number
  /** 四点透视选区的 4 个归一化角点 [左上, 右上, 右下, 左下]，用于灯箱四角精确锁死贴合 */
  quadCorners?: Array<{ x: number; y: number }>
  /** 三轴透视贴合微调（度） */
  yawDeg: number // -35 ~ +35
  pitchDeg: number // -20 ~ +20
  rollDeg: number // -15 ~ +15
  /** 夜景/黄昏自动压暗强度 (0.2 ~ 1.0) */
  nightDarken: number
}

export interface TextLayerTransform {
  /** 独立缩放比例（默认 1.0，支持无极放大缩小） */
  scale: number
  /** 水平左右位移（默认 0，左负右正） */
  offsetX: number
  /** 垂直上下位移（默认 0，下负上正） */
  offsetY: number
  /** 3D 字间距附加比例（单位 em，-0.12 ~ +0.80；默认主字 0，副标 0.13） */
  letterSpacing?: number
}

export interface SvgLayerItem {
  id: string
  fileName: string
  svgContent: string
  scale: number
  offsetX: number
  offsetY: number
  visible: boolean
  /** 可选独立发光工艺覆盖（留空则跟随全局设置） */
  craft?: SignageCraftType
  /** 可选独立壳体材质覆盖（留空则跟随全局设置） */
  shellFinish?: ShellFinishType
  /** 可选独立灯光颜色覆盖（留空则跟随全局设置） */
  ledColor?: string
  /** 可选独立灯光亮度覆盖 */
  ledIntensity?: number
  /** 可选独立字厚 (cm) 覆盖 */
  depthCm?: number
  /** 可选独立离墙距离 (cm) 覆盖 */
  standoffCm?: number
}

export interface SignageConfig {
  presetId: string
  sourceMode: SignageSourceMode
  mountMode: MountMode
  sceneType: SceneEnvironmentType
  storefrontStyle: StorefrontStyleType
  signageSceneStyle: SignageSceneStyleType
  /** 标识场景常用 3D 标牌/导视成品模型（'none' 表示纯立体字/SVG/图片上墙） */
  signageModel: SignageModelPresetId
  wallMaterial: WallMaterialType
  timeOfDay: TimeOfDay
  powerOn: boolean

  // 文本模式参数
  mainText: string
  subText: string
  fontFamily: string
  subFontFamily: string
  mainTextTransform: TextLayerTransform
  subTextTransform: TextLayerTransform
  includeSideLightbox: boolean

  // 图片转 3D 参数建模
  image3d: Image3DParams

  // 现场实拍照片上墙场景参数
  photoScene: PhotoSceneParams

  // 工艺与材质参数
  craft: SignageCraftType
  shellFinish: ShellFinishType
  ledColor: string
  ledIntensity: number // 0.4 ~ 2.5
  depthCm: number // 2 ~ 12 cm
  standoffCm: number // 0 ~ 8 cm (离墙距离)
  scale: number // 无极缩放比例（默认 1.0，支持任意正数连续放大与缩小）

  // SVG 自定义数据
  svgContent?: string
  svgFileName?: string
  svgOffsetX: number
  svgOffsetY: number
  /** 多 SVG 矢量图层列表（复杂门头可同时导入多个 SVG 并独立选中缩放/平移/配色） */
  svgLayers?: SvgLayerItem[]
  /** 当前选中的 SVG 图层 ID */
  activeSvgLayerId?: string

  // 自定义 3D 模型标识
  customModelName?: string
}

export interface SignagePreset {
  id: string
  name: string
  tag: string
  description: string
  config: Partial<SignageConfig>
}
