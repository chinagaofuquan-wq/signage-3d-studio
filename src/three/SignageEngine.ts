import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js'
import { PhysicalCamera, WebGLPathTracer } from 'three-gpu-pathtracer'
import type { SignageConfig, TimeOfDay } from '../types/signage'
import { buildOutdoorPylon, buildVectorSignage } from './SignageBuilder'
import { buildSignageCarrierModel, getSignageModelPresetById } from './SignageModels'
import {
  applyWallPbrToMaterial,
  buildSceneEnvironment,
  getLightingPalette,
  type BuiltEnvironment
} from './EnvironmentBuilder'
import { createPhysicalSkyHDRI } from './PhysicalSkyHDRI'

export type CameraAnglePreset = 'front' | 'perspective' | 'closeup'
export type RenderEngineMode = 'realtime' | 'pathtracing'

export interface CustomCameraPose {
  /** 水平环绕角度（度，-70 ~ +70，0 为正前方） */
  azimuthDeg: number
  /** 俯仰角度（度，-15 ~ +32） */
  elevationDeg: number
  /** 镜头到标识中心距离（米，3.2 ~ 15） */
  distance: number
  /** 目标中心高度偏移（米，-1.5 ~ +1.5） */
  heightOffset: number
}

export interface CameraStateSnapshot {
  position: THREE.Vector3
  target: THREE.Vector3
}

export interface ShowcaseSceneMetrics {
  isPhotoMode: boolean
  photoWallWidth: number
  photoWallHeight: number
  coverDist: number
  fovDeg: number
  signCenter: THREE.Vector3
  signSize: THREE.Vector3
}

export interface PathTracingStatus {
  mode: RenderEngineMode
  samples: number
  targetSamples: number
  isBuildingBvh: boolean
  paused: boolean
  fStop: number
}

interface CameraAnim {
  startPos: THREE.Vector3
  endPos: THREE.Vector3
  startTarget: THREE.Vector3
  endTarget: THREE.Vector3
  elapsed: number
  duration: number
}

export class SignageEngine {
  private container: HTMLElement
  private renderer: THREE.WebGLRenderer
  private scene: THREE.Scene
  private camera: PhysicalCamera
  private controls: OrbitControls
  private composer: EffectComposer
  private bloomPass: UnrealBloomPass

  private pathTracer: WebGLPathTracer
  private renderMode: RenderEngineMode = 'realtime'
  private targetSamples = 128
  private ptPaused = false
  private ptNeedsSceneSync = false
  private isOfflineRendering = false
  private onStatusChange?: (status: PathTracingStatus) => void
  private onCameraChangeEnd?: () => void
  private lastReportedSamples = -1

  private skyHdriCache = new Map<TimeOfDay, THREE.DataTexture>()
  private activeTimeOfDay: TimeOfDay | null = null
  private lastConfig: SignageConfig | null = null

  private hemiLight: THREE.HemisphereLight
  private dirLight: THREE.DirectionalLight

  private currentEnv: BuiltEnvironment | null = null
  private currentSceneType: SignageConfig['sceneType'] | null = null
  private currentStorefrontStyle: SignageConfig['storefrontStyle'] | null = null
  private currentWallMaterial: SignageConfig['wallMaterial'] | null = null
  private lastSignageFingerprint = ''
  private signageGroup: THREE.Group | null = null
  private customModelObject: THREE.Group | null = null
  private customLogoImage: HTMLImageElement | null = null
  private customPhotoTexture: THREE.Texture | null = null
  private customPhotoAspect = 16 / 9

  private dracoLoader: DRACOLoader
  private cameraAnim: CameraAnim | null = null
  private clock = new THREE.Clock()
  private rafId = 0
  private resizeObserver: ResizeObserver

  private videoSessionBackup: {
    origW: number
    origH: number
    origPixelRatio: number
    origAspect: number
    prevMode: RenderEngineMode
    savedCamera: CameraStateSnapshot
    savedConfig: SignageConfig
  } | null = null

  constructor(
    container: HTMLElement,
    callbacks?: {
      onStatusChange?: (status: PathTracingStatus) => void
      onCameraChangeEnd?: () => void
    }
  ) {
    this.container = container
    this.onStatusChange = callbacks?.onStatusChange
    this.onCameraChangeEnd = callbacks?.onCameraChangeEnd

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance'
    })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setSize(container.clientWidth, container.clientHeight)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.06
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    container.appendChild(this.renderer.domElement)

    this.scene = new THREE.Scene()

    // 物理景深相机（继承自 THREE.PerspectiveCamera，实时模式与光追模式共用）
    this.camera = new PhysicalCamera(
      42,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      180
    )
    this.camera.fStop = 16 // 默认全景清晰，可调节大光圈实现单反浅景深虚化
    this.camera.focusDistance = 9.5

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.06
    this.controls.minDistance = 2.0
    this.controls.maxDistance = 26
    this.controls.maxPolarAngle = Math.PI * 0.49
    this.controls.addEventListener('start', () => {
      this.cameraAnim = null
    })
    this.controls.addEventListener('change', () => {
      if (this.renderMode === 'pathtracing' && !this.isOfflineRendering) {
        this.camera.focusDistance = this.camera.position.distanceTo(this.controls.target)
        this.pathTracer.updateCamera()
        this.lastReportedSamples = -1
      }
    })
    this.controls.addEventListener('end', () => {
      if (!this.isOfflineRendering) {
        this.onCameraChangeEnd?.()
      }
    })

    // 实时编辑管线（60fps + Bloom）
    this.composer = new EffectComposer(this.renderer)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight)),
      0.65,
      0.42,
      0.78
    )
    this.composer.addPass(this.bloomPass)
    this.composer.addPass(new OutputPass())

    // GPU 物理路径追踪引擎（WebGLPathTracer）
    this.pathTracer = new WebGLPathTracer(this.renderer)
    this.pathTracer.bounces = 5
    this.pathTracer.transmissiveBounces = 6
    this.pathTracer.filterGlossyFactor = 0.45
    this.pathTracer.multipleImportanceSampling = true
    this.pathTracer.renderDelay = 0
    this.pathTracer.minSamples = 1
    this.pathTracer.fadeDuration = 0
    this.pathTracer.dynamicLowRes = false
    this.pathTracer.rasterizeScene = false
    this.pathTracer.tiles.set(2, 2)
    this.pathTracer.textureSize.set(1024, 1024)

    this.hemiLight = new THREE.HemisphereLight('#2e416a', '#10131b', 0.28)
    this.scene.add(this.hemiLight)

    this.dirLight = new THREE.DirectionalLight('#a8c6ff', 0.32)
    this.dirLight.position.set(6, 15, 12)
    this.dirLight.castShadow = true
    this.dirLight.shadow.mapSize.set(2048, 2048)
    this.dirLight.shadow.camera.near = 1
    this.dirLight.shadow.camera.far = 48
    const d = 14
    this.dirLight.shadow.camera.left = -d
    this.dirLight.shadow.camera.right = d
    this.dirLight.shadow.camera.top = d
    this.dirLight.shadow.camera.bottom = -d
    this.dirLight.shadow.bias = -0.0005
    this.scene.add(this.dirLight)

    this.dracoLoader = new DRACOLoader()
    this.dracoLoader.setDecoderPath(`${import.meta.env.BASE_URL}draco/`)

    this.resizeObserver = new ResizeObserver(() => this.handleResize())
    this.resizeObserver.observe(container)

    this.animate()
  }

  private getSkyHdri(timeOfDay: TimeOfDay): THREE.DataTexture {
    let tex = this.skyHdriCache.get(timeOfDay)
    if (!tex) {
      tex = createPhysicalSkyHDRI(timeOfDay)
      this.skyHdriCache.set(timeOfDay, tex)
    }
    return tex
  }

  private emitStatus(isBuildingBvh = false): void {
    this.onStatusChange?.({
      mode: this.renderMode,
      samples: Math.floor(this.pathTracer.samples),
      targetSamples: this.targetSamples,
      isBuildingBvh,
      paused: this.ptPaused,
      fStop: this.camera.fStop
    })
  }

  getRenderMode(): RenderEngineMode {
    return this.renderMode
  }

  setRenderMode(mode: RenderEngineMode): void {
    if (this.renderMode === mode) return
    this.renderMode = mode
    this.ptPaused = false
    this.applyModeSpecificVisibility()

    if (mode === 'pathtracing') {
      this.syncPathTracerScene()
    } else {
      this.emitStatus(false)
    }
  }

  setTargetSamples(samples: number): void {
    this.targetSamples = Math.max(16, Math.min(1024, samples))
    this.emitStatus(false)
  }

  setPathTracingPaused(paused: boolean): void {
    this.ptPaused = paused
    this.emitStatus(false)
  }

  setCameraFStop(fStop: number): void {
    this.camera.fStop = fStop
    this.camera.focusDistance = this.camera.position.distanceTo(this.controls.target)
    if (this.renderMode === 'pathtracing') {
      this.pathTracer.updateCamera()
      this.lastReportedSamples = -1
    }
    this.emitStatus(false)
  }

  resetPathTracing(): void {
    if (this.renderMode === 'pathtracing') {
      this.ptPaused = false
      this.pathTracer.reset()
      this.lastReportedSamples = -1
      this.emitStatus(false)
    }
  }

  /**
   * 在实时光栅模式与物理路径追踪模式间自动切换辅助平面可见性与真实 LED 物理辐射能量
   */
  private applyModeSpecificVisibility(): void {
    const isPT = this.renderMode === 'pathtracing'
    this.scene.traverse((obj) => {
      if (obj.userData.rasterOnly) {
        obj.visible = !isPT
      }
      if (obj instanceof THREE.Mesh) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        for (const m of mats) {
          if (m instanceof THREE.MeshStandardMaterial && m.userData.isSignageLed) {
            const base = (m.userData.baseEmissive as number) ?? 1.5
            const mult = (m.userData.ptMultiplier as number) ?? 4.5
            m.emissiveIntensity = isPT ? base * mult : base
          }
        }
      }
    })
  }

  private syncPathTracerScene(): void {
    this.emitStatus(true)
    this.applyModeSpecificVisibility()
    this.camera.focusDistance = this.camera.position.distanceTo(this.controls.target)
    this.pathTracer.setScene(this.scene, this.camera)
    this.ptNeedsSceneSync = false
    this.lastReportedSamples = -1
    this.emitStatus(false)
  }

  private computeSignageFingerprint(config: SignageConfig): string {
    return JSON.stringify([
      config.sourceMode,
      config.mountMode,
      config.sceneType,
      config.sceneType === 'lobby' ? config.signageModel : 'none',
      config.powerOn,
      config.mainText,
      config.subText,
      config.fontFamily,
      config.subFontFamily,
      config.mainTextTransform?.letterSpacing ?? 0,
      config.subTextTransform?.letterSpacing ?? 0.13,
      config.includeSideLightbox,
      config.craft,
      config.shellFinish,
      config.ledColor,
      config.ledIntensity,
      config.depthCm,
      config.standoffCm,
      config.svgFileName,
      config.svgContent?.length ?? 0,
      (config.svgLayers ?? []).map((l) => [
        l.id,
        l.svgContent.length,
        l.visible,
        l.craft ?? '',
        l.shellFinish ?? '',
        l.ledColor ?? '',
        l.ledIntensity ?? '',
        l.depthCm ?? '',
        l.standoffCm ?? ''
      ]),
      config.customModelName,
      config.image3d.fileName,
      config.image3d.imageDataUrl?.length ?? 0,
      config.image3d.cutoutMode,
      config.image3d.threshold,
      config.image3d.invert,
      config.image3d.smoothness,
      config.image3d.bevelMm,
      config.image3d.faceStyle,
      config.image3d.widthMeters,
      config.image3d.blisterPanels ?? 3,
      config.image3d.blisterDomeCm ?? 2.5,
      config.image3d.blisterTextHeightCm ?? 2.5,
      config.image3d.blisterFrameCm ?? 4.0,
      config.sceneType === 'photo-scene' || config.sceneType === 'lobby'
        ? JSON.stringify(config.photoScene.quadCorners ?? null)
        : ''
    ])
  }

  /**
   * 加载用户上传的图片供「图片转 3D 建模」实时抠图与彩色贴图使用
   */
  async loadCustomLogoImage(dataUrl: string): Promise<HTMLImageElement> {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('无法解码图片文件，请上传 PNG / JPG / WebP 格式'))
      el.src = dataUrl
    })
    this.customLogoImage = img
    this.lastSignageFingerprint = ''
    return img
  }

  getLoadedLogoImage(): HTMLImageElement | null {
    return this.customLogoImage
  }

  clearCustomLogoImage(): void {
    this.customLogoImage = null
    this.lastSignageFingerprint = ''
  }

  /**
   * 加载用户上传的现场实拍照片并应用为「现场实拍 3D 上墙空间」背景
   */
  async loadCustomPhotoScene(dataUrl: string): Promise<{ aspectRatio: number }> {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('无法读取现场实拍照片'))
      el.src = dataUrl
    })
    const aspectRatio = Math.max(0.6, Math.min(2.6, (img.naturalWidth || 16) / (img.naturalHeight || 9)))
    const tex = new THREE.Texture(img)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    tex.needsUpdate = true

    this.customPhotoTexture?.dispose()
    this.customPhotoTexture = tex
    this.customPhotoAspect = aspectRatio
    // 强制在下次 applyConfig 时重建实景照片环境适配新照片比例
    if (this.currentSceneType === 'photo-scene' || this.currentSceneType === 'lobby') {
      this.currentSceneType = null
    }
    return { aspectRatio }
  }

  /**
   * 清除当前实拍/街景背景贴图，恢复纯净默认背景板
   */
  clearCustomPhotoScene(): void {
    this.customPhotoTexture?.dispose()
    this.customPhotoTexture = null
    this.customPhotoAspect = 16 / 9
    if (this.currentSceneType === 'photo-scene' || this.currentSceneType === 'lobby') {
      this.currentSceneType = null
    }
  }

  applyConfig(config: SignageConfig, recenterCamera = false): void {
    this.lastConfig = { ...config }
    const isPhotoMode = config.sceneType === 'photo-scene' || config.sceneType === 'lobby'
    const sceneChanged = this.currentSceneType !== config.sceneType
    const styleChanged =
      config.sceneType === 'storefront' && this.currentStorefrontStyle !== config.storefrontStyle
    if (sceneChanged || styleChanged || !this.currentEnv) {
      this.rebuildEnvironment(config)
      this.currentWallMaterial = config.wallMaterial
      this.currentStorefrontStyle = config.storefrontStyle
    } else if (
      this.currentEnv.wallMaterialTarget &&
      this.currentWallMaterial !== config.wallMaterial
    ) {
      applyWallPbrToMaterial(this.currentEnv.wallMaterialTarget, config.wallMaterial)
      this.currentWallMaterial = config.wallMaterial
    }

    this.applyLighting(config)

    const nextFingerprint = this.computeSignageFingerprint(config)
    if (sceneChanged || !this.signageGroup || nextFingerprint !== this.lastSignageFingerprint) {
      this.rebuildSignage(config)
      this.lastSignageFingerprint = nextFingerprint
    }

    // 实时同步标识无极缩放与实拍透视变换（免重建网格，60fps 丝滑无极缩放）
    this.applySignageTransform(config)

    if (recenterCamera || sceneChanged) {
      this.setCameraAngle(
        isPhotoMode ? 'front' : 'perspective',
        config,
        !this.currentSceneType
      )
    }
    this.currentSceneType = config.sceneType

    this.applyModeSpecificVisibility()
    if (this.renderMode === 'pathtracing' && !this.isOfflineRendering) {
      this.ptNeedsSceneSync = true
    }
  }

  private applySignageTransform(config: SignageConfig): void {
    if (!this.signageGroup || !this.currentEnv) return
    const safeScale = Math.max(0.01, Number.isFinite(config.scale) ? config.scale : 1)

    // 实时同步「主品牌文字」与「宣传语」两个独立图层的无极缩放与上下左右平移（零网格重建，60fps 丝滑）
    const mainLayer = this.signageGroup.userData.mainTextLayer as THREE.Object3D | undefined
    if (mainLayer && config.mainTextTransform) {
      const baseY = (this.signageGroup.userData.mainBaseY as number) ?? 0
      const mt = config.mainTextTransform
      mainLayer.position.set(mt.offsetX, baseY + mt.offsetY, 0)
      mainLayer.scale.setScalar(Math.max(0.05, Number.isFinite(mt.scale) ? mt.scale : 1))
    }
    const subLayer = this.signageGroup.userData.subTextLayer as THREE.Object3D | undefined
    if (subLayer && config.subTextTransform) {
      const baseY = (this.signageGroup.userData.subBaseY as number) ?? 0
      const st = config.subTextTransform
      subLayer.position.set(st.offsetX, baseY + st.offsetY, 0)
      subLayer.scale.setScalar(Math.max(0.05, Number.isFinite(st.scale) ? st.scale : 1))
    }
    const svgLayersMap = this.signageGroup.userData.svgLayersMap as
      | Record<string, THREE.Object3D>
      | undefined
    if (svgLayersMap && config.svgLayers && config.svgLayers.length > 0) {
      for (const layerItem of config.svgLayers) {
        const obj = svgLayersMap[layerItem.id]
        if (!obj) continue
        obj.position.set(layerItem.offsetX || 0, layerItem.offsetY || 0, 0)
        obj.scale.setScalar(Math.max(0.05, Number.isFinite(layerItem.scale) ? layerItem.scale : 1))
      }
    } else {
      const svgLayer = this.signageGroup.userData.svgLayer as THREE.Object3D | undefined
      if (svgLayer) {
        svgLayer.position.set(config.svgOffsetX || 0, config.svgOffsetY || 0, 0)
      }
    }

    if (
      (config.sceneType === 'photo-scene' || config.sceneType === 'lobby') &&
      this.currentEnv.photoWallSize
    ) {
      const { width: wallW, height: wallH } = this.currentEnv.photoWallSize
      const ps = config.photoScene
      const anchorX = (ps.boxX - 0.5) * wallW
      const anchorY = (1 - ps.boxY) * wallH

      const usingCarrierModel =
        config.sceneType === 'lobby' &&
        config.sourceMode !== 'pylon' &&
        config.sourceMode !== 'model' &&
        Boolean(config.signageModel && config.signageModel !== 'none')

      // 按实拍框选宽度比例 × 用户无极缩放比例连续对齐招牌尺寸（取消上下限卡死）
      const targetSpan = wallW * ps.boxWidth
      const baseSpan = usingCarrierModel
        ? getSignageModelPresetById(config.signageModel).baseSpanMeters
        : config.sourceMode === 'image-3d'
          ? config.image3d.widthMeters
          : 5.0

      const yawRad = THREE.MathUtils.degToRad(ps.yawDeg)
      const pitchRad = THREE.MathUtils.degToRad(ps.pitchDeg)
      const rollRad = THREE.MathUtils.degToRad(ps.rollDeg)

      // 动态防穿模安全景深：斜侧/俯仰透视旋转时自动前移，确保 3D 标识远端绝不穿入照片墙背面
      const halfSpan = (targetSpan * safeScale) / 2
      const halfHeight = halfSpan * 0.42
      const perspClearance =
        halfSpan * Math.abs(Math.sin(yawRad)) + halfHeight * Math.abs(Math.sin(pitchRad))
      const baseFitScale = Math.max(0.01, (targetSpan / Math.max(0.5, baseSpan)) * safeScale)
      const isFlushLightbox =
        !usingCarrierModel &&
        config.sourceMode === 'image-3d' &&
        config.image3d.faceStyle !== 'craft-only'
      const zOffset = usingCarrierModel
        ? Math.max(0.18, 0.52 * baseFitScale) + perspClearance
        : (isFlushLightbox ? 0.004 : 0.045) + perspClearance

      // 透视前移视觉尺寸补偿：保证前移防穿模后在镜头中依然严丝合缝贴合框选宽度
      const halfFov = THREE.MathUtils.degToRad(this.camera.fov / 2)
      const approxCamDist = Math.max(4.5, wallH / 2 / Math.tan(halfFov))
      const depthComp = THREE.MathUtils.clamp((approxCamDist - zOffset) / approxCamDist, 0.55, 1)
      const fitScale = baseFitScale * depthComp

      this.signageGroup.position.set(anchorX, anchorY, zOffset)
      this.signageGroup.rotation.order = 'YXZ'
      this.signageGroup.rotation.set(pitchRad, yawRad, rollRad)

      // 优先：若用户已框选 4 个透视角点，直接将灯箱背面 4 角精确锁死在照片墙 4 个角点上（0 缝隙、100% 贴合）
      const lbGroup = this.signageGroup.children.find(
        (c) => c.userData && c.userData.lightboxOuterSize
      )
      if (
        isFlushLightbox &&
        lbGroup &&
        ps.quadCorners &&
        ps.quadCorners.length === 4
      ) {
        if (!lbGroup.userData.quadWarped) {
          const { width: totalW, height: totalH } = lbGroup.userData.lightboxOuterSize as {
            width: number
            height: number
          }
          const [tlN, trN, brN, blN] = ps.quadCorners
          const tl = { x: (tlN.x - 0.5) * wallW, y: (1 - tlN.y) * wallH }
          const tr = { x: (trN.x - 0.5) * wallW, y: (1 - trN.y) * wallH }
          const br = { x: (brN.x - 0.5) * wallW, y: (1 - brN.y) * wallH }
          const bl = { x: (blN.x - 0.5) * wallW, y: (1 - blN.y) * wallH }

          lbGroup.updateMatrixWorld(true)
          lbGroup.traverse((obj) => {
            if (!(obj instanceof THREE.Mesh) || !obj.geometry) return
            const geo = obj.geometry as THREE.BufferGeometry
            const posAttr = geo.attributes.position
            if (!posAttr) return
            const ox = obj.position.x
            const oy = obj.position.y
            const oz = obj.position.z
            for (let i = 0; i < posAttr.count; i++) {
              const vx = posAttr.getX(i) + ox
              const vy = posAttr.getY(i) + oy
              const vz = posAttr.getZ(i) + oz
              const u = vx / Math.max(0.01, totalW) + 0.5
              const v = 0.5 - vy / Math.max(0.01, totalH)
              const topX = tl.x + (tr.x - tl.x) * u
              const topY = tl.y + (tr.y - tl.y) * u
              const botX = bl.x + (br.x - bl.x) * u
              const botY = bl.y + (br.y - bl.y) * u
              const wx = topX + (botX - topX) * v
              const wy = topY + (botY - topY) * v
              posAttr.setXYZ(i, wx, wy, vz + 0.003)
            }
            obj.position.set(0, 0, 0)
            posAttr.needsUpdate = true
            geo.computeVertexNormals()
            geo.computeBoundingSphere()
          })
          lbGroup.userData.quadWarped = true
        }
        this.signageGroup.position.set(0, 0, 0)
        this.signageGroup.rotation.set(0, 0, 0)
        this.signageGroup.scale.set(1, 1, 1)
        return
      }

      // 兜底：无四点角点时按选区宽/高精确贴合
      const logoImg = this.getLoadedLogoImage()
      const isLightboxAutoFit =
        !usingCarrierModel &&
        config.sourceMode === 'image-3d' &&
        config.image3d.faceStyle !== 'craft-only' &&
        Boolean(ps.boxHeight && ps.boxHeight > 0.04) &&
        Boolean(logoImg)

      if (isLightboxAutoFit && logoImg && ps.boxHeight) {
        const imgW = logoImg.naturalWidth || logoImg.width || 16
        const imgH = Math.max(1, logoImg.naturalHeight || logoImg.height || 9)
        const baseW = Math.max(0.8, config.image3d.widthMeters || 3.8)
        const baseH = baseW / (imgW / imgH)
        const targetH = wallH * ps.boxHeight
        const fitScaleX = Math.max(0.01, (targetSpan / baseW) * safeScale) * depthComp
        const fitScaleY = Math.max(0.01, (targetH / baseH) * safeScale) * depthComp
        this.signageGroup.scale.set(fitScaleX, fitScaleY, fitScaleX)
      } else {
        this.signageGroup.scale.setScalar(fitScale)
      }
      return
    }

    this.signageGroup.scale.setScalar(safeScale)
    if (
      config.sourceMode !== 'pylon' &&
      config.sourceMode !== 'model' &&
      (config.mountMode !== 'wall' || config.sceneType === 'outdoor')
    ) {
      this.signageGroup.position.copy(this.currentEnv.groundAnchor)
      this.signageGroup.position.y += 1.45 * safeScale
    }
  }

  private rebuildEnvironment(config: SignageConfig): void {
    if (this.currentEnv) {
      this.scene.remove(this.currentEnv.group)
      disposeObject3D(this.currentEnv.group)
    }
    this.currentEnv = buildSceneEnvironment(
      config.sceneType,
      config.wallMaterial,
      this.customPhotoTexture,
      {
        ...config.photoScene,
        aspectRatio: this.customPhotoTexture ? this.customPhotoAspect : config.photoScene.aspectRatio
      },
      config.storefrontStyle
    )
    this.scene.add(this.currentEnv.group)
  }

  private applyLighting(config: SignageConfig): void {
    const p = getLightingPalette(config.timeOfDay)

    if (this.activeTimeOfDay !== config.timeOfDay) {
      const hdri = this.getSkyHdri(config.timeOfDay)
      this.scene.environment = hdri
      this.scene.background = hdri
      this.activeTimeOfDay = config.timeOfDay
    }
    this.scene.environmentIntensity = p.envIntensity
    this.scene.backgroundIntensity = p.bgIntensity

    this.hemiLight.intensity = p.hemiIntensity
    this.hemiLight.color.set(p.hemiSky)
    this.hemiLight.groundColor.set(p.hemiGround)

    this.dirLight.intensity = p.dirIntensity
    this.dirLight.color.set(p.dirColor)
    this.dirLight.position.copy(p.dirPos)

    this.renderer.toneMappingExposure = p.exposure
    this.bloomPass.strength = config.powerOn ? p.bloomStrength : p.bloomStrength * 0.18
    this.bloomPass.threshold = p.bloomThreshold

    if (this.currentEnv) {
      for (const light of this.currentEnv.interiorLights) {
        if (light instanceof THREE.PointLight) {
          light.intensity = 12 * p.interiorMult
        } else if (light instanceof THREE.SpotLight) {
          light.intensity = 8.5 * p.interiorMult
        }
      }
      for (const item of this.currentEnv.nightOnlyEmissives) {
        item.mat.emissiveIntensity = item.base * p.interiorMult
      }
      if (this.currentEnv.scallopMat) {
        this.currentEnv.scallopMat.opacity = p.scallopOpacity
      }

      // 现场实拍照片墙：支持白天原图 / 黄昏暖暗 / 夜景自动蓝调压暗模拟！
      if (this.currentEnv.photoWallMat) {
        const darken = config.photoScene.nightDarken
        if (config.timeOfDay === 'day') {
          this.currentEnv.photoWallMat.color.set('#ffffff')
          this.currentEnv.photoWallMat.emissive.set('#ffffff')
          this.currentEnv.photoWallMat.emissiveIntensity = 0.52
        } else if (config.timeOfDay === 'dusk') {
          const factor = 1 - darken * 0.48
          this.currentEnv.photoWallMat.color.setRGB(factor * 0.96, factor * 0.88, factor * 0.92)
          this.currentEnv.photoWallMat.emissive.setRGB(0.85, 0.72, 0.76)
          this.currentEnv.photoWallMat.emissiveIntensity = 0.34 * factor
        } else {
          // night：将白天实拍门头自然压暗为冷蓝夜色，让 3D 发光字和背光脱颖而出
          const factor = Math.max(0.14, 1 - darken * 0.82)
          this.currentEnv.photoWallMat.color.setRGB(factor * 0.76, factor * 0.84, factor * 1.05)
          this.currentEnv.photoWallMat.emissive.setRGB(0.45, 0.56, 0.78)
          this.currentEnv.photoWallMat.emissiveIntensity = 0.24 * factor
        }
      }
    }
  }

  private rebuildSignage(config: SignageConfig): void {
    if (this.signageGroup) {
      this.scene.remove(this.signageGroup)
      if (this.customModelObject && this.customModelObject.parent === this.signageGroup) {
        this.signageGroup.remove(this.customModelObject)
      }
      disposeObject3D(this.signageGroup)
      this.signageGroup = null
    }

    if (!this.currentEnv) return

    let nextGroup: THREE.Group
    if (config.sourceMode === 'pylon') {
      nextGroup = buildOutdoorPylon(config)
      nextGroup.position.copy(this.currentEnv.groundAnchor)
    } else if (config.sourceMode === 'model' && this.customModelObject) {
      nextGroup = new THREE.Group()
      nextGroup.add(this.customModelObject)
      nextGroup.scale.setScalar(config.scale)
      if (config.mountMode === 'wall') {
        nextGroup.position.copy(this.currentEnv.wallAnchor)
        nextGroup.position.z += config.standoffCm * 0.025
      } else {
        nextGroup.position.copy(this.currentEnv.groundAnchor)
      }
    } else if (
      config.sceneType === 'lobby' &&
      config.signageModel &&
      config.signageModel !== 'none'
    ) {
      nextGroup = buildSignageCarrierModel(config)
      nextGroup.position.copy(this.currentEnv.wallAnchor)
    } else {
      nextGroup = buildVectorSignage(config, this.customLogoImage)
      if (config.mountMode === 'wall' && config.sceneType !== 'outdoor') {
        nextGroup.position.copy(this.currentEnv.wallAnchor)
      } else {
        nextGroup.position.copy(this.currentEnv.groundAnchor)
        nextGroup.position.y += 1.45 * config.scale
      }
    }

    this.signageGroup = nextGroup
    this.scene.add(nextGroup)
  }

  async loadCustomModelFile(file: File): Promise<void> {
    const ext = file.name.toLowerCase().split('.').pop()
    const buffer = await file.arrayBuffer()
    let loadedRoot: THREE.Object3D

    if (ext === 'glb' || ext === 'gltf') {
      const gltfLoader = new GLTFLoader()
      gltfLoader.setDRACOLoader(this.dracoLoader)
      const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
        gltfLoader.parse(buffer, '', (res) => resolve(res), (err) => reject(err))
      })
      loadedRoot = gltf.scene
    } else if (ext === 'obj') {
      const objLoader = new OBJLoader()
      const text = new TextDecoder().decode(buffer)
      loadedRoot = objLoader.parse(text)
    } else {
      throw new Error('仅支持 .glb / .gltf / .obj 格式的 3D 模型文件')
    }

    loadedRoot.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true
        obj.receiveShadow = true
      }
    })
    loadedRoot.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(loadedRoot)
    const size = new THREE.Vector3()
    const center = new THREE.Vector3()
    box.getSize(size)
    box.getCenter(center)

    const maxDim = Math.max(size.x, size.y, size.z, 0.001)
    const scale = 3.0 / maxDim

    if (this.customModelObject) {
      disposeObject3D(this.customModelObject)
    }

    const wrapper = new THREE.Group()
    loadedRoot.scale.setScalar(scale)
    loadedRoot.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale)
    wrapper.add(loadedRoot)
    this.customModelObject = wrapper
    this.lastSignageFingerprint = ''
  }

  getCameraState(): CameraStateSnapshot {
    return {
      position: this.camera.position.clone(),
      target: this.controls.target.clone()
    }
  }

  restoreCameraState(snapshot: CameraStateSnapshot): void {
    this.cameraAnim = null
    this.camera.position.copy(snapshot.position)
    this.controls.target.copy(snapshot.target)
    this.controls.update()
    this.camera.focusDistance = this.camera.position.distanceTo(this.controls.target)
    if (this.renderMode === 'pathtracing') {
      this.pathTracer.updateCamera()
    }
  }

  setCameraAngle(preset: CameraAnglePreset, config: SignageConfig, immediate = false): void {
    if (
      (config.sceneType === 'photo-scene' || config.sceneType === 'lobby') &&
      this.currentEnv?.photoWallSize
    ) {
      const { width: wallW, height: wallH } = this.currentEnv.photoWallSize
      const center = new THREE.Vector3(0, wallH / 2, 0)
      const signX = (config.photoScene.boxX - 0.5) * wallW
      const signY = (1 - config.photoScene.boxY) * wallH
      let target = center
      let pos: THREE.Vector3
      const halfFov = THREE.MathUtils.degToRad(this.camera.fov / 2)
      const tanHalfFov = Math.tan(halfFov)
      const fitH = wallH / 2 / tanHalfFov
      const fitW = wallW / 2 / (tanHalfFov * Math.max(0.5, this.camera.aspect))
      const coverDist = Math.min(fitH, fitW) * 0.985

      if (preset === 'closeup') {
        target = new THREE.Vector3(signX, signY, 0)
        pos = new THREE.Vector3(signX + 1.25, signY + 0.25, Math.min(4.6, coverDist * 0.5))
      } else if (preset === 'perspective') {
        pos = new THREE.Vector3(1.85, wallH / 2 - 0.08, Math.max(6.2, coverDist * 0.96))
      } else {
        pos = new THREE.Vector3(0, wallH / 2, Math.max(6.0, coverDist))
      }
      if (immediate || this.renderMode === 'pathtracing') {
        this.cameraAnim = null
        this.camera.position.copy(pos)
        this.controls.target.copy(target)
        this.controls.update()
        this.camera.focusDistance = pos.distanceTo(target)
        if (this.renderMode === 'pathtracing' && !this.isOfflineRendering) {
          this.pathTracer.updateCamera()
        }
      } else {
        this.cameraAnim = {
          startPos: this.camera.position.clone(),
          endPos: pos,
          startTarget: this.controls.target.clone(),
          endTarget: target,
          elapsed: 0,
          duration: 0.85
        }
      }
      return
    }

    const isPylon = config.sourceMode === 'pylon' || config.sceneType === 'outdoor'
    const focusY = isPylon ? 2.75 : config.sceneType === 'storefront' ? 4.05 : 3.2

    const target = new THREE.Vector3(0, focusY, 0)
    let pos: THREE.Vector3

    if (preset === 'front') {
      pos = new THREE.Vector3(0, focusY + (isPylon ? 0.15 : -0.35), isPylon ? 10.2 : 8.8)
    } else if (preset === 'closeup') {
      pos = new THREE.Vector3(2.2, focusY + (isPylon ? 0.35 : 0.65), isPylon ? 5.6 : 4.1)
    } else {
      pos = isPylon
        ? new THREE.Vector3(5.8, 3.2, 9.2)
        : config.sceneType === 'storefront'
          ? new THREE.Vector3(3.9, 3.1, 10.2)
          : new THREE.Vector3(3.4, 2.95, 8.6)
    }

    if (immediate || this.renderMode === 'pathtracing') {
      this.cameraAnim = null
      this.camera.position.copy(pos)
      this.controls.target.copy(target)
      this.controls.update()
      this.camera.focusDistance = pos.distanceTo(target)
      if (this.renderMode === 'pathtracing' && !this.isOfflineRendering) {
        this.pathTracer.updateCamera()
      }
    } else {
      this.cameraAnim = {
        startPos: this.camera.position.clone(),
        endPos: pos,
        startTarget: this.controls.target.clone(),
        endTarget: target,
        elapsed: 0,
        duration: 0.9
      }
    }
  }

  /**
   * 按指定球坐标机位 + 独立配置快照，离屏抓取单帧 3D 结构参考底图（默认高质量 JPEG 体积缩小 20 倍）
   */
  capturePoseSnapshot(
    pose: CustomCameraPose,
    overrideConfig: SignageConfig,
    width = 1280,
    height = 720,
    mimeType: 'image/jpeg' | 'image/png' = 'image/jpeg'
  ): string {
    const savedCam = this.getCameraState()
    const savedCfg = this.lastConfig ? { ...this.lastConfig } : { ...overrideConfig }
    const prevMode = this.renderMode
    const needsConfigSwitch =
      savedCfg.timeOfDay !== overrideConfig.timeOfDay ||
      savedCfg.powerOn !== overrideConfig.powerOn ||
      savedCfg.sceneType !== overrideConfig.sceneType ||
      savedCfg.storefrontStyle !== overrideConfig.storefrontStyle ||
      savedCfg.wallMaterial !== overrideConfig.wallMaterial

    this.isOfflineRendering = true
    try {
      if (needsConfigSwitch) {
        this.applyConfig(overrideConfig, false)
      }

      const isPylon = overrideConfig.sourceMode === 'pylon' || overrideConfig.sceneType === 'outdoor'
      const baseFocusY = isPylon ? 2.75 : overrideConfig.sceneType === 'storefront' ? 4.25 : 3.25
      const target = new THREE.Vector3(0, baseFocusY + pose.heightOffset, 0)

      const az = THREE.MathUtils.degToRad(pose.azimuthDeg)
      const el = THREE.MathUtils.degToRad(pose.elevationDeg)
      const horizontal = Math.cos(el) * pose.distance
      const pos = new THREE.Vector3(
        Math.sin(az) * horizontal,
        Math.max(0.6, target.y + Math.sin(el) * pose.distance),
        Math.cos(az) * horizontal
      )

      this.cameraAnim = null
      this.camera.position.copy(pos)
      this.controls.target.copy(target)
      this.camera.lookAt(target)
      this.camera.updateMatrixWorld(true)

      const canvas = this.renderHighResCanvas(width, height)
      return mimeType === 'image/jpeg'
        ? canvas.toDataURL('image/jpeg', 0.9)
        : canvas.toDataURL('image/png')
    } finally {
      if (needsConfigSwitch) {
        this.applyConfig(savedCfg, false)
      }
      this.restoreCameraState(savedCam)
      this.renderMode = prevMode
      this.isOfflineRendering = false
      if (prevMode === 'pathtracing') {
        this.ptNeedsSceneSync = true
      }
    }
  }

  /**
   * 实时光栅模式超清渲染（毫秒级快速出图）
   */
  renderHighResCanvas(width: number, height: number): HTMLCanvasElement {
    const origW = Math.max(1, this.container.clientWidth)
    const origH = Math.max(1, this.container.clientHeight)
    const origPixelRatio = this.renderer.getPixelRatio()
    const origAspect = this.camera.aspect

    const prevMode = this.renderMode
    this.renderMode = 'realtime'
    this.applyModeSpecificVisibility()

    this.renderer.setPixelRatio(1)
    this.renderer.setSize(width, height, false)
    this.composer.setSize(width, height)
    this.bloomPass.setSize(width, height)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()

    this.composer.render()

    const out = document.createElement('canvas')
    out.width = width
    out.height = height
    const ctx = out.getContext('2d')!
    ctx.drawImage(this.renderer.domElement, 0, 0, width, height)

    // 还原
    this.renderer.setPixelRatio(origPixelRatio)
    this.renderer.setSize(origW, origH, false)
    this.composer.setSize(origW, origH)
    this.bloomPass.setSize(origW, origH)
    this.camera.aspect = origAspect
    this.camera.updateProjectionMatrix()

    this.renderMode = prevMode
    this.applyModeSpecificVisibility()
    if (prevMode === 'realtime') {
      this.composer.render()
    } else {
      this.pathTracer.updateCamera()
    }

    return out
  }

  /**
   * 真正物理路径追踪离线渲染（逐帧蒙特卡洛累积到目标 SPP 后输出无噪点商业实景图）
   */
  async renderPathTracedCanvas(
    width: number,
    height: number,
    samplesTarget: number,
    onSampleProgress?: (current: number, target: number) => void
  ): Promise<HTMLCanvasElement> {
    const origW = Math.max(1, this.container.clientWidth)
    const origH = Math.max(1, this.container.clientHeight)
    const origPixelRatio = this.renderer.getPixelRatio()
    const origAspect = this.camera.aspect
    const prevMode = this.renderMode

    this.isOfflineRendering = true
    this.renderMode = 'pathtracing'
    this.applyModeSpecificVisibility()

    try {
      this.renderer.setPixelRatio(1)
      this.renderer.setSize(width, height, false)
      this.camera.aspect = width / height
      this.camera.focusDistance = this.camera.position.distanceTo(this.controls.target)
      this.camera.updateProjectionMatrix()

      // 离屏光追采用 2×2 分块保证 GPU 不触发超时 (TDR)
      this.pathTracer.tiles.set(2, 2)
      this.pathTracer.setScene(this.scene, this.camera)

      while (this.pathTracer.samples < samplesTarget) {
        this.pathTracer.renderSample()
        onSampleProgress?.(Math.min(samplesTarget, Math.floor(this.pathTracer.samples)), samplesTarget)
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      }

      const out = document.createElement('canvas')
      out.width = width
      out.height = height
      const ctx = out.getContext('2d')!
      ctx.drawImage(this.renderer.domElement, 0, 0, width, height)
      return out
    } finally {
      this.renderer.setPixelRatio(origPixelRatio)
      this.renderer.setSize(origW, origH, false)
      this.composer.setSize(origW, origH)
      this.bloomPass.setSize(origW, origH)
      this.camera.aspect = origAspect
      this.camera.updateProjectionMatrix()

      this.renderMode = prevMode
      this.isOfflineRendering = false
      this.applyModeSpecificVisibility()

      if (prevMode === 'pathtracing' && this.lastConfig) {
        this.ptNeedsSceneSync = true
      } else {
        this.composer.render()
      }
      this.emitStatus(false)
    }
  }

  /**
   * 获取当前场景与 3D 标识包围盒尺寸，用于自动运镜智能构图与防穿帮边界计算
   */
  getShowcaseSceneMetrics(config: SignageConfig, targetAspect = 16 / 9): ShowcaseSceneMetrics {
    const isPhotoMode =
      (config.sceneType === 'photo-scene' || config.sceneType === 'lobby') &&
      Boolean(this.currentEnv?.photoWallSize)
    const wallW = this.currentEnv?.photoWallSize?.width ?? 16
    const wallH = this.currentEnv?.photoWallSize?.height ?? 9
    const halfFov = THREE.MathUtils.degToRad(this.camera.fov / 2)
    const tanHalfFov = Math.tan(halfFov)
    const fitH = wallH / 2 / tanHalfFov
    const fitW = wallW / 2 / (tanHalfFov * Math.max(0.5, targetAspect))
    const coverDist = Math.min(fitH, fitW) * 0.985

    const signCenter = new THREE.Vector3()
    const signSize = new THREE.Vector3(3.6, 1.1, 0.25)

    if (this.signageGroup) {
      this.signageGroup.updateMatrixWorld(true)
      const box = new THREE.Box3().setFromObject(this.signageGroup)
      if (!box.isEmpty()) {
        box.getCenter(signCenter)
        box.getSize(signSize)
      }
    }

    if (signSize.lengthSq() < 0.001) {
      if (isPhotoMode) {
        signCenter.set(
          (config.photoScene.boxX - 0.5) * wallW,
          (1 - config.photoScene.boxY) * wallH,
          0.05
        )
      } else {
        const isPylon = config.sourceMode === 'pylon' || config.sceneType === 'outdoor'
        signCenter.set(0, isPylon ? 2.75 : config.sceneType === 'storefront' ? 4.05 : 3.2, 0)
      }
    }

    return {
      isPhotoMode,
      photoWallWidth: wallW,
      photoWallHeight: wallH,
      coverDist,
      fovDeg: this.camera.fov,
      signCenter,
      signSize
    }
  }

  /**
   * 开启固定分辨率 60fps 电影运镜录制会话（单次分配帧缓冲，避免逐帧 resize 掉帧）
   */
  beginVideoRecordingSession(
    width: number,
    height: number,
    baseConfig: SignageConfig,
    forcePowerOnMesh = false
  ): void {
    if (this.videoSessionBackup) {
      this.endVideoRecordingSession()
    }

    const origW = Math.max(1, this.container.clientWidth)
    const origH = Math.max(1, this.container.clientHeight)
    const origPixelRatio = this.renderer.getPixelRatio()
    const origAspect = this.camera.aspect
    const prevMode = this.renderMode
    const savedCamera = this.getCameraState()
    const savedConfig: SignageConfig = {
      ...baseConfig,
      mainTextTransform: { ...baseConfig.mainTextTransform },
      subTextTransform: { ...baseConfig.subTextTransform },
      image3d: { ...baseConfig.image3d },
      photoScene: { ...baseConfig.photoScene }
    }

    this.videoSessionBackup = {
      origW,
      origH,
      origPixelRatio,
      origAspect,
      prevMode,
      savedCamera,
      savedConfig
    }

    this.isOfflineRendering = true
    this.cameraAnim = null
    this.renderMode = 'realtime'

    if (forcePowerOnMesh && !baseConfig.powerOn) {
      this.applyConfig({ ...savedConfig, powerOn: true }, false)
    } else {
      this.applyModeSpecificVisibility()
    }

    this.renderer.setPixelRatio(1)
    this.renderer.setSize(width, height, false)
    this.composer.setSize(width, height)
    this.bloomPass.setSize(width, height)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }

  /**
   * 渲染单帧自动运镜画面（支持连续平滑日→昏→夜光影渐变与 LED 无极调光亮灯）
   */
  renderVideoRecordingFrame(
    cameraPos: THREE.Vector3,
    cameraTarget: THREE.Vector3,
    dayNightPhase: number | null,
    ledDimmer: number | null,
    baseConfig: SignageConfig
  ): HTMLCanvasElement {
    this.camera.position.copy(cameraPos)
    this.controls.target.copy(cameraTarget)
    this.camera.lookAt(cameraTarget)
    this.camera.focusDistance = cameraPos.distanceTo(cameraTarget)
    this.camera.updateMatrixWorld(true)

    if (dayNightPhase !== null) {
      this.applyContinuousDayNightMix(dayNightPhase, ledDimmer ?? 1, baseConfig)
    } else if (ledDimmer !== null) {
      this.applySignageLedDimmer(ledDimmer)
    }

    this.composer.render()
    return this.renderer.domElement
  }

  /**
   * 结束录制会话并无损还原窗口尺寸、渲染模式、材质亮度与相机视角
   */
  endVideoRecordingSession(): void {
    const backup = this.videoSessionBackup
    if (!backup) return
    this.videoSessionBackup = null

    this.renderer.setPixelRatio(backup.origPixelRatio)
    this.renderer.setSize(backup.origW, backup.origH, false)
    this.composer.setSize(backup.origW, backup.origH)
    this.bloomPass.setSize(backup.origW, backup.origH)
    this.camera.aspect = backup.origAspect
    this.camera.updateProjectionMatrix()

    // 强制恢复原始材质与灯光状态
    this.lastSignageFingerprint = ''
    this.activeTimeOfDay = null
    this.applyConfig(backup.savedConfig, false)
    this.restoreCameraState(backup.savedCamera)

    this.renderMode = backup.prevMode
    this.isOfflineRendering = false
    this.applyModeSpecificVisibility()

    if (backup.prevMode === 'pathtracing') {
      this.ptNeedsSceneSync = true
    } else {
      this.composer.render()
    }
    this.emitStatus(false)
  }

  /**
   * 连续插值日间 (0) → 黄昏 (0.5) → 夜景 (1.0) 全局光照与实景门头夜色压暗
   */
  private applyContinuousDayNightMix(
    phaseRaw: number,
    ledDimmerRaw: number,
    config: SignageConfig
  ): void {
    const phase = THREE.MathUtils.clamp(phaseRaw, 0, 1)
    const ledDimmer = THREE.MathUtils.clamp(ledDimmerRaw, 0, 1)

    const pDay = getLightingPalette('day')
    const pDusk = getLightingPalette('dusk')
    const pNight = getLightingPalette('night')

    const fromP = phase < 0.5 ? pDay : pDusk
    const toP = phase < 0.5 ? pDusk : pNight
    const segT = phase < 0.5 ? phase * 2 : (phase - 0.5) * 2
    const t = segT * segT * (3 - 2 * segT)

    // 切换最接近阶段的天空 HDRI 反射贴图，同时连续插值强度消除跳变
    const targetSky: TimeOfDay = phase < 0.32 ? 'day' : phase < 0.72 ? 'dusk' : 'night'
    if (this.activeTimeOfDay !== targetSky) {
      const hdri = this.getSkyHdri(targetSky)
      this.scene.environment = hdri
      this.scene.background = hdri
      this.activeTimeOfDay = targetSky
    }

    this.scene.environmentIntensity = THREE.MathUtils.lerp(fromP.envIntensity, toP.envIntensity, t)
    this.scene.backgroundIntensity = THREE.MathUtils.lerp(fromP.bgIntensity, toP.bgIntensity, t)

    this.hemiLight.intensity = THREE.MathUtils.lerp(fromP.hemiIntensity, toP.hemiIntensity, t)
    this.hemiLight.color.set(fromP.hemiSky).lerp(new THREE.Color(toP.hemiSky), t)
    this.hemiLight.groundColor.set(fromP.hemiGround).lerp(new THREE.Color(toP.hemiGround), t)

    this.dirLight.intensity = THREE.MathUtils.lerp(fromP.dirIntensity, toP.dirIntensity, t)
    this.dirLight.color.set(fromP.dirColor).lerp(new THREE.Color(toP.dirColor), t)
    this.dirLight.position.lerpVectors(fromP.dirPos, toP.dirPos, t)

    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(fromP.exposure, toP.exposure, t)
    const baseBloom = THREE.MathUtils.lerp(fromP.bloomStrength, toP.bloomStrength, t)
    this.bloomPass.strength = baseBloom * THREE.MathUtils.lerp(0.22, 1.0, ledDimmer)
    this.bloomPass.threshold = THREE.MathUtils.lerp(fromP.bloomThreshold, toP.bloomThreshold, t)

    const interiorMult = THREE.MathUtils.lerp(fromP.interiorMult, toP.interiorMult, t)
    const scallopOp = THREE.MathUtils.lerp(fromP.scallopOpacity, toP.scallopOpacity, t)

    if (this.currentEnv) {
      for (const light of this.currentEnv.interiorLights) {
        if (light instanceof THREE.PointLight) {
          light.intensity = 12 * interiorMult
        } else if (light instanceof THREE.SpotLight) {
          light.intensity = 8.5 * interiorMult
        }
      }
      for (const item of this.currentEnv.nightOnlyEmissives) {
        item.mat.emissiveIntensity = item.base * interiorMult
      }
      if (this.currentEnv.scallopMat) {
        this.currentEnv.scallopMat.opacity = scallopOp
      }
      if (this.currentEnv.photoWallMat) {
        const darken = config.photoScene.nightDarken
        const duskFactor = 1 - darken * 0.48
        const nightFactor = Math.max(0.14, 1 - darken * 0.82)

        const dayCol = new THREE.Color(1, 1, 1)
        const duskCol = new THREE.Color(duskFactor * 0.96, duskFactor * 0.88, duskFactor * 0.92)
        const nightCol = new THREE.Color(nightFactor * 0.76, nightFactor * 0.84, nightFactor * 1.05)

        const dayEm = new THREE.Color(1, 1, 1)
        const duskEm = new THREE.Color(0.85, 0.72, 0.76)
        const nightEm = new THREE.Color(0.45, 0.56, 0.78)

        const wallCol = phase < 0.5 ? dayCol.lerp(duskCol, t) : duskCol.lerp(nightCol, t)
        const wallEm = phase < 0.5 ? dayEm.lerp(duskEm, t) : duskEm.lerp(nightEm, t)
        const wallEmInt =
          phase < 0.5
            ? THREE.MathUtils.lerp(0.52, 0.34 * duskFactor, t)
            : THREE.MathUtils.lerp(0.34 * duskFactor, 0.24 * nightFactor, t)

        this.currentEnv.photoWallMat.color.copy(wallCol)
        this.currentEnv.photoWallMat.emissive.copy(wallEm)
        this.currentEnv.photoWallMat.emissiveIntensity = wallEmInt
      }
    }

    this.applySignageLedDimmer(ledDimmer)
  }

  private applySignageLedDimmer(dimmerRaw: number): void {
    if (!this.signageGroup) return
    const dimmer = THREE.MathUtils.clamp(dimmerRaw, 0, 1)
    this.signageGroup.traverse((obj) => {
      if (obj instanceof THREE.PointLight) {
        if (obj.userData._origVideoIntensity === undefined) {
          obj.userData._origVideoIntensity = obj.intensity
        }
        obj.intensity = (obj.userData._origVideoIntensity as number) * dimmer
      } else if (obj instanceof THREE.Mesh) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
        for (const m of mats) {
          if (!m) continue
          if (m instanceof THREE.MeshStandardMaterial && (m.userData.isSignageLed || m.emissiveIntensity > 0)) {
            if (m.userData._origVideoEmissive === undefined) {
              m.userData._origVideoEmissive = m.emissiveIntensity
              m.userData._origVideoColor = m.color.clone()
            }
            const origEm = m.userData._origVideoEmissive as number
            const origCol = m.userData._origVideoColor as THREE.Color
            m.emissiveIntensity = origEm * dimmer
            if (m.userData.isSignageLed) {
              const unlitAcrylic = origCol.clone().lerp(new THREE.Color('#dfe4ec'), 0.65)
              m.color.copy(unlitAcrylic).lerp(origCol, dimmer)
            }
          } else if (m instanceof THREE.MeshBasicMaterial && obj.userData.rasterOnly) {
            if (m.userData._origVideoOpacity === undefined) {
              m.userData._origVideoOpacity = m.opacity
            }
            m.opacity = (m.userData._origVideoOpacity as number) * dimmer
          }
        }
      }
    })
  }

  private handleResize(): void {
    if (this.isOfflineRendering) return
    const w = Math.max(1, this.container.clientWidth)
    const h = Math.max(1, this.container.clientHeight)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h)
    this.composer.setSize(w, h)
    this.bloomPass.setSize(w, h)
    if (this.renderMode === 'pathtracing') {
      this.pathTracer.updateCamera()
    }
  }

  private animate = (): void => {
    this.rafId = requestAnimationFrame(this.animate)
    if (this.isOfflineRendering) return

    const delta = Math.min(0.05, this.clock.getDelta())

    if (this.cameraAnim) {
      this.cameraAnim.elapsed += delta
      const raw = Math.min(1, this.cameraAnim.elapsed / this.cameraAnim.duration)
      const t = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2
      this.camera.position.lerpVectors(this.cameraAnim.startPos, this.cameraAnim.endPos, t)
      this.controls.target.lerpVectors(this.cameraAnim.startTarget, this.cameraAnim.endTarget, t)
      if (raw >= 1) this.cameraAnim = null
    }

    this.controls.update()

    if (this.renderMode === 'pathtracing') {
      if (this.ptNeedsSceneSync) {
        this.syncPathTracerScene()
      }
      if (!this.ptPaused && this.pathTracer.samples < this.targetSamples) {
        this.pathTracer.renderSample()
        const cur = Math.floor(this.pathTracer.samples)
        if (cur !== this.lastReportedSamples) {
          this.lastReportedSamples = cur
          this.emitStatus(false)
        }
      }
    } else {
      this.composer.render()
    }
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId)
    this.resizeObserver.disconnect()
    if (this.currentEnv) disposeObject3D(this.currentEnv.group)
    if (this.signageGroup) disposeObject3D(this.signageGroup)
    if (this.customModelObject) disposeObject3D(this.customModelObject)
    this.customPhotoTexture?.dispose()
    this.customPhotoTexture = null
    for (const tex of this.skyHdriCache.values()) {
      tex.dispose()
    }
    this.skyHdriCache.clear()
    try {
      this.pathTracer.dispose()
    } catch {
      // three-gpu-pathtracer 0.0.23 dispose 内部字段兼容保护
    }
    this.composer.dispose()
    this.controls.dispose()
    this.dracoLoader.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}

function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose()
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
      for (const mat of mats) {
        if (!mat) continue
        for (const val of Object.values(mat)) {
          if (val instanceof THREE.Texture) val.dispose()
        }
        mat.dispose()
      }
    }
  })
}
