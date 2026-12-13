import * as THREE from 'three'
import type {
  ShellFinishType,
  SignageConfig,
  SignagePreset
} from '../types/signage'
import {
  vectorizeImageElementToShapes,
  vectorizeSvgToShapes,
  vectorizeTextLayers,
  type VectorizedResult
} from './ShapeVectorizer'
import { getBrushedMetalBumpTexture } from './PbrTextures'
import {
  DEFAULT_MAIN_FONT,
  DEFAULT_SUB_FONT,
  getRecommendedFontWeight
} from './FontCatalog'

const STREET_BASE = `${import.meta.env.BASE_URL}street-scenes/`

export const SIGNAGE_PRESETS: SignagePreset[] = [
  {
    id: 'street-cafe-case',
    name: '安福路咖啡实景',
    tag: '真实街景 · 背发光字',
    description: '梧桐树影真实商业街景底图，深灰岩板门头配香槟金背打光字，支持日夜光影实时切换。',
    config: {
      sourceMode: 'text',
      mountMode: 'wall',
      sceneType: 'photo-scene',
      storefrontStyle: 'cafe',
      wallMaterial: 'dark-slate',
      timeOfDay: 'night',
      powerOn: true,
      mainText: '星辰咖啡',
      subText: 'STARLIGHT COFFEE',
      craft: 'back-lit',
      shellFinish: 'brushed-gold',
      ledColor: '#ffd28a',
      ledIntensity: 1.45,
      depthCm: 5,
      standoffCm: 4,
      scale: 1,
      includeSideLightbox: false,
      photoScene: {
        streetSceneId: 'street-cafe',
        photoDataUrl: `${STREET_BASE}street-cafe.jpg`,
        fileName: '安福路精品咖啡街景',
        aspectRatio: 16 / 9,
        boxX: 0.505,
        boxY: 0.335,
        boxWidth: 0.56,
        yawDeg: 0,
        pitchDeg: 0,
        rollDeg: 0,
        nightDarken: 0.7
      }
    }
  },
  {
    id: 'street-chinese-case',
    name: '新中式茶楼实景',
    tag: '真实街景 · 精雕发光',
    description: '真实黛瓦飞檐、红丝宫灯与木格花窗街景门头，搭配暖金拉丝立体字彰显东方雅致气质。',
    config: {
      sourceMode: 'text',
      mountMode: 'wall',
      sceneType: 'photo-scene',
      storefrontStyle: 'chinese-dining',
      wallMaterial: 'dark-slate',
      timeOfDay: 'dusk',
      powerOn: true,
      mainText: '青岚茶叙',
      subText: 'QINGLAN TEA HOUSE',
      craft: 'back-lit',
      shellFinish: 'brushed-gold',
      ledColor: '#ffd28a',
      ledIntensity: 1.5,
      depthCm: 5.5,
      standoffCm: 3.5,
      scale: 1,
      includeSideLightbox: false,
      photoScene: {
        streetSceneId: 'street-chinese',
        photoDataUrl: `${STREET_BASE}street-chinese.jpg`,
        fileName: '新中式餐饮茶楼街景',
        aspectRatio: 16 / 9,
        boxX: 0.5,
        boxY: 0.355,
        boxWidth: 0.44,
        yawDeg: 0,
        pitchDeg: 0,
        rollDeg: 0,
        nightDarken: 0.68
      }
    }
  },
  {
    id: 'street-bar-case',
    name: '夜经济酒吧街景',
    tag: '真实街景 · 柔性霓虹',
    description: '红砖夜街工业风深炭黑大门头，配透明亚克力背板高饱和赛博粉立体霓虹灯牌。',
    config: {
      sourceMode: 'text',
      mountMode: 'wall',
      sceneType: 'photo-scene',
      storefrontStyle: 'bar-nightlife',
      wallMaterial: 'brushed-black-alu',
      timeOfDay: 'night',
      powerOn: true,
      mainText: 'NIGHT LAB',
      subText: '深夜微醺研究所',
      craft: 'neon',
      shellFinish: 'black-titanium',
      ledColor: '#ff4fa3',
      ledIntensity: 1.28,
      depthCm: 3.5,
      standoffCm: 3.5,
      scale: 1,
      includeSideLightbox: false,
      photoScene: {
        streetSceneId: 'street-bar',
        photoDataUrl: `${STREET_BASE}street-bar.jpg`,
        fileName: '夜经济工业风酒吧街景',
        aspectRatio: 16 / 9,
        boxX: 0.5,
        boxY: 0.27,
        boxWidth: 0.58,
        yawDeg: 0,
        pitchDeg: 0,
        rollDeg: 0,
        nightDarken: 0.35
      }
    }
  },
  {
    id: 'outdoor-pylon',
    name: '商业广场精神堡垒',
    tag: '3D 全景 · 户外导视',
    description: '大型现代精神堡垒与发光导视立牌，适用于产业园区、商业综合体及售楼处入口。',
    config: {
      sourceMode: 'pylon',
      mountMode: 'ground',
      sceneType: 'outdoor',
      wallMaterial: 'concrete',
      timeOfDay: 'night',
      powerOn: true,
      mainText: '未来之城',
      subText: 'FUTURE PLAZA',
      craft: 'front-lit',
      shellFinish: 'black-titanium',
      ledColor: '#ffd480',
      ledIntensity: 1.4,
      depthCm: 6,
      standoffCm: 0,
      scale: 1,
      includeSideLightbox: false
    }
  }
]

export const DEFAULT_SIGNAGE_CONFIG: SignageConfig = {
  presetId: 'street-cafe-case',
  sourceMode: 'text',
  mountMode: 'wall',
  sceneType: 'photo-scene',
  storefrontStyle: 'cafe',
  signageSceneStyle: 'signage-park-gate',
  signageModel: 'none',
  wallMaterial: 'dark-slate',
  timeOfDay: 'night',
  powerOn: true,
  mainText: '星辰咖啡',
  subText: 'STARLIGHT COFFEE',
  fontFamily: DEFAULT_MAIN_FONT,
  subFontFamily: DEFAULT_SUB_FONT,
  mainTextTransform: {
    scale: 1,
    offsetX: 0,
    offsetY: 0
  },
  subTextTransform: {
    scale: 1,
    offsetX: 0,
    offsetY: 0
  },
  includeSideLightbox: false,
  image3d: {
    cutoutMode: 'auto',
    threshold: 215,
    invert: false,
    smoothness: 2,
    bevelMm: 2.5,
    faceStyle: 'soft-film-lightbox',
    widthMeters: 4.2,
    blisterPanels: 3,
    blisterDomeCm: 2.5,
    blisterTextHeightCm: 2.5,
    blisterFrameCm: 4.0
  },
  photoScene: {
    streetSceneId: 'street-cafe',
    photoDataUrl: `${STREET_BASE}street-cafe.jpg`,
    fileName: '安福路精品咖啡街景',
    aspectRatio: 16 / 9,
    boxX: 0.505,
    boxY: 0.335,
    boxWidth: 0.56,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.7
  },
  craft: 'back-lit',
  shellFinish: 'brushed-gold',
  ledColor: '#ffd28a',
  ledIntensity: 1.45,
  depthCm: 5,
  standoffCm: 4,
  scale: 1,
  svgOffsetX: 0,
  svgOffsetY: 0
}

export function createShellMaterial(finish: ShellFinishType): THREE.MeshStandardMaterial {
  const brushedBump = getBrushedMetalBumpTexture()
  switch (finish) {
    case 'brushed-gold':
      return new THREE.MeshStandardMaterial({
        color: new THREE.Color('#e0bc73'),
        metalness: 0.92,
        roughness: 0.24,
        bumpMap: brushedBump,
        bumpScale: 0.008
      })
    case 'brushed-steel':
      return new THREE.MeshStandardMaterial({
        color: new THREE.Color('#dde3ea'),
        metalness: 0.94,
        roughness: 0.22,
        bumpMap: brushedBump,
        bumpScale: 0.008
      })
    case 'black-titanium':
      return new THREE.MeshStandardMaterial({
        color: new THREE.Color('#242832'),
        metalness: 0.88,
        roughness: 0.24,
        bumpMap: brushedBump,
        bumpScale: 0.006
      })
    case 'rose-gold':
      return new THREE.MeshStandardMaterial({
        color: new THREE.Color('#df9b85'),
        metalness: 0.9,
        roughness: 0.23,
        bumpMap: brushedBump,
        bumpScale: 0.008
      })
    case 'matte-white':
      return new THREE.MeshStandardMaterial({
        color: new THREE.Color('#f2f3f5'),
        metalness: 0.08,
        roughness: 0.42
      })
    case 'matte-black':
      return new THREE.MeshStandardMaterial({
        color: new THREE.Color('#191b20'),
        metalness: 0.15,
        roughness: 0.52
      })
  }
}

export function createLedMaterial(
  colorHex: string,
  intensity: number,
  powerOn: boolean,
  isNeon = false
): THREE.MeshStandardMaterial {
  const baseColor = new THREE.Color(colorHex)
  if (!powerOn) {
    // 断电时呈现柔和半透乳白或浅着色亚克力质感
    const offColor = baseColor.clone().lerp(new THREE.Color('#eaeef2'), 0.72)
    return new THREE.MeshStandardMaterial({
      color: offColor,
      emissive: new THREE.Color('#000000'),
      emissiveIntensity: 0,
      roughness: 0.18,
      metalness: 0.05
    })
  }

  const litFace = baseColor.clone().lerp(new THREE.Color('#ffffff'), isNeon ? 0.45 : 0.32)
  const baseIntensity = intensity * (isNeon ? 2.1 : 1.45)
  const mat = new THREE.MeshStandardMaterial({
    color: litFace,
    emissive: baseColor,
    emissiveIntensity: baseIntensity,
    roughness: 0.15,
    metalness: 0.02,
    toneMapped: false
  })
  mat.userData.isSignageLed = true
  mat.userData.baseEmissive = baseIntensity
  mat.userData.ptMultiplier = isNeon ? 5.5 : 4.2
  return mat
}

/**
 * 为 ExtrudeGeometry 生成 0~1 归一化正面平面 UV，确保原图彩色纹理严丝合缝贴合 3D 轮廓正面
 */
function normalizePlanarUV(
  geo: THREE.BufferGeometry,
  minX: number,
  width: number,
  minY: number,
  height: number
): void {
  const pos = geo.attributes.position
  const uv = geo.attributes.uv
  if (!pos || !uv) return
  const safeW = Math.max(0.0001, width)
  const safeH = Math.max(0.0001, height)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    uv.setXY(i, (x - minX) / safeW, (y - minY) / safeH)
  }
  uv.needsUpdate = true
}

/**
 * 根据单组矢量化轮廓，按当前工艺与材质生成独立 3D 立体标识子图层
 */
function buildCraftLayer(
  vectorized: VectorizedResult,
  config: SignageConfig,
  shellMat: THREE.MeshStandardMaterial,
  ledMat: THREE.MeshStandardMaterial,
  options: { includeWashLight: boolean; isSubLine?: boolean }
): THREE.Group {
  const layer = new THREE.Group()
  const { shapes, width, height, minX, minY, glowCanvas, colorCanvas } = vectorized
  if (!shapes.length) return layer

  // 单位换算：1 cm ≈ 0.028 场景单位，视觉层次清晰
  const depth = Math.max(0.05, config.depthCm * 0.028)
  const bevelMm = config.sourceMode === 'image-3d' ? config.image3d.bevelMm : 2.5
  const bevelThickness = Math.max(0, bevelMm * 0.0055)
  const bevelSize = Math.max(0, bevelMm * 0.004)
  const bevelEnabled = bevelMm > 0.2

  const standoff =
    config.craft === 'back-lit'
      ? Math.max(0.08, config.standoffCm * 0.028)
      : config.craft === 'neon'
        ? Math.max(0.06, config.standoffCm * 0.024)
        : config.standoffCm * 0.02

  // 图片建模 · 保留原图彩色正面模式（彩色亚克力吸塑灯箱 / UV 立体标牌）
  if (
    config.sourceMode === 'image-3d' &&
    config.image3d.faceStyle === 'original-color' &&
    colorCanvas
  ) {
    const colorTex = new THREE.CanvasTexture(colorCanvas)
    colorTex.colorSpace = THREE.SRGBColorSpace
    colorTex.anisotropy = 8

    const isFrontLit =
      config.powerOn &&
      (config.craft === 'front-lit' ||
        config.craft === 'trim-lit' ||
        config.craft === 'blister-lit' ||
        config.craft === 'mini-lit' ||
        config.craft === 'neon')
    const baseEmissive = isFrontLit ? Math.min(1.65, config.ledIntensity * 0.9) : 0

    const colorFaceMat = new THREE.MeshStandardMaterial({
      map: colorTex,
      emissive: isFrontLit ? new THREE.Color('#ffffff') : new THREE.Color('#000000'),
      emissiveMap: isFrontLit ? colorTex : null,
      emissiveIntensity: baseEmissive,
      roughness: 0.22,
      metalness: 0.06
    })
    if (isFrontLit) {
      colorFaceMat.userData.isSignageLed = true
      colorFaceMat.userData.baseEmissive = baseEmissive
      colorFaceMat.userData.ptMultiplier = 3.2
    }

    const bodyGeo = new THREE.ExtrudeGeometry(shapes, {
      depth,
      bevelEnabled,
      bevelThickness,
      bevelSize,
      bevelSegments: bevelEnabled ? 3 : 1,
      curveSegments: 10
    })
    normalizePlanarUV(bodyGeo, minX, width, minY, height)

    const mesh = new THREE.Mesh(bodyGeo, [colorFaceMat, shellMat])
    mesh.position.z = standoff
    mesh.castShadow = true
    mesh.receiveShadow = true
    layer.add(mesh)

    if (standoff > 0.02) {
      addStandoffPins(layer, shapes, standoff, shellMat)
    }

    if (config.craft === 'back-lit' || config.craft === 'mini-lit') {
      const backLedMat = ledMat.clone()
      backLedMat.userData.isSignageLed = true
      backLedMat.userData.baseEmissive = ledMat.userData.baseEmissive ?? 1.5
      backLedMat.userData.ptMultiplier = 15.0
      const backLedGeo = new THREE.ShapeGeometry(shapes, 8)
      const backLedMesh = new THREE.Mesh(backLedGeo, backLedMat)
      backLedMesh.position.z = standoff - 0.008
      backLedMesh.rotation.y = Math.PI
      backLedMesh.scale.x = -1
      layer.add(backLedMesh)

      if (config.powerOn) {
        addWallGlowHalo(layer, glowCanvas, width, height, config.ledColor, config.ledIntensity)
        if (options.includeWashLight) {
          addWallWashLight(layer, config.ledColor, config.ledIntensity * 1.3, standoff + 0.25)
        }
      }
    } else if (isFrontLit && options.includeWashLight) {
      addWallWashLight(layer, config.ledColor, config.ledIntensity * 1.0, standoff + depth + 0.45)
    }
    return layer
  }

  if (config.craft === 'front-lit') {
    const bodyGeo = new THREE.ExtrudeGeometry(shapes, {
      depth,
      bevelEnabled,
      bevelThickness,
      bevelSize,
      bevelSegments: 2,
      curveSegments: 10
    })
    const frontMesh = new THREE.Mesh(bodyGeo, [ledMat, shellMat])
    frontMesh.position.z = standoff
    frontMesh.castShadow = true
    frontMesh.receiveShadow = true
    layer.add(frontMesh)

    if (config.powerOn && options.includeWashLight) {
      addWallWashLight(layer, config.ledColor, config.ledIntensity * 1.1, standoff + depth + 0.45)
    }
  } else if (config.craft === 'trim-lit') {
    // 包边发光字：外圈明显金属包边 + 内嵌均匀亚克力发光面板
    const trimGeo = new THREE.ExtrudeGeometry(shapes, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.022,
      bevelSegments: 2,
      curveSegments: 10
    })
    const trimMesh = new THREE.Mesh(trimGeo, shellMat)
    trimMesh.position.z = standoff
    trimMesh.castShadow = true
    trimMesh.receiveShadow = true
    layer.add(trimMesh)

    const faceGeo = new THREE.ExtrudeGeometry(shapes, {
      depth: 0.014,
      bevelEnabled: false,
      curveSegments: 10
    })
    const faceMesh = new THREE.Mesh(faceGeo, ledMat)
    faceMesh.position.z = standoff + depth + 0.008
    layer.add(faceMesh)

    if (config.powerOn && options.includeWashLight) {
      addWallWashLight(layer, config.ledColor, config.ledIntensity * 1.05, standoff + depth + 0.45)
    }
  } else if (config.craft === 'blister-lit') {
    // 吸塑发光字：金属围边底盒 + 高鼓面圆润透光吸塑亚克力面壳
    const baseDepth = depth * 0.62
    const domeDepth = depth * 0.38
    const boxGeo = new THREE.ExtrudeGeometry(shapes, {
      depth: baseDepth,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.012,
      bevelSegments: 2,
      curveSegments: 10
    })
    const boxMesh = new THREE.Mesh(boxGeo, shellMat)
    boxMesh.position.z = standoff
    boxMesh.castShadow = true
    boxMesh.receiveShadow = true
    layer.add(boxMesh)

    const blisterGeo = new THREE.ExtrudeGeometry(shapes, {
      depth: domeDepth,
      bevelEnabled: true,
      bevelThickness: Math.max(0.036, depth * 0.26),
      bevelSize: Math.max(0.022, depth * 0.13),
      bevelSegments: 6,
      curveSegments: 12
    })
    const blisterMesh = new THREE.Mesh(blisterGeo, ledMat)
    blisterMesh.position.z = standoff + baseDepth
    blisterMesh.castShadow = true
    layer.add(blisterMesh)

    if (config.powerOn && options.includeWashLight) {
      addWallWashLight(layer, config.ledColor, config.ledIntensity * 1.2, standoff + depth + 0.48)
    }
  } else if (config.craft === 'pvc-letter') {
    // PVC 雕刻字：哑光雪弗板质感、干脆直边切割、不发光
    const pvcColor =
      config.shellFinish === 'matte-black'
        ? '#1f232b'
        : config.shellFinish === 'matte-white'
          ? '#f3f5f8'
          : shellMat.color.getStyle()
    const pvcMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(pvcColor),
      roughness: 0.74,
      metalness: 0.02
    })
    const pvcGeo = new THREE.ExtrudeGeometry(shapes, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 1,
      curveSegments: 10
    })
    const pvcMesh = new THREE.Mesh(pvcGeo, pvcMat)
    pvcMesh.position.z = standoff
    pvcMesh.castShadow = true
    pvcMesh.receiveShadow = true
    layer.add(pvcMesh)
  } else if (config.craft === 'crystal-letter') {
    // 水晶字：底层高透有机玻璃水晶底 + 顶层高光彩色亚克力贴面（不发光）
    const baseDepth = Math.max(0.04, depth * 0.82)
    const capDepth = Math.max(0.012, depth * 0.18)

    const crystalBaseMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#eef7ff'),
      transparent: true,
      opacity: 0.42,
      roughness: 0.05,
      metalness: 0.04,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      reflectivity: 0.95
    })
    const crystalBaseGeo = new THREE.ExtrudeGeometry(shapes, {
      depth: baseDepth,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
      curveSegments: 12
    })
    const crystalBaseMesh = new THREE.Mesh(crystalBaseGeo, crystalBaseMat)
    crystalBaseMesh.position.z = standoff
    crystalBaseMesh.castShadow = true
    crystalBaseMesh.receiveShadow = true
    layer.add(crystalBaseMesh)

    const capMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(config.ledColor || '#f8fafc'),
      roughness: 0.12,
      metalness: 0.06,
      clearcoat: 1,
      clearcoatRoughness: 0.04
    })
    const capGeo = new THREE.ExtrudeGeometry(shapes, {
      depth: capDepth,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.005,
      bevelSegments: 2,
      curveSegments: 12
    })
    const capMesh = new THREE.Mesh(capGeo, capMat)
    capMesh.position.z = standoff + baseDepth
    capMesh.castShadow = true
    capMesh.receiveShadow = true
    layer.add(capMesh)
  } else if (config.craft === 'back-lit') {
    const shellGeo = new THREE.ExtrudeGeometry(shapes, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.01,
      bevelSegments: 3,
      curveSegments: 10
    })
    const shellMesh = new THREE.Mesh(shellGeo, shellMat)
    shellMesh.position.z = standoff
    shellMesh.castShadow = true
    shellMesh.receiveShadow = true
    layer.add(shellMesh)

    const backLedMat = ledMat.clone()
    backLedMat.userData.isSignageLed = true
    backLedMat.userData.baseEmissive = ledMat.userData.baseEmissive ?? 1.5
    backLedMat.userData.ptMultiplier = 16.0
    const backLedGeo = new THREE.ShapeGeometry(shapes, 8)
    const backLedMesh = new THREE.Mesh(backLedGeo, backLedMat)
    backLedMesh.position.z = standoff - 0.008
    backLedMesh.rotation.y = Math.PI
    backLedMesh.scale.x = -1
    layer.add(backLedMesh)

    addStandoffPins(layer, shapes, standoff, shellMat)

    if (config.powerOn) {
      addWallGlowHalo(layer, glowCanvas, width, height, config.ledColor, config.ledIntensity)
      if (options.includeWashLight) {
        addWallWashLight(layer, config.ledColor, config.ledIntensity * 1.35, standoff * 0.6 + 0.15)
      }
    }
  } else if (config.craft === 'mini-lit') {
    const midGeo = new THREE.ExtrudeGeometry(shapes, {
      depth: depth * 0.56,
      bevelEnabled: false,
      curveSegments: 10
    })
    const midMesh = new THREE.Mesh(midGeo, [ledMat, shellMat])
    midMesh.position.z = standoff + depth * 0.22
    midMesh.castShadow = true
    layer.add(midMesh)

    const frontCapGeo = new THREE.ExtrudeGeometry(shapes, {
      depth: depth * 0.24,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.012,
      bevelSegments: 2,
      curveSegments: 10
    })
    const frontCap = new THREE.Mesh(frontCapGeo, ledMat)
    frontCap.position.z = standoff + depth * 0.76
    layer.add(frontCap)

    const backCapGeo = new THREE.ExtrudeGeometry(shapes, {
      depth: depth * 0.22,
      bevelEnabled: false,
      curveSegments: 10
    })
    const backCap = new THREE.Mesh(backCapGeo, ledMat)
    backCap.position.z = standoff
    layer.add(backCap)

    if (config.powerOn) {
      addWallGlowHalo(layer, glowCanvas, width, height, config.ledColor, config.ledIntensity * 0.72)
      if (options.includeWashLight) {
        addWallWashLight(layer, config.ledColor, config.ledIntensity * 1.25, standoff + depth + 0.3)
      }
    }
  } else if (config.craft === 'neon') {
    const padX = options.isSubLine ? 0.3 : 0.52
    const padY = options.isSubLine ? 0.18 : 0.36
    const boardW = width + padX * 2
    const boardH = height + padY * 2

    const acrylicMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#131722'),
      transparent: true,
      opacity: 0.42,
      roughness: 0.08,
      metalness: 0.05,
      clearcoat: 1,
      clearcoatRoughness: 0.06
    })
    const boardGeo = createRoundedRectExtrude(boardW, boardH, options.isSubLine ? 0.1 : 0.16, 0.03)
    const boardMesh = new THREE.Mesh(boardGeo, acrylicMat)
    boardMesh.position.z = standoff
    layer.add(boardMesh)

    const studMat = createShellMaterial('brushed-steel')
    const sx = Math.max(0.1, boardW / 2 - 0.12)
    const sy = Math.max(0.08, boardH / 2 - 0.1)
    for (const [px, py] of [
      [-sx, sy],
      [sx, sy],
      [-sx, -sy],
      [sx, -sy]
    ]) {
      const stud = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.028, standoff + 0.06, 16),
        studMat
      )
      stud.rotation.x = Math.PI / 2
      stud.position.set(px, py, (standoff + 0.06) / 2)
      layer.add(stud)
    }

    const tubeRadius = options.isSubLine ? 0.013 : 0.017
    const tubeZ = standoff + 0.055
    for (const shape of shapes) {
      addNeonTubeFromPoints(layer, shape.getSpacedPoints(48), tubeRadius, tubeZ, ledMat)
      for (const hole of shape.holes) {
        addNeonTubeFromPoints(layer, hole.getSpacedPoints(28), tubeRadius, tubeZ, ledMat)
      }
    }

    if (config.powerOn) {
      addWallGlowHalo(layer, glowCanvas, width, height, config.ledColor, config.ledIntensity * 0.95)
      if (options.includeWashLight) {
        addWallWashLight(layer, config.ledColor, config.ledIntensity * 1.55, standoff + 0.4)
      }
    }
  } else {
    const solidGeo = new THREE.ExtrudeGeometry(shapes, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.015,
      bevelSegments: 4,
      curveSegments: 12
    })
    const solidMesh = new THREE.Mesh(solidGeo, shellMat)
    solidMesh.position.z = standoff
    solidMesh.castShadow = true
    solidMesh.receiveShadow = true
    layer.add(solidMesh)
    if (standoff > 0.02) {
      addStandoffPins(layer, shapes, standoff, shellMat)
    }
  }

  return layer
}

/**
 * 构建文本（主标/副标双独立图层）、SVG 或图片智能抠图 3D 广告标识组件（局部原点位于墙面中心 z = 0，字面向 +Z）
 */
export function buildVectorSignage(
  config: SignageConfig,
  loadedImage?: HTMLImageElement | null
): THREE.Group {
  const root = new THREE.Group()
  root.name = 'VectorSignageRoot'

  const shellMat = createShellMaterial(config.shellFinish)
  const ledMat = createLedMaterial(
    config.ledColor,
    config.ledIntensity,
    config.powerOn,
    config.craft === 'neon'
  )

  if (config.sourceMode === 'image-3d' && loadedImage) {
    const faceStyle = config.image3d.faceStyle
    const width = Math.max(0.8, config.image3d.widthMeters || 3.8)
    const imgW = loadedImage.naturalWidth || loadedImage.width || 16
    const imgH = Math.max(1, loadedImage.naturalHeight || loadedImage.height || 9)
    const height = width / (imgW / imgH)
    const depth = Math.max(0.08, config.depthCm * 0.02)
    // 灯箱本体紧贴广告牌/墙面安装，不悬空（不加离墙支脚距离）
    const standoff = 0

    if (faceStyle === 'soft-film-lightbox' || faceStyle === 'uv-knife-lightbox' || faceStyle === 'original-color') {
      const isKnifeUv = faceStyle === 'uv-knife-lightbox'
      const lbGroup = new THREE.Group()
      lbGroup.name = isKnifeUv ? 'UvKnifeLightboxLayer' : 'SoftFilmLightboxLayer'

      // 软膜灯箱：正面极窄卡布边（几乎无边），侧边有明显型材厚度
      // UV刀刮布灯箱：外圈明显金属包边 + 正面压条凸起包边
      const border = isKnifeUv
        ? Math.max(0.045, Math.min(0.095, width * 0.024))
        : Math.max(0.005, Math.min(0.012, width * 0.0028))

      const boxGeo = new THREE.BoxGeometry(width + border * 2, height + border * 2, depth)
      const boxMesh = new THREE.Mesh(boxGeo, shellMat)
      boxMesh.position.z = standoff + depth / 2
      boxMesh.castShadow = true
      boxMesh.receiveShadow = true
      lbGroup.add(boxMesh)
      lbGroup.userData.lightboxOuterSize = { width: width + border * 2, height: height + border * 2 }

      if (isKnifeUv) {
        // 刀刮布灯箱正面四边金属包边压条（明显包边层次）
        const lipDepth = 0.022
        const lipZ = standoff + depth + lipDepth / 2
        const topBotGeo = new THREE.BoxGeometry(width + border * 2, border, lipDepth)
        const topLip = new THREE.Mesh(topBotGeo, shellMat)
        topLip.position.set(0, height / 2 + border / 2, lipZ)
        topLip.castShadow = true
        const botLip = new THREE.Mesh(topBotGeo, shellMat)
        botLip.position.set(0, -(height / 2 + border / 2), lipZ)
        botLip.castShadow = true
        const sideGeo = new THREE.BoxGeometry(border, height, lipDepth)
        const leftLip = new THREE.Mesh(sideGeo, shellMat)
        leftLip.position.set(-(width / 2 + border / 2), 0, lipZ)
        leftLip.castShadow = true
        const rightLip = new THREE.Mesh(sideGeo, shellMat)
        rightLip.position.set(width / 2 + border / 2, 0, lipZ)
        rightLip.castShadow = true
        lbGroup.add(topLip, botLip, leftLip, rightLip)
      }

      const imgTex = new THREE.Texture(loadedImage)
      imgTex.colorSpace = THREE.SRGBColorSpace
      imgTex.anisotropy = 8
      imgTex.needsUpdate = true

      const baseEmissive = config.powerOn ? Math.min(2.2, config.ledIntensity * (isKnifeUv ? 0.95 : 1.08)) : 0
      const filmMat = new THREE.MeshStandardMaterial({
        map: imgTex,
        emissive: config.powerOn ? new THREE.Color('#ffffff') : new THREE.Color('#000000'),
        emissiveMap: config.powerOn ? imgTex : null,
        emissiveIntensity: baseEmissive,
        roughness: isKnifeUv ? 0.52 : 0.38,
        metalness: 0.0
      })
      if (config.powerOn) {
        filmMat.userData.isSignageLed = true
        filmMat.userData.baseEmissive = baseEmissive
        filmMat.userData.ptMultiplier = 3.6
      }

      const filmGeo = new THREE.PlaneGeometry(width, height)
      const filmMesh = new THREE.Mesh(filmGeo, filmMat)
      filmMesh.position.z = standoff + depth + 0.004
      lbGroup.add(filmMesh)

      if (config.powerOn) {
        addWallWashLight(lbGroup, '#fff8ee', config.ledIntensity * 1.15, standoff + depth + 0.5)
      }
      root.add(lbGroup)
    } else if (faceStyle === 'blister-lightbox') {
      // 吸塑灯箱：外圈金属包边 + 多块亚克力吸塑鼓面无缝拼接（块间无金属压条）+ 画面文字/Logo 立体吸塑凸起
      const lbGroup = new THREE.Group()
      lbGroup.name = 'BlisterLightboxLayer'

      const panelCount = Math.max(1, Math.min(6, Math.round(config.image3d.blisterPanels ?? 3)))
      const border = Math.max(0.015, Math.min(0.12, (config.image3d.blisterFrameCm ?? 4.0) * 0.012))
      const seamGap = 0.004 // 块与块之间仅保留自然吸塑拼接细缝，不加金属压条

      // 金属底箱
      const boxGeo = new THREE.BoxGeometry(width + border * 2, height + border * 2, depth)
      const boxMesh = new THREE.Mesh(boxGeo, shellMat)
      boxMesh.position.z = standoff + depth / 2
      boxMesh.castShadow = true
      boxMesh.receiveShadow = true
      lbGroup.add(boxMesh)
      lbGroup.userData.lightboxOuterSize = { width: width + border * 2, height: height + border * 2 }

      // 外圈金属包边压条
      const lipDepth = 0.024
      const lipZ = standoff + depth + lipDepth / 2
      const topBotGeo = new THREE.BoxGeometry(width + border * 2, border, lipDepth)
      const topLip = new THREE.Mesh(topBotGeo, shellMat)
      topLip.position.set(0, height / 2 + border / 2, lipZ)
      const botLip = new THREE.Mesh(topBotGeo, shellMat)
      botLip.position.set(0, -(height / 2 + border / 2), lipZ)
      const sideGeo = new THREE.BoxGeometry(border, height, lipDepth)
      const leftLip = new THREE.Mesh(sideGeo, shellMat)
      leftLip.position.set(-(width / 2 + border / 2), 0, lipZ)
      const rightLip = new THREE.Mesh(sideGeo, shellMat)
      rightLip.position.set(width / 2 + border / 2, 0, lipZ)
      lbGroup.add(topLip, botLip, leftLip, rightLip)

      const imgTex = new THREE.Texture(loadedImage)
      imgTex.colorSpace = THREE.SRGBColorSpace
      imgTex.anisotropy = 8
      imgTex.needsUpdate = true

      const baseEmissive = config.powerOn ? Math.min(2.0, config.ledIntensity * 0.96) : 0
      const panelMat = new THREE.MeshPhysicalMaterial({
        map: imgTex,
        emissive: config.powerOn ? new THREE.Color('#ffffff') : new THREE.Color('#000000'),
        emissiveMap: config.powerOn ? imgTex : null,
        emissiveIntensity: baseEmissive,
        roughness: 0.16,
        metalness: 0.02,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08
      })
      if (config.powerOn) {
        panelMat.userData.isSignageLed = true
        panelMat.userData.baseEmissive = baseEmissive
        panelMat.userData.ptMultiplier = 3.4
      }

      // 逐块生成带倒角鼓面的吸塑面板（块间无缝紧挨，由鼓面圆角形成自然分块感）
      const totalGapW = seamGap * (panelCount - 1)
      const singlePanelW = (width - totalGapW) / panelCount
      const domeTotal = Math.max(0.015, (config.image3d.blisterDomeCm ?? 2.5) * 0.014)
      const panelBevel = Math.min(domeTotal * 0.45, singlePanelW * 0.12, height * 0.12)
      const panelDomeDepth = Math.max(0.006, domeTotal - panelBevel)

      for (let i = 0; i < panelCount; i++) {
        const px = -width / 2 + singlePanelW / 2 + i * (singlePanelW + seamGap)
        const pw = Math.max(0.08, singlePanelW - panelBevel * 2)
        const ph = Math.max(0.08, height - panelBevel * 2)

        const rectShape = new THREE.Shape()
        rectShape.moveTo(-pw / 2, -ph / 2)
        rectShape.lineTo(pw / 2, -ph / 2)
        rectShape.lineTo(pw / 2, ph / 2)
        rectShape.lineTo(-pw / 2, ph / 2)
        rectShape.closePath()

        const pGeo = new THREE.ExtrudeGeometry(rectShape, {
          depth: panelDomeDepth,
          bevelEnabled: true,
          bevelThickness: panelBevel,
          bevelSize: panelBevel,
          bevelSegments: 5
        })
        // 将每块面板的 UV 精确映射到整张灯箱图的对应横向区间
        const pos = pGeo.attributes.position
        const uv = pGeo.attributes.uv
        for (let v = 0; v < pos.count; v++) {
          const worldX = pos.getX(v) + px
          const worldY = pos.getY(v)
          const uCoord = (worldX + width / 2) / width
          const vCoord = (worldY + height / 2) / height
          uv.setXY(v, Math.max(0, Math.min(1, uCoord)), Math.max(0, Math.min(1, vCoord)))
        }
        uv.needsUpdate = true

        const pMesh = new THREE.Mesh(pGeo, panelMat)
        pMesh.position.set(px, 0, standoff + depth)
        pMesh.castShadow = true
        lbGroup.add(pMesh)
      }

      // 将画面中的文字/Logo 同步吸塑立体凸起（可调二次吸起厚度，0 时不额外吸字）
      const textHeightCm = config.image3d.blisterTextHeightCm ?? 2.5
      if (textHeightCm > 0.05) {
        const vectorized = vectorizeImageElementToShapes(loadedImage, {
          cutoutMode: config.image3d.cutoutMode,
          threshold: config.image3d.threshold,
          invert: config.image3d.invert,
          smoothness: config.image3d.smoothness,
          targetWidth: width * 0.94
        })
        if (vectorized.shapes.length > 0 && vectorized.colorCanvas) {
          const raisedTex = new THREE.CanvasTexture(vectorized.colorCanvas)
          raisedTex.colorSpace = THREE.SRGBColorSpace
          raisedTex.anisotropy = 8

          const raisedEmissive = config.powerOn ? Math.min(2.2, config.ledIntensity * 1.12) : 0
          const raisedMat = new THREE.MeshPhysicalMaterial({
            map: raisedTex,
            emissive: config.powerOn ? new THREE.Color('#ffffff') : new THREE.Color('#000000'),
            emissiveMap: config.powerOn ? raisedTex : null,
            emissiveIntensity: raisedEmissive,
            roughness: 0.14,
            metalness: 0.02,
            clearcoat: 1.0,
            clearcoatRoughness: 0.06
          })
          if (config.powerOn) {
            raisedMat.userData.isSignageLed = true
            raisedMat.userData.baseEmissive = raisedEmissive
            raisedMat.userData.ptMultiplier = 3.8
          }

          const raisedDepth = Math.max(0.012, textHeightCm * 0.015)
          const raisedBevel = Math.max(0.008, Math.min(0.026, raisedDepth * 0.4))
          const raisedGeo = new THREE.ExtrudeGeometry(vectorized.shapes, {
            depth: raisedDepth,
            bevelEnabled: true,
            bevelThickness: raisedBevel,
            bevelSize: raisedBevel * 0.75,
            bevelSegments: 5,
            curveSegments: 10
          })
          normalizePlanarUV(
            raisedGeo,
            vectorized.minX,
            vectorized.width,
            vectorized.minY,
            vectorized.height
          )
          const raisedMesh = new THREE.Mesh(raisedGeo, raisedMat)
          raisedMesh.position.z = standoff + depth + panelDomeDepth + panelBevel * 0.85
          raisedMesh.castShadow = true
          lbGroup.add(raisedMesh)
        }
      }

      if (config.powerOn) {
        addWallWashLight(lbGroup, '#fff8ee', config.ledIntensity * 1.2, standoff + depth + 0.55)
      }
      root.add(lbGroup)
    } else {
      const vectorized = vectorizeImageElementToShapes(loadedImage, {
        cutoutMode: config.image3d.cutoutMode,
        threshold: config.image3d.threshold,
        invert: config.image3d.invert,
        smoothness: config.image3d.smoothness,
        targetWidth: config.image3d.widthMeters
      })
      root.add(buildCraftLayer(vectorized, config, shellMat, ledMat, { includeWashLight: true }))
    }
  } else if (config.sourceMode === 'svg') {
    const layers =
      config.svgLayers && config.svgLayers.length > 0
        ? config.svgLayers
        : config.svgContent
          ? [
              {
                id: 'legacy-svg',
                fileName: config.svgFileName || '矢量标识.svg',
                svgContent: config.svgContent,
                scale: 1,
                offsetX: config.svgOffsetX || 0,
                offsetY: config.svgOffsetY || 0,
                visible: true
              }
            ]
          : []

    const svgLayersMap: Record<string, THREE.Object3D> = {}
    layers.forEach((layerItem, idx) => {
      if (!layerItem.visible || !layerItem.svgContent) return
      const vectorized = vectorizeSvgToShapes(layerItem.svgContent)
      const layerCfg: SignageConfig = {
        ...config,
        craft: layerItem.craft ?? config.craft,
        shellFinish: layerItem.shellFinish ?? config.shellFinish,
        ledColor: layerItem.ledColor ?? config.ledColor,
        ledIntensity: layerItem.ledIntensity ?? config.ledIntensity,
        depthCm: layerItem.depthCm ?? config.depthCm,
        standoffCm: layerItem.standoffCm ?? config.standoffCm
      }
      const layerShellMat = layerItem.shellFinish ? createShellMaterial(layerItem.shellFinish) : shellMat
      const layerLedMat =
        layerItem.ledColor || layerItem.craft || layerItem.ledIntensity !== undefined
          ? createLedMaterial(
              layerCfg.ledColor,
              layerCfg.ledIntensity,
              config.powerOn,
              layerCfg.craft === 'neon'
            )
          : ledMat
      const svgLayer = buildCraftLayer(vectorized, layerCfg, layerShellMat, layerLedMat, {
        includeWashLight: idx === 0
      })
      svgLayer.name = `SvgLayer_${layerItem.id}`
      svgLayer.position.set(layerItem.offsetX || 0, layerItem.offsetY || 0, 0)
      svgLayer.scale.setScalar(Math.max(0.05, Number.isFinite(layerItem.scale) ? layerItem.scale : 1))
      root.add(svgLayer)
      svgLayersMap[layerItem.id] = svgLayer
    })
    root.userData.svgLayersMap = svgLayersMap
    if (layers.length === 1 && svgLayersMap[layers[0].id]) {
      root.userData.svgLayer = svgLayersMap[layers[0].id]
    }
  } else {
    // 文本模式：主品牌文字与英文副标/宣传语独立分层构建，支持运行时 60fps 各自无极缩放与上下左右移动
    const layers = vectorizeTextLayers(
      config.mainText,
      config.subText,
      config.fontFamily,
      config.subFontFamily,
      getRecommendedFontWeight(config.fontFamily, 700),
      getRecommendedFontWeight(config.subFontFamily, 600),
      config.mainTextTransform?.letterSpacing ?? 0,
      config.subTextTransform?.letterSpacing ?? 0.13
    )

    const mainLayer = buildCraftLayer(layers.main, config, shellMat, ledMat, {
      includeWashLight: true,
      isSubLine: false
    })
    mainLayer.name = 'MainTextLayer'
    const mt = config.mainTextTransform
    mainLayer.position.set(mt.offsetX, layers.defaultMainY + mt.offsetY, 0)
    mainLayer.scale.setScalar(Math.max(0.05, mt.scale))
    root.add(mainLayer)
    root.userData.mainTextLayer = mainLayer
    root.userData.mainBaseY = layers.defaultMainY

    if (layers.sub) {
      const subLayer = buildCraftLayer(layers.sub, config, shellMat, ledMat, {
        includeWashLight: false,
        isSubLine: true
      })
      subLayer.name = 'SubTextLayer'
      const st = config.subTextTransform
      subLayer.position.set(st.offsetX, layers.defaultSubY + st.offsetY, 0)
      subLayer.scale.setScalar(Math.max(0.05, st.scale))
      root.add(subLayer)
      root.userData.subTextLayer = subLayer
      root.userData.subBaseY = layers.defaultSubY
    }
  }

  // 商业门头可选圆形双面侧招发光灯箱
  if (config.sceneType === 'storefront' && config.includeSideLightbox && config.mountMode === 'wall') {
    const sideBox = buildSideBladeLightbox(config, shellMat, ledMat)
    sideBox.position.set(-4.35, -0.95, 0.55)
    root.add(sideBox)
  }

  // 全局缩放
  root.scale.setScalar(config.scale)
  return root
}

function addNeonTubeFromPoints(
  parent: THREE.Group,
  pts: THREE.Vector2[],
  radius: number,
  z: number,
  mat: THREE.Material
): void {
  if (pts.length < 4) return
  const vectors = pts.map((p) => new THREE.Vector3(p.x, p.y, z))
  const curve = new THREE.CatmullRomCurve3(vectors, true, 'catmullrom', 0.25)
  const segments = Math.min(140, Math.max(24, pts.length * 2))
  const tubeGeo = new THREE.TubeGeometry(curve, segments, radius, 8, true)
  const mesh = new THREE.Mesh(tubeGeo, mat)
  parent.add(mesh)
}

function addStandoffPins(
  parent: THREE.Group,
  shapes: THREE.Shape[],
  standoff: number,
  mat: THREE.Material
): void {
  const pinGeo = new THREE.CylinderGeometry(0.014, 0.014, standoff, 10)
  pinGeo.rotateX(Math.PI / 2)

  // 每个独立笔画（面积较大的 shape）放 2 个固定螺柱
  const maxPins = 24
  let count = 0
  for (const shape of shapes) {
    if (count >= maxPins) break
    const pts = shape.getPoints(8)
    if (pts.length < 3) continue
    let cx = 0
    let cy = 0
    for (const p of pts) {
      cx += p.x
      cy += p.y
    }
    cx /= pts.length
    cy /= pts.length
    const pin = new THREE.Mesh(pinGeo, mat)
    pin.position.set(cx, cy, standoff / 2)
    parent.add(pin)
    count++
  }
}

function addWallGlowHalo(
  parent: THREE.Group,
  glowCanvas: HTMLCanvasElement,
  width: number,
  height: number,
  colorHex: string,
  intensity: number
): void {
  const tex = new THREE.CanvasTexture(glowCanvas)
  tex.colorSpace = THREE.SRGBColorSpace
  const haloMat = new THREE.MeshBasicMaterial({
    map: tex,
    color: new THREE.Color(colorHex),
    transparent: true,
    opacity: Math.min(0.85, 0.48 * intensity),
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })

  // 与 createGlowMaskFromCanvas 中 10%/14% 内边距精确匹配，避免光晕超出招牌底板
  const planeW = width / 0.8 + 0.28
  const planeH = height / 0.72 + 0.24
  const haloMesh = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeH), haloMat)
  haloMesh.position.set(0, 0, 0.015)
  haloMesh.userData.rasterOnly = true
  parent.add(haloMesh)
}

function addWallWashLight(
  parent: THREE.Group,
  colorHex: string,
  intensity: number,
  z: number
): void {
  const light = new THREE.PointLight(new THREE.Color(colorHex), intensity * 1.9, 8.5, 1.8)
  light.position.set(0, 0, z)
  parent.add(light)
}

function buildSideBladeLightbox(
  config: SignageConfig,
  shellMat: THREE.Material,
  ledMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group()
  group.name = 'SideBladeLightbox'

  // 墙面安装铁艺支架
  const bracketMat = createShellMaterial('matte-black')
  const wallPlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.04), bracketMat)
  wallPlate.position.set(0, 0, -0.52)
  group.add(wallPlate)

  for (const offsetY of [-0.22, 0.22]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.44, 12), bracketMat)
    arm.rotation.x = Math.PI / 2
    arm.position.set(0, offsetY, -0.3)
    group.add(arm)
  }

  // 圆形发光灯箱主体（面向街道两侧 ±X）
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 48), shellMat)
  rim.rotation.z = Math.PI / 2
  rim.castShadow = true
  group.add(rim)

  const faceTex = createLightboxFaceTexture(
    config.mainText.slice(0, 4) || 'SIGN',
    config.ledColor,
    config.powerOn,
    config.fontFamily
  )
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    emissive: config.powerOn ? new THREE.Color(config.ledColor) : new THREE.Color('#000000'),
    emissiveMap: config.powerOn ? faceTex : null,
    emissiveIntensity: config.powerOn ? Math.min(0.68, config.ledIntensity * 0.42) : 0,
    roughness: 0.24
  })

  for (const dir of [-1, 1]) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.42, 48), faceMat)
    disc.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2
    disc.position.x = dir * 0.072
    group.add(disc)
  }

  // 边缘灯带环
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.012, 10, 48), ledMat)
  ring.rotation.y = Math.PI / 2
  ring.position.x = 0.07
  group.add(ring)

  return group
}

function createLightboxFaceTexture(
  label: string,
  accentHex: string,
  powerOn: boolean,
  mainFontFamily = DEFAULT_MAIN_FONT
): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const ctx = c.getContext('2d')!

  ctx.fillStyle = powerOn ? '#fffcf5' : '#e5e7eb'
  ctx.fillRect(0, 0, 256, 256)

  ctx.strokeStyle = '#1f232c'
  ctx.lineWidth = 8
  ctx.beginPath()
  ctx.arc(128, 128, 108, 0, Math.PI * 2)
  ctx.stroke()

  ctx.strokeStyle = accentHex
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.arc(128, 128, 94, 0, Math.PI * 2)
  ctx.stroke()

  ctx.fillStyle = '#181b22'
  ctx.font = `${getRecommendedFontWeight(mainFontFamily, 700)} 44px ${mainFontFamily}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, 128, 122, 172)

  ctx.font = '600 16px sans-serif'
  ctx.fillStyle = '#555b66'
  ctx.fillText('EST. 2026', 128, 168)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * 构建户外商业广场大型发光「精神堡垒 / 现代导视立牌」（局部原点位于地面中心 y = 0）
 */
export function buildOutdoorPylon(config: SignageConfig): THREE.Group {
  const group = new THREE.Group()
  group.name = 'OutdoorPylonSignage'

  const mainMat = createShellMaterial(config.shellFinish)
  const accentMetal = createShellMaterial(
    config.shellFinish === 'brushed-gold' ? 'black-titanium' : 'brushed-gold'
  )
  const ledMat = createLedMaterial(config.ledColor, config.ledIntensity, config.powerOn, false)

  // 厚重石材底座
  const plinthMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#272b33'),
    roughness: 0.72,
    metalness: 0.1
  })
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.34, 1.15), plinthMat)
  plinth.position.y = 0.17
  plinth.castShadow = true
  plinth.receiveShadow = true
  group.add(plinth)

  // 底座呼吸灯带
  const baseStrip = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.04, 1.18), ledMat)
  baseStrip.position.y = 0.34
  group.add(baseStrip)

  // 主塔体（现代错落不对称双塔结构）
  const mainTower = new THREE.Mesh(new THREE.BoxGeometry(1.52, 4.9, 0.52), mainMat)
  mainTower.position.set(-0.18, 2.8, 0)
  mainTower.castShadow = true
  mainTower.receiveShadow = true
  group.add(mainTower)

  // 侧翼香槟金/金属装饰翼板（高耸出挑）
  const wing = new THREE.Mesh(new THREE.BoxGeometry(0.36, 5.45, 0.62), accentMetal)
  wing.position.set(0.68, 3.07, 0.03)
  wing.castShadow = true
  wing.receiveShadow = true
  group.add(wing)

  // 贯穿式竖向 LED 发光灯槽
  const vertStrip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 4.95, 0.65), ledMat)
  vertStrip.position.set(0.47, 2.85, 0.02)
  group.add(vertStrip)

  // 顶部镂空发光标题牌（使用真实用户输入文字与所选字体！）
  const titleTex = createPylonFaceTexture(
    config.mainText || '未来之城',
    config.subText || 'FUTURE PLAZA',
    config.ledColor,
    config.powerOn,
    config.fontFamily,
    config.subFontFamily
  )
  const faceMat = new THREE.MeshStandardMaterial({
    map: titleTex,
    emissive: config.powerOn ? new THREE.Color('#ffffff') : new THREE.Color('#000000'),
    emissiveMap: config.powerOn ? titleTex : null,
    emissiveIntensity: config.powerOn ? config.ledIntensity * 1.1 : 0,
    roughness: 0.25,
    metalness: 0.3,
    toneMapped: false
  })

  const frontPanel = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 4.35), faceMat)
  frontPanel.position.set(-0.18, 2.82, 0.268)
  group.add(frontPanel)

  const backPanel = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 4.35), faceMat)
  backPanel.rotation.y = Math.PI
  backPanel.position.set(-0.18, 2.82, -0.268)
  group.add(backPanel)

  // 顶部建筑感斜切光冠
  const crown = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.07, 0.66), ledMat)
  crown.position.set(0.02, 5.28, 0)
  crown.rotation.z = 0.08
  group.add(crown)

  if (config.powerOn) {
    const glow = new THREE.PointLight(new THREE.Color(config.ledColor), config.ledIntensity * 2.4, 11, 1.7)
    glow.position.set(0, 3.0, 1.35)
    group.add(glow)
  }

  group.scale.setScalar(config.scale)
  return group
}

function createPylonFaceTexture(
  mainText: string,
  subText: string,
  ledHex: string,
  powerOn: boolean,
  mainFontFamily = DEFAULT_MAIN_FONT,
  subFontFamily = DEFAULT_SUB_FONT
): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 1600
  const ctx = c.getContext('2d')!

  ctx.fillStyle = '#14171f'
  ctx.fillRect(0, 0, c.width, c.height)

  const fg = powerOn ? ledHex : '#9ca3af'
  const textBright = powerOn ? '#fffdf8' : '#b8bec8'

  // 顶部几何标志
  ctx.strokeStyle = fg
  ctx.lineWidth = 10
  ctx.beginPath()
  ctx.moveTo(256, 110)
  ctx.lineTo(336, 190)
  ctx.lineTo(256, 270)
  ctx.lineTo(176, 190)
  ctx.closePath()
  ctx.stroke()

  ctx.fillStyle = fg
  ctx.beginPath()
  ctx.arc(256, 190, 22, 0, Math.PI * 2)
  ctx.fill()

  // 竖排主品牌汉字（最多 6 字）
  const chars = Array.from(mainText.trim() || '未来之城').slice(0, 6)
  ctx.fillStyle = textBright
  ctx.font = `${getRecommendedFontWeight(mainFontFamily, 700)} 84px ${mainFontFamily}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const startY = 395
  const stepY = Math.min(115, 560 / Math.max(1, chars.length))
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, 256, startY + idx * stepY)
  })

  // 英文副标
  ctx.fillStyle = fg
  ctx.font = `${getRecommendedFontWeight(subFontFamily, 600)} 28px ${subFontFamily}`
  ctx.fillText((subText || 'FUTURE PLAZA').slice(0, 18), 256, 1020)

  // 分割灯条
  ctx.fillStyle = fg
  ctx.fillRect(96, 1085, 320, 6)

  // 商业楼层导视块
  const dirs = [
    ['A', '国际商业中心 · MALL'],
    ['B', '智慧科创总部 · TOWER'],
    ['P', '地下艺术车库 · PARKING']
  ]
  ctx.textAlign = 'left'
  dirs.forEach(([code, label], i) => {
    const y = 1175 + i * 115
    ctx.fillStyle = fg
    ctx.font = '800 38px sans-serif'
    ctx.fillText(code, 76, y)
    ctx.fillStyle = textBright
    ctx.font = '500 26px "Microsoft YaHei", sans-serif'
    ctx.fillText(label, 134, y)
  })

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function createRoundedRectExtrude(
  w: number,
  h: number,
  r: number,
  depth: number
): THREE.ExtrudeGeometry {
  const hw = w / 2
  const hh = h / 2
  const radius = Math.min(r, hw, hh)
  const s = new THREE.Shape()
  s.moveTo(-hw + radius, -hh)
  s.lineTo(hw - radius, -hh)
  s.quadraticCurveTo(hw, -hh, hw, -hh + radius)
  s.lineTo(hw, hh - radius)
  s.quadraticCurveTo(hw, hh, hw - radius, hh)
  s.lineTo(-hw + radius, hh)
  s.quadraticCurveTo(-hw, hh, -hw, hh - radius)
  s.lineTo(-hw, -hh + radius)
  s.quadraticCurveTo(-hw, -hh, -hw + radius, -hh)

  return new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2
  })
}
