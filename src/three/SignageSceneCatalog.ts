import * as THREE from 'three'
import type { SignageSceneStyleType, TimeOfDay, WallMaterialType } from '../types/signage'
import type { BuiltEnvironment } from './EnvironmentBuilder'
import {
  applyWallPbrToMaterial,
  buildLobbyEnvironment,
  createArchitecturalPlanter
} from './EnvironmentBuilder'
import {
  createCityBuildingTexture,
  createPavingPbrTextures,
  createSpotlightScallopTexture,
  createWallPbrTextures
} from './PbrTextures'

export type SignageSceneGroupId = 'all' | 'outdoor-wayfinding' | 'indoor-wayfinding' | 'feature-wall'

export interface SignageSceneGroup {
  id: SignageSceneGroupId
  label: string
}

export const SIGNAGE_SCENE_GROUPS: SignageSceneGroup[] = [
  { id: 'all', label: '全部' },
  { id: 'outdoor-wayfinding', label: '户外导视' },
  { id: 'indoor-wayfinding', label: '室内导视' },
  { id: 'feature-wall', label: '形象墙' }
]

export interface SignageScenePreset {
  id: SignageSceneStyleType
  group: Exclude<SignageSceneGroupId, 'all'>
  name: string
  category: string
  tag: string
  accentHex: string
  description: string
  recommendedTime: TimeOfDay
  /** 该标牌载体的理想横向展示跨度（米），用于自动计算默认缩放适配 */
  panelSpanMeters: number
  /** 镜头默认对焦高度与推荐机位 */
  focusY: number
  perspectivePos: [number, number, number]
  frontPos: [number, number, number]
  closeupPos: [number, number, number]
  promptEn: string
  promptZh: string
}

export const SIGNAGE_SCENE_PRESETS: SignageScenePreset[] = [
  {
    id: 'wayfinding-pylon',
    group: 'outdoor-wayfinding',
    name: '户外园区落地导视立牌',
    category: '户外立牌',
    tag: '双面落地 · 广场导视',
    accentHex: '#f0b95b',
    description:
      '现代商业广场/科创园区主入口大型落地导视立牌，黑钛钢架配石材基座、地埋洗墙射灯与景观树群，适合园区总览、导视标志与企业立牌。',
    recommendedTime: 'dusk',
    panelSpanMeters: 3.3,
    focusY: 2.35,
    perspectivePos: [3.2, 2.35, 7.6],
    frontPos: [0, 2.3, 7.2],
    closeupPos: [1.65, 2.45, 3.8],
    promptEn:
      'modern architectural outdoor commercial park wayfinding monument pylon sign standing on a honed granite plaza with a dark brushed steel frame, architectural stone plinth base, recessed ground uplights, lush olive tree planters, and sleek glass office buildings in the soft background',
    promptZh:
      '现代商业广场及科创园区户外大型落地导视立牌实景，拉丝黑钛金属框架配花岗岩石材基座、地埋洗墙地灯、景观树盆栽与远景玻璃幕墙建筑'
  },
  {
    id: 'park-totem',
    group: 'outdoor-wayfinding',
    name: '景区社区林荫导视指示牌',
    category: '林荫指路',
    tag: '双柱立牌 · 草坪步道',
    accentHex: '#4ade80',
    description:
      '城市公园、文旅景区与高端住宅社区绿化步道旁的落地双柱导视牌，顶部挑檐防雨收口配隐藏洗墙灯槽、石板步径与葱郁草坪景观树。',
    recommendedTime: 'day',
    panelSpanMeters: 3.6,
    focusY: 2.15,
    perspectivePos: [3.4, 2.15, 7.8],
    frontPos: [0, 2.15, 7.4],
    closeupPos: [1.7, 2.25, 3.8],
    promptEn:
      'upscale landscaped urban park and residential community outdoor twin-post wayfinding directory sign beside a stone-paved garden walkway, lush manicured green lawns, architectural granite curbing, slim cantilevered rain-hood canopy with warm hidden wash lighting, and mature shade trees',
    promptZh:
      '高端公园景区及品质社区林荫步道落地双柱导视指示牌实景，防雨挑檐配隐藏洗墙灯带、青石步道、整齐草坪路缘石与自然景观乔木'
  },
  {
    id: 'mall-hanging',
    group: 'indoor-wayfinding',
    name: '商场枢纽悬吊导视吊牌',
    category: '悬吊吊牌',
    tag: '双杆吊挂 · 挑高中庭',
    accentHex: '#60a5fa',
    description:
      '高端购物中心、机场航站楼与地铁枢纽挑高通道双吊杆悬吊式发光导视吊牌，香槟金窄框配上下氛围光带、格栅吊顶与抛光水磨石走廊。',
    recommendedTime: 'day',
    panelSpanMeters: 4.1,
    focusY: 3.7,
    perspectivePos: [3.1, 3.1, 7.8],
    frontPos: [0, 3.45, 7.6],
    closeupPos: [1.8, 3.75, 4.1],
    promptEn:
      'contemporary luxury shopping mall and airport concourse suspended overhead wayfinding ceiling sign hung by twin brushed stainless steel rods from an architectural slatted ceiling, slim champagne-gold metal housing with soft top and bottom LED accent strips, polished reflective terrazzo corridor floor and bright modern atrium depth',
    promptZh:
      '高端购物中心及交通枢纽室内挑高走廊悬吊式导视吊牌实景，双不锈钢吊杆自格栅吊顶垂挂、香槟金超薄箱体配上下氛围光带与抛光水磨石通道'
  },
  {
    id: 'elevator-directory',
    group: 'indoor-wayfinding',
    name: '写字楼电梯厅楼层索引墙',
    category: '楼层索引',
    tag: '电梯前室 · 金属门厅',
    accentHex: '#e0bc73',
    description:
      '甲级写字楼与五星酒店电梯前室标准楼层索引导视墙，左右对称香槟金双开电梯厅门与呼梯面板、抛光大理石反光地坪与暗槽洗墙灯。',
    recommendedTime: 'day',
    panelSpanMeters: 3.3,
    focusY: 2.55,
    perspectivePos: [2.8, 2.35, 7.4],
    frontPos: [0, 2.45, 7.2],
    closeupPos: [1.5, 2.6, 3.7],
    promptEn:
      'prestigious Grade-A corporate office tower elevator lobby directory wall flanked symmetrically by brushed champagne-gold stainless steel elevator doors with illuminated call buttons, recessed architectural ceiling cove wash lighting, polished marble reflective flooring, and clean minimalist stone cladding',
    promptZh:
      '甲级写字楼与高端酒店电梯厅楼层索引导视墙实景，左右对称拉丝香槟金双开电梯门与呼梯面板、顶部隐藏洗墙灯槽与抛光大理石反光地面'
  },
  {
    id: 'corridor-blade',
    group: 'indoor-wayfinding',
    name: '商业走廊悬挑侧招门牌',
    category: '悬挑侧招',
    tag: '90° 侧装 · 刀牌灯箱',
    accentHex: '#f472b6',
    description:
      '精品商业街区与现代办公走廊墙体 90° 侧装悬挑刀牌/侧招灯箱，重型黑钢法兰底座与双水平支臂固定，适合门牌、科室牌、网红双面侧招。',
    recommendedTime: 'dusk',
    panelSpanMeters: 2.8,
    focusY: 2.65,
    perspectivePos: [2.9, 2.45, 6.8],
    frontPos: [0.35, 2.65, 6.4],
    closeupPos: [1.45, 2.7, 3.4],
    promptEn:
      'stylish modern commercial corridor and boutique street wall-mounted 90-degree cantilevered projecting blade sign secured by a matte-black architectural steel flange and twin horizontal mounting arms against a honed stone architectural pillar, warm recessed architectural downlights, and refined stone walkway',
    promptZh:
      '精品商业街区与现代办公走廊墙面 90° 悬挑侧招灯箱/门牌实景，哑黑重型钢制法兰底座配双支臂固定在干挂石材立柱侧面，顶部暖光筒灯照耀'
  },
  {
    id: 'garage-signage',
    group: 'indoor-wayfinding',
    name: '高端地库发光导视吊牌',
    category: '地库导视',
    tag: '环氧地坪 · 分区指引',
    accentHex: '#38bdf8',
    description:
      '高端商业综合体与甲级写字楼地下车库实景，微反光深灰环氧地坪、标准车位标线、线性工业顶灯与车道正上方大型悬吊发光分区导视牌。',
    recommendedTime: 'night',
    panelSpanMeters: 4.4,
    focusY: 3.1,
    perspectivePos: [3.2, 2.55, 8.2],
    frontPos: [0, 2.85, 7.8],
    closeupPos: [1.85, 3.15, 4.2],
    promptEn:
      'sleek modern luxury shopping mall underground parking garage overhead illuminated wayfinding sign suspended above a wide driving lane, glossy dark-grey epoxy concrete floor with crisp painted parking bay lines, industrial dark ceiling with continuous bright linear LED tube lighting, and reinforced architectural columns',
    promptZh:
      '现代高端商业体地下车库车道上方大型发光导视吊牌实景，微反光深灰环氧地坪、清晰白色车位标线、工业风深色顶棚与连续线性 LED 灯带'
  },
  {
    id: 'lobby-feature',
    group: 'feature-wall',
    name: '企业大堂前台形象标志墙',
    category: '形象标志墙',
    tag: '总部前台 · 隐藏灯槽',
    accentHex: '#d4af37',
    description:
      '甲级写字楼与企业总部大堂前台主背景形象标志墙，干挂石材/木格栅整面主墙配香槟金边饰、隐藏洗墙灯槽、大理石接待台与景观树。',
    recommendedTime: 'day',
    panelSpanMeters: 5.0,
    focusY: 3.25,
    perspectivePos: [3.4, 2.95, 8.6],
    frontPos: [0, 2.9, 8.8],
    closeupPos: [2.2, 3.85, 4.1],
    promptEn:
      'luxury Grade-A corporate headquarters main lobby reception feature wall with recessed architectural cove lighting, brushed gold vertical trim accents, minimalist stone reception desk with warm desk lamp, polished terrazzo marble floor with crisp reflections, and indoor architectural olive tree planters',
    promptZh:
      '甲级写字楼企业总部高端大堂前台形象标志墙实景，内嵌隐藏洗墙灯槽、拉丝香槟金收边、极简石材接待台、抛光水磨石反光地面与室内绿植'
  }
]

export function getSignageScenePresetById(id?: string): SignageScenePreset {
  return SIGNAGE_SCENE_PRESETS.find((item) => item.id === id) ?? SIGNAGE_SCENE_PRESETS[0]
}

/**
 * 构建 7 大商业标识标牌与导视系统的 3D 实景载体环境（全 PBR + GPU 物理光追兼容）
 */
export function buildSignageSceneEnvironment(
  style: SignageSceneStyleType,
  wallType: WallMaterialType
): BuiltEnvironment {
  switch (style) {
    case 'wayfinding-pylon':
      return buildWayfindingPylonScene(wallType)
    case 'park-totem':
      return buildParkTotemScene(wallType)
    case 'mall-hanging':
      return buildMallHangingScene(wallType)
    case 'elevator-directory':
      return buildElevatorDirectoryScene(wallType)
    case 'corridor-blade':
      return buildCorridorBladeScene(wallType)
    case 'garage-signage':
      return buildGarageSignageScene(wallType)
    case 'lobby-feature':
    default:
      return buildLobbyEnvironment(wallType)
  }
}

function addDistantCityRing(
  group: THREE.Group,
  nightOnlyEmissives: Array<{ mat: THREE.MeshStandardMaterial; base: number }>,
  radius = 34
): void {
  const bTex = createCityBuildingTexture()
  const bMat = new THREE.MeshStandardMaterial({
    map: bTex,
    emissive: '#ffdca8',
    emissiveMap: bTex,
    emissiveIntensity: 0.35,
    roughness: 0.45,
    metalness: 0.5
  })
  nightOnlyEmissives.push({ mat: bMat, base: 0.35 })

  const angles = [-1.45, -1.05, -0.68, -0.32, 0.32, 0.68, 1.05, 1.45]
  angles.forEach((a, idx) => {
    const w = 4.6 + (idx % 3) * 1.4
    const h = 14 + ((idx * 5) % 14)
    const d = 4.2
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bMat)
    b.position.set(Math.sin(a) * radius, h / 2, -Math.cos(a) * radius)
    b.rotation.y = -a
    group.add(b)
  })
}

/**
 * 1. 户外园区落地导视立牌
 */
function buildWayfindingPylonScene(wallType: WallMaterialType): BuiltEnvironment {
  const group = new THREE.Group()
  group.name = 'WayfindingPylonScene'
  const interiorLights: THREE.Light[] = []
  const nightOnlyEmissives: Array<{ mat: THREE.MeshStandardMaterial; base: number }> = []
  const rasterOnlyObjects: THREE.Object3D[] = []

  const pavingPbr = createPavingPbrTextures(false)
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(48, 84),
    new THREE.MeshStandardMaterial({
      map: pavingPbr.map,
      bumpMap: pavingPbr.bumpMap,
      bumpScale: 0.016,
      roughnessMap: pavingPbr.roughnessMap,
      roughness: 0.5,
      metalness: 0.14
    })
  )
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  group.add(ground)

  // 双层花岗岩石材基座
  const plinthMat = new THREE.MeshStandardMaterial({ color: '#323741', roughness: 0.56, metalness: 0.14 })
  const baseStep1 = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.14, 1.65), plinthMat)
  baseStep1.position.set(0, 0.07, -0.1)
  baseStep1.receiveShadow = true
  group.add(baseStep1)

  const baseStep2 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.24, 1.1), plinthMat)
  baseStep2.position.set(0, 0.26, -0.1)
  baseStep2.castShadow = true
  baseStep2.receiveShadow = true
  group.add(baseStep2)

  // 拉丝黑钛钢架外框 + 香槟金嵌入线条
  const frameMat = new THREE.MeshStandardMaterial({ color: '#1b1f28', metalness: 0.86, roughness: 0.28 })
  const goldMat = new THREE.MeshStandardMaterial({ color: '#d7b46a', metalness: 0.92, roughness: 0.2 })

  const pylonShell = new THREE.Mesh(new THREE.BoxGeometry(3.88, 3.92, 0.42), frameMat)
  pylonShell.position.set(0, 2.34, -0.22)
  pylonShell.castShadow = true
  pylonShell.receiveShadow = true
  group.add(pylonShell)

  // 顶部与侧面精致香槟金装饰边
  const topCap = new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.08, 0.48), goldMat)
  topCap.position.set(0, 4.32, -0.22)
  group.add(topCap)

  for (const sx of [-1, 1]) {
    const sideAccent = new THREE.Mesh(new THREE.BoxGeometry(0.045, 3.84, 0.45), goldMat)
    sideAccent.position.set(sx * 1.94, 2.34, -0.22)
    group.add(sideAccent)
  }

  // 主正面标牌安装面板（支持切换 5 种 PBR 材质）
  const panelMat = new THREE.MeshStandardMaterial()
  applyWallPbrToMaterial(panelMat, wallType)
  const facePanel = new THREE.Mesh(new THREE.BoxGeometry(3.64, 3.68, 0.06), panelMat)
  facePanel.position.set(0, 2.34, -0.025)
  facePanel.castShadow = true
  facePanel.receiveShadow = true
  group.add(facePanel)

  // 顶部和底部线性氛围灯槽
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#fff3da',
    emissive: '#ffd28c',
    emissiveIntensity: 5.2,
    roughness: 0.2
  })
  nightOnlyEmissives.push({ mat: glowMat, base: 5.2 })

  const topLed = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.035, 0.06), glowMat)
  topLed.position.set(0, 4.22, 0.01)
  group.add(topLed)

  const baseLed = new THREE.Mesh(new THREE.BoxGeometry(4.15, 0.03, 0.04), glowMat)
  baseLed.position.set(0, 0.39, 0.44)
  group.add(baseLed)

  // 地面双地埋洗墙射灯
  for (const lx of [-1.15, 1.15]) {
    const lampRim = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.04, 18), frameMat)
    lampRim.position.set(lx, 0.02, 1.05)
    group.add(lampRim)
    const lampLens = new THREE.Mesh(new THREE.CircleGeometry(0.08, 16), glowMat)
    lampLens.rotation.x = -Math.PI / 2
    lampLens.position.set(lx, 0.042, 1.05)
    group.add(lampLens)

    const upSpot = new THREE.SpotLight('#ffe0ad', 8.5, 9, Math.PI / 3.8, 0.72, 1.4)
    upSpot.position.set(lx, 0.15, 1.05)
    upSpot.target.position.set(lx, 2.5, 0)
    group.add(upSpot, upSpot.target)
    interiorLights.push(upSpot)
  }

  // 两侧景观树与矮灯柱
  for (const [idx, sx] of [
    [1, -3.45],
    [2, 3.45]
  ]) {
    const planter = createArchitecturalPlanter(idx)
    planter.position.set(sx, 0, -0.55)
    planter.scale.setScalar(1.08)
    group.add(planter)

    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.68, 14), frameMat)
    bollard.position.set(sx * 1.35, 0.34, 1.65)
    bollard.castShadow = true
    group.add(bollard)
    const bCap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 14), glowMat)
    bCap.position.set(sx * 1.35, 0.65, 1.65)
    group.add(bCap)
  }

  addDistantCityRing(group, nightOnlyEmissives, 36)

  return {
    group,
    wallAnchor: new THREE.Vector3(0, 2.42, 0.01),
    groundAnchor: new THREE.Vector3(0, 0.38, 0.6),
    wallMaterialTarget: panelMat,
    interiorLights,
    nightOnlyEmissives,
    rasterOnlyObjects,
    scallopMat: null
  }
}

/**
 * 2. 景区/社区林荫导视指示牌
 */
function buildParkTotemScene(wallType: WallMaterialType): BuiltEnvironment {
  const group = new THREE.Group()
  group.name = 'ParkTotemScene'
  const interiorLights: THREE.Light[] = []
  const nightOnlyEmissives: Array<{ mat: THREE.MeshStandardMaterial; base: number }> = []
  const rasterOnlyObjects: THREE.Object3D[] = []

  // 中央青石步道
  const pavingPbr = createPavingPbrTextures(false)
  const walkway = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 7.6),
    new THREE.MeshStandardMaterial({
      map: pavingPbr.map,
      bumpMap: pavingPbr.bumpMap,
      bumpScale: 0.015,
      roughnessMap: pavingPbr.roughnessMap,
      roughness: 0.62,
      metalness: 0.08
    })
  )
  walkway.rotation.x = -Math.PI / 2
  walkway.position.set(0, 0, 3.6)
  walkway.receiveShadow = true
  group.add(walkway)

  // 前后自然草坪绿地
  const grassMat = new THREE.MeshStandardMaterial({ color: '#334d30', roughness: 0.92, metalness: 0.02 })
  const backLawn = new THREE.Mesh(new THREE.PlaneGeometry(70, 38), grassMat)
  backLawn.rotation.x = -Math.PI / 2
  backLawn.position.set(0, 0.03, -19.2)
  backLawn.receiveShadow = true
  group.add(backLawn)

  const frontLawn = new THREE.Mesh(new THREE.PlaneGeometry(70, 24), grassMat)
  frontLawn.rotation.x = -Math.PI / 2
  frontLawn.position.set(0, 0.02, 19.4)
  frontLawn.receiveShadow = true
  group.add(frontLawn)

  // 路缘石
  const curbMat = new THREE.MeshStandardMaterial({ color: '#6b7078', roughness: 0.78 })
  const curb = new THREE.Mesh(new THREE.BoxGeometry(42, 0.14, 0.24), curbMat)
  curb.position.set(0, 0.07, -0.22)
  curb.receiveShadow = true
  group.add(curb)

  // 现代双柱落地导视指示牌
  const postMat = new THREE.MeshStandardMaterial({ color: '#21262e', metalness: 0.82, roughness: 0.32 })
  const brassMat = new THREE.MeshStandardMaterial({ color: '#c8a665', metalness: 0.88, roughness: 0.24 })

  for (const sx of [-2.02, 2.02]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.45, 0.22), postMat)
    post.position.set(sx, 1.725, -0.26)
    post.castShadow = true
    group.add(post)

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.38), curbMat)
    foot.position.set(sx, 0.08, -0.26)
    group.add(foot)
  }

  // 防雨挑檐雨棚顶盖
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.56, 0.14, 0.82), postMat)
  canopy.position.set(0, 3.48, -0.06)
  canopy.castShadow = true
  group.add(canopy)

  const canopyRim = new THREE.Mesh(new THREE.BoxGeometry(4.58, 0.035, 0.84), brassMat)
  canopyRim.position.set(0, 3.41, -0.06)
  group.add(canopyRim)

  // 导视主背板箱体 + 可换 PBR 正面板
  const boardBack = new THREE.Mesh(new THREE.BoxGeometry(3.92, 2.28, 0.2), postMat)
  boardBack.position.set(0, 2.15, -0.14)
  boardBack.castShadow = true
  boardBack.receiveShadow = true
  group.add(boardBack)

  const panelMat = new THREE.MeshStandardMaterial()
  applyWallPbrToMaterial(panelMat, wallType)
  const boardFace = new THREE.Mesh(new THREE.BoxGeometry(3.84, 2.18, 0.05), panelMat)
  boardFace.position.set(0, 2.15, -0.025)
  boardFace.castShadow = true
  boardFace.receiveShadow = true
  group.add(boardFace)

  // 挑檐底部暖光洗墙灯带 + 真实射灯
  const ledMat = new THREE.MeshStandardMaterial({
    color: '#fff4df',
    emissive: '#ffd596',
    emissiveIntensity: 5.5,
    roughness: 0.2
  })
  nightOnlyEmissives.push({ mat: ledMat, base: 5.5 })
  const ledBar = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.035, 0.06), ledMat)
  ledBar.position.set(0, 3.39, 0.22)
  group.add(ledBar)

  for (const lx of [-1.1, 1.1]) {
    const spot = new THREE.SpotLight('#ffdfb0', 7.2, 7.5, Math.PI / 3.5, 0.72, 1.5)
    spot.position.set(lx, 3.35, 0.28)
    spot.target.position.set(lx, 1.9, 0)
    group.add(spot, spot.target)
    interiorLights.push(spot)
  }

  // 两侧与背景自然景观树群
  const treeCoords: Array<[number, number, number, number]> = [
    [-3.6, -1.2, 1.15, 5],
    [3.7, -1.35, 1.2, 6],
    [-6.2, -3.4, 1.45, 7],
    [6.1, -3.2, 1.4, 8],
    [-1.8, -5.2, 1.35, 9],
    [2.3, -5.6, 1.5, 10]
  ]
  for (const [tx, tz, sc, seed] of treeCoords) {
    const t = createArchitecturalPlanter(seed)
    t.position.set(tx, 0, tz)
    t.scale.setScalar(sc)
    group.add(t)
  }

  return {
    group,
    wallAnchor: new THREE.Vector3(0, 2.15, 0.008),
    groundAnchor: new THREE.Vector3(0, 0, 1.2),
    wallMaterialTarget: panelMat,
    interiorLights,
    nightOnlyEmissives,
    rasterOnlyObjects,
    scallopMat: null
  }
}

/**
 * 3. 商场/交通枢纽悬吊导视吊牌
 */
function buildMallHangingScene(wallType: WallMaterialType): BuiltEnvironment {
  const group = new THREE.Group()
  group.name = 'MallHangingScene'
  const interiorLights: THREE.Light[] = []
  const nightOnlyEmissives: Array<{ mat: THREE.MeshStandardMaterial; base: number }> = []
  const rasterOnlyObjects: THREE.Object3D[] = []

  // 抛光水磨石商场通道地面
  const floorPbr = createPavingPbrTextures(true)
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 48),
    new THREE.MeshStandardMaterial({
      map: floorPbr.map,
      bumpMap: floorPbr.bumpMap,
      bumpScale: 0.006,
      roughnessMap: floorPbr.roughnessMap,
      roughness: 0.18,
      metalness: 0.14
    })
  )
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  group.add(floor)

  // 挑高格栅吊顶
  const ceilingMat = new THREE.MeshStandardMaterial({ color: '#dcd9d2', roughness: 0.65 })
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(18, 0.25, 42), ceilingMat)
  ceiling.position.set(0, 5.75, -6)
  group.add(ceiling)

  const slatMat = new THREE.MeshStandardMaterial({ color: '#c4b8a6', roughness: 0.52, metalness: 0.18 })
  for (let z = -18; z <= 8; z += 1.05) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.14, 0.08), slatMat)
    slat.position.set(0, 5.56, z)
    group.add(slat)
  }

  // 左右现代商场玻璃幕墙立柱与暖光商铺通道纵深
  const wallSideMat = new THREE.MeshStandardMaterial({ color: '#e5e0d7', roughness: 0.42, metalness: 0.08 })
  const goldMat = new THREE.MeshStandardMaterial({ color: '#d5b268', metalness: 0.9, roughness: 0.22 })
  const warmGlowMat = new THREE.MeshStandardMaterial({
    color: '#fff6e6',
    emissive: '#ffdba2',
    emissiveIntensity: 3.6,
    roughness: 0.2
  })
  nightOnlyEmissives.push({ mat: warmGlowMat, base: 3.6 })

  for (const sx of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5.8, 42), wallSideMat)
    sideWall.position.set(sx * 7.6, 2.9, -6)
    sideWall.receiveShadow = true
    group.add(sideWall)

    for (let z = -16; z <= 6; z += 5.5) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, 5.7, 0.55), wallSideMat)
      col.position.set(sx * 7.1, 2.85, z)
      group.add(col)

      const lightStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 4.4), warmGlowMat)
      lightStrip.position.set(sx * 6.85, 5.45, z)
      group.add(lightStrip)
    }

    const planter = createArchitecturalPlanter(sx > 0 ? 11 : 12)
    planter.position.set(sx * 5.3, 0, -2.5)
    planter.scale.setScalar(0.95)
    group.add(planter)
  }

  // 远端中庭暖光背景墙（避免一眼看黑）
  const farWall = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 6.2),
    new THREE.MeshStandardMaterial({ color: '#d6d1c8', roughness: 0.55 })
  )
  farWall.position.set(0, 3.0, -24)
  group.add(farWall)

  // 双拉丝不锈钢吊杆 + 天花法兰座
  const steelMat = new THREE.MeshStandardMaterial({ color: '#cfd5de', metalness: 0.94, roughness: 0.16 })
  const housingMat = new THREE.MeshStandardMaterial({ color: '#1b1f27', metalness: 0.85, roughness: 0.26 })
  for (const rx of [-1.75, 1.75]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 1.35, 16), steelMat)
    rod.position.set(rx, 5.02, -0.15)
    group.add(rod)

    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 18), goldMat)
    flange.position.set(rx, 5.6, -0.15)
    group.add(flange)
  }

  // 悬吊超薄导视吊牌箱体 + 香槟金外框 + 可换材质正面面板
  const signBox = new THREE.Mesh(new THREE.BoxGeometry(4.62, 1.48, 0.24), housingMat)
  signBox.position.set(0, 3.7, -0.15)
  signBox.castShadow = true
  signBox.receiveShadow = true
  group.add(signBox)

  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(4.68, 0.055, 0.27), goldMat)
  frameTop.position.set(0, 4.45, -0.15)
  group.add(frameTop)
  const frameBot = new THREE.Mesh(new THREE.BoxGeometry(4.68, 0.055, 0.27), goldMat)
  frameBot.position.set(0, 2.95, -0.15)
  group.add(frameBot)

  const panelMat = new THREE.MeshStandardMaterial()
  applyWallPbrToMaterial(panelMat, wallType)
  const frontFace = new THREE.Mesh(new THREE.BoxGeometry(4.52, 1.34, 0.04), panelMat)
  frontFace.position.set(0, 3.7, -0.02)
  frontFace.receiveShadow = true
  group.add(frontFace)

  // 吊牌顶部与底部柔光氛围条
  const topStrip = new THREE.Mesh(new THREE.BoxGeometry(4.48, 0.03, 0.06), warmGlowMat)
  topStrip.position.set(0, 4.41, 0.0)
  group.add(topStrip)
  const botStrip = new THREE.Mesh(new THREE.BoxGeometry(4.48, 0.03, 0.06), warmGlowMat)
  botStrip.position.set(0, 2.99, 0.0)
  group.add(botStrip)

  // 走廊顶光与吊牌前洗墙光
  for (const lx of [-2.0, 2.0]) {
    const wash = new THREE.SpotLight('#fff2dc', 9.5, 12, Math.PI / 3.2, 0.72, 1.3)
    wash.position.set(lx, 5.4, 2.4)
    wash.target.position.set(lx, 3.55, 0)
    group.add(wash, wash.target)
    interiorLights.push(wash)
  }

  return {
    group,
    wallAnchor: new THREE.Vector3(0, 3.7, 0.008),
    groundAnchor: new THREE.Vector3(0, 0, 0.8),
    wallMaterialTarget: panelMat,
    interiorLights,
    nightOnlyEmissives,
    rasterOnlyObjects,
    scallopMat: null
  }
}

/**
 * 4. 写字楼电梯厅楼层索引墙
 */
function buildElevatorDirectoryScene(wallType: WallMaterialType): BuiltEnvironment {
  const group = new THREE.Group()
  group.name = 'ElevatorDirectoryScene'
  const interiorLights: THREE.Light[] = []
  const nightOnlyEmissives: Array<{ mat: THREE.MeshStandardMaterial; base: number }> = []
  const rasterOnlyObjects: THREE.Object3D[] = []

  const floorPbr = createPavingPbrTextures(true)
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 34),
    new THREE.MeshStandardMaterial({
      map: floorPbr.map,
      bumpMap: floorPbr.bumpMap,
      bumpScale: 0.006,
      roughnessMap: floorPbr.roughnessMap,
      roughness: 0.2,
      metalness: 0.14
    })
  )
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  group.add(floor)

  // 后墙主体（浅暖灰石材）
  const stonePbr = createWallPbrTextures('warm-marble')
  const lobbyWallMat = new THREE.MeshStandardMaterial({
    map: stonePbr.map,
    bumpMap: stonePbr.bumpMap,
    bumpScale: 0.01,
    roughness: 0.42,
    metalness: 0.06,
    color: '#d4cfc7'
  })
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(18, 5.6, 0.45), lobbyWallMat)
  backWall.position.set(0, 2.8, -0.35)
  backWall.receiveShadow = true
  group.add(backWall)

  // 天花与暗槽灯
  const ceiling = new THREE.Mesh(
    new THREE.BoxGeometry(18, 0.35, 8.5),
    new THREE.MeshStandardMaterial({ color: '#1f232b', roughness: 0.72 })
  )
  ceiling.position.set(0, 5.65, 3.2)
  group.add(ceiling)

  const goldMat = new THREE.MeshStandardMaterial({ color: '#d4b068', metalness: 0.92, roughness: 0.2 })
  const doorMetalMat = new THREE.MeshStandardMaterial({ color: '#b89b66', metalness: 0.88, roughness: 0.26 })
  const darkRecessMat = new THREE.MeshStandardMaterial({ color: '#14171e', roughness: 0.65 })
  const coveMat = new THREE.MeshStandardMaterial({
    color: '#fff4df',
    emissive: '#ffd596',
    emissiveIntensity: 4.5,
    roughness: 0.2
  })
  nightOnlyEmissives.push({ mat: coveMat, base: 4.5 })

  // 中央嵌入式大型楼层索引导视看板（可换 5 种 PBR 材质）
  const panelFrame = new THREE.Mesh(new THREE.BoxGeometry(3.86, 4.12, 0.16), goldMat)
  panelFrame.position.set(0, 2.55, -0.09)
  group.add(panelFrame)

  const panelMat = new THREE.MeshStandardMaterial()
  applyWallPbrToMaterial(panelMat, wallType)
  const indexPanel = new THREE.Mesh(new THREE.BoxGeometry(3.68, 3.94, 0.08), panelMat)
  indexPanel.position.set(0, 2.55, -0.03)
  indexPanel.receiveShadow = true
  group.add(indexPanel)

  const topCove = new THREE.Mesh(new THREE.BoxGeometry(3.66, 0.04, 0.08), coveMat)
  topCove.position.set(0, 4.56, 0.02)
  group.add(topCove)

  // 左右对称两部拉丝香槟金双开电梯门厅 + 呼梯面板 + 顶楼层小灯箱
  for (const sx of [-1, 1]) {
    const ex = sx * 4.35
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(2.65, 3.32, 0.34), goldMat)
    jamb.position.set(ex, 1.66, -0.04)
    group.add(jamb)

    const recess = new THREE.Mesh(new THREE.BoxGeometry(2.26, 3.12, 0.28), darkRecessMat)
    recess.position.set(ex, 1.56, -0.01)
    group.add(recess)

    // 双开不锈钢电梯门板（带中央细缝）
    for (const dx of [-0.55, 0.55]) {
      const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.07, 3.06, 0.06), doorMetalMat)
      doorLeaf.position.set(ex + dx, 1.53, 0.05)
      doorLeaf.receiveShadow = true
      group.add(doorLeaf)
    }

    // 门楣电子楼层小指示屏
    const floorDisplay = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.04), darkRecessMat)
    floorDisplay.position.set(ex, 3.55, -0.09)
    group.add(floorDisplay)
    const digitGlow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.05), coveMat)
    digitGlow.position.set(ex, 3.55, -0.09)
    group.add(digitGlow)

    // 墙面呼梯按钮面板
    const callPlate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.44, 0.03), goldMat)
    callPlate.position.set(sx * 2.52, 1.32, -0.1)
    group.add(callPlate)

    // 侧墙围合
    const sideWing = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.6, 10), lobbyWallMat)
    sideWing.position.set(sx * 7.6, 2.8, 4.4)
    group.add(sideWing)
  }

  // 柔和洗墙光斑与真实射灯
  const scallopTex = createSpotlightScallopTexture()
  const scallopMat = new THREE.MeshBasicMaterial({
    map: scallopTex,
    color: '#ffe0b4',
    transparent: true,
    opacity: 0.2,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  const scallop = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.4), scallopMat)
  scallop.position.set(0, 3.45, 0.016)
  scallop.userData.rasterOnly = true
  rasterOnlyObjects.push(scallop)
  group.add(scallop)

  for (const lx of [-1.4, 1.4]) {
    const wash = new THREE.SpotLight('#ffefd6', 9.5, 11, Math.PI / 3.4, 0.72, 1.3)
    wash.position.set(lx, 5.3, 2.0)
    wash.target.position.set(lx, 2.5, 0)
    group.add(wash, wash.target)
    interiorLights.push(wash)
  }

  return {
    group,
    wallAnchor: new THREE.Vector3(0, 2.55, 0.014),
    groundAnchor: new THREE.Vector3(0, 0, 1.1),
    wallMaterialTarget: panelMat,
    interiorLights,
    nightOnlyEmissives,
    rasterOnlyObjects,
    scallopMat
  }
}

/**
 * 5. 商业街/走廊悬挑侧招门牌
 */
function buildCorridorBladeScene(wallType: WallMaterialType): BuiltEnvironment {
  const group = new THREE.Group()
  group.name = 'CorridorBladeScene'
  const interiorLights: THREE.Light[] = []
  const nightOnlyEmissives: Array<{ mat: THREE.MeshStandardMaterial; base: number }> = []
  const rasterOnlyObjects: THREE.Object3D[] = []

  const pavingPbr = createPavingPbrTextures(false)
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 44),
    new THREE.MeshStandardMaterial({
      map: pavingPbr.map,
      bumpMap: pavingPbr.bumpMap,
      bumpScale: 0.014,
      roughnessMap: pavingPbr.roughnessMap,
      roughness: 0.44,
      metalness: 0.14
    })
  )
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  group.add(floor)

  // 左侧建筑主墙体立柱（侧招安装依托墙面）
  const archPbr = createWallPbrTextures('dark-slate')
  const wallMat = new THREE.MeshStandardMaterial({
    map: archPbr.map,
    bumpMap: archPbr.bumpMap,
    bumpScale: 0.016,
    roughnessMap: archPbr.roughnessMap,
    roughness: 0.68,
    metalness: 0.1
  })
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(2.4, 6.2, 22), wallMat)
  leftWall.position.set(-3.25, 3.1, -5.5)
  leftWall.castShadow = true
  leftWall.receiveShadow = true
  group.add(leftWall)

  // 挑檐廊顶与暖光筒灯
  const trimMat = new THREE.MeshStandardMaterial({ color: '#181c23', metalness: 0.86, roughness: 0.26 })
  const goldMat = new THREE.MeshStandardMaterial({ color: '#d5b268', metalness: 0.9, roughness: 0.22 })
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.26, 22), trimMat)
  ceiling.position.set(1.2, 5.15, -5.5)
  group.add(ceiling)

  // 重型黑钢侧装法兰底座 + 双水平支臂
  const flange = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.35, 0.56), trimMat)
  flange.position.set(-2.0, 2.68, -0.14)
  flange.castShadow = true
  group.add(flange)

  for (const ay of [1.92, 3.44]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.72, 16), trimMat)
    arm.rotation.z = Math.PI / 2
    arm.position.set(-1.66, ay, -0.14)
    arm.castShadow = true
    group.add(arm)

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 16), goldMat)
    collar.rotation.z = Math.PI / 2
    collar.position.set(-1.92, ay, -0.14)
    group.add(collar)
  }

  // 悬挑双面刀牌/侧招灯箱主体（正面可换 5 种 PBR 材质）
  const bladeBody = new THREE.Mesh(new THREE.BoxGeometry(3.16, 2.08, 0.24), trimMat)
  bladeBody.position.set(0.24, 2.68, -0.14)
  bladeBody.castShadow = true
  bladeBody.receiveShadow = true
  group.add(bladeBody)

  const bladeRim = new THREE.Mesh(new THREE.BoxGeometry(3.22, 2.14, 0.08), goldMat)
  bladeRim.position.set(0.24, 2.68, -0.14)
  group.add(bladeRim)

  const panelMat = new THREE.MeshStandardMaterial()
  applyWallPbrToMaterial(panelMat, wallType)
  const bladeFace = new THREE.Mesh(new THREE.BoxGeometry(3.04, 1.96, 0.05), panelMat)
  bladeFace.position.set(0.24, 2.68, -0.025)
  bladeFace.receiveShadow = true
  group.add(bladeFace)

  // 走廊远景纵深柱与暖光壁灯
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#fff4de',
    emissive: '#ffd28c',
    emissiveIntensity: 5.0,
    roughness: 0.2
  })
  nightOnlyEmissives.push({ mat: glowMat, base: 5.0 })

  for (let z = -3; z >= -14; z -= 4.2) {
    const sconce = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.14), glowMat)
    sconce.position.set(-2.0, 3.05, z)
    group.add(sconce)
  }

  const planter = createArchitecturalPlanter(14)
  planter.position.set(-1.45, 0, -3.6)
  planter.scale.setScalar(0.95)
  group.add(planter)

  // 顶部照向侧招灯箱的射灯
  const spot = new THREE.SpotLight('#ffdfb0', 10.5, 10, Math.PI / 3.4, 0.72, 1.3)
  spot.position.set(0.6, 4.9, 2.2)
  spot.target.position.set(0.24, 2.65, 0)
  group.add(spot, spot.target)
  interiorLights.push(spot)

  return {
    group,
    wallAnchor: new THREE.Vector3(0.24, 2.68, 0.008),
    groundAnchor: new THREE.Vector3(0.24, 0, 1.0),
    wallMaterialTarget: panelMat,
    interiorLights,
    nightOnlyEmissives,
    rasterOnlyObjects,
    scallopMat: null
  }
}

/**
 * 6. 高端商业地库发光导视吊牌
 */
function buildGarageSignageScene(wallType: WallMaterialType): BuiltEnvironment {
  const group = new THREE.Group()
  group.name = 'GarageSignageScene'
  const interiorLights: THREE.Light[] = []
  const nightOnlyEmissives: Array<{ mat: THREE.MeshStandardMaterial; base: number }> = []
  const rasterOnlyObjects: THREE.Object3D[] = []

  // 高端微反光深灰环氧地坪
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 56),
    new THREE.MeshStandardMaterial({
      color: '#282d35',
      roughness: 0.24,
      metalness: 0.18
    })
  )
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  group.add(floor)

  // 车道双黄/白标线与两侧车位标线
  const lineWhiteMat = new THREE.MeshStandardMaterial({ color: '#d8dee8', roughness: 0.55 })
  const lineAccentMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.5 })
  for (const lx of [-3.6, 3.6]) {
    const laneLine = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 48), lineWhiteMat)
    laneLine.rotation.x = -Math.PI / 2
    laneLine.position.set(lx, 0.006, -10)
    group.add(laneLine)
  }
  for (let z = -22; z <= 8; z += 4.2) {
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 1.9), lineAccentMat)
    dash.rotation.x = -Math.PI / 2
    dash.position.set(0, 0.006, z)
    group.add(dash)
  }

  // 深灰工业风顶棚 + 两侧结构柱 + 连续线性 LED 顶灯带
  const concreteMat = new THREE.MeshStandardMaterial({ color: '#1b1f26', roughness: 0.82 })
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(28, 0.35, 52), concreteMat)
  ceiling.position.set(0, 4.75, -10)
  group.add(ceiling)

  const tubeMat = new THREE.MeshStandardMaterial({
    color: '#f4f9ff',
    emissive: '#cce8ff',
    emissiveIntensity: 5.5,
    roughness: 0.18
  })
  nightOnlyEmissives.push({ mat: tubeMat, base: 5.5 })

  const pillarMat = new THREE.MeshStandardMaterial({ color: '#393f4a', roughness: 0.65 })
  const warnMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.45 })

  for (const sx of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4.9, 52), concreteMat)
    sideWall.position.set(sx * 9.8, 2.45, -10)
    group.add(sideWall)

    for (let z = -20; z <= 6; z += 6.5) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 4.7, 0.85), pillarMat)
      pillar.position.set(sx * 5.6, 2.35, z)
      pillar.castShadow = true
      group.add(pillar)

      const kick = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.85, 0.88), warnMat)
      kick.position.set(sx * 5.6, 0.425, z)
      group.add(kick)

      const lightTube = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 4.2), tubeMat)
      lightTube.position.set(sx * 2.4, 4.5, z)
      group.add(lightTube)
    }
  }

  // 远端地库墙壁
  const farWall = new THREE.Mesh(new THREE.PlaneGeometry(22, 5.2), concreteMat)
  farWall.position.set(0, 2.5, -30)
  group.add(farWall)

  // 悬吊双杆 + 车道正上方宽幅发光导视吊牌箱体
  const steelMat = new THREE.MeshStandardMaterial({ color: '#262b34', metalness: 0.86, roughness: 0.28 })
  const cyanLedMat = new THREE.MeshStandardMaterial({
    color: '#e0f7ff',
    emissive: '#38bdf8',
    emissiveIntensity: 5.0,
    roughness: 0.2
  })
  nightOnlyEmissives.push({ mat: cyanLedMat, base: 5.0 })

  for (const rx of [-2.05, 2.05]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 14), steelMat)
    rod.position.set(rx, 4.22, -0.14)
    group.add(rod)
  }

  const signBody = new THREE.Mesh(new THREE.BoxGeometry(5.1, 1.32, 0.26), steelMat)
  signBody.position.set(0, 3.12, -0.14)
  signBody.castShadow = true
  signBody.receiveShadow = true
  group.add(signBody)

  const panelMat = new THREE.MeshStandardMaterial()
  applyWallPbrToMaterial(panelMat, wallType)
  const frontFace = new THREE.Mesh(new THREE.BoxGeometry(4.96, 1.18, 0.04), panelMat)
  frontFace.position.set(0, 3.12, -0.015)
  frontFace.receiveShadow = true
  group.add(frontFace)

  const bottomAccent = new THREE.Mesh(new THREE.BoxGeometry(4.98, 0.04, 0.08), cyanLedMat)
  bottomAccent.position.set(0, 2.46, -0.02)
  group.add(bottomAccent)

  for (const lx of [-2.2, 2.2]) {
    const spot = new THREE.SpotLight('#e6f2ff', 9.0, 12, Math.PI / 3.2, 0.72, 1.3)
    spot.position.set(lx, 4.45, 2.6)
    spot.target.position.set(lx, 3.0, 0)
    group.add(spot, spot.target)
    interiorLights.push(spot)
  }

  return {
    group,
    wallAnchor: new THREE.Vector3(0, 3.12, 0.01),
    groundAnchor: new THREE.Vector3(0, 0, 1.0),
    wallMaterialTarget: panelMat,
    interiorLights,
    nightOnlyEmissives,
    rasterOnlyObjects,
    scallopMat: null
  }
}
