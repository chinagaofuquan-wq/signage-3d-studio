import * as THREE from 'three'
import type {
  PhotoSceneParams,
  SceneEnvironmentType,
  SignageSceneStyleType,
  StorefrontStyleType,
  TimeOfDay,
  WallMaterialType
} from '../types/signage'
import {
  createCityBuildingTexture,
  createPavingPbrTextures,
  createSpotlightScallopTexture,
  createWallPbrTextures
} from './PbrTextures'
import { buildStorefrontBusinessDetails } from './StorefrontPresets'
import { buildSignageSceneEnvironment } from './SignageSceneCatalog'

export interface BuiltEnvironment {
  group: THREE.Group
  wallAnchor: THREE.Vector3
  groundAnchor: THREE.Vector3
  wallMaterialTarget: THREE.MeshStandardMaterial | null
  /** 现场实拍照片墙专用材质与物理尺寸（用于日夜压暗调色与精确框选定位） */
  photoWallMat?: THREE.MeshStandardMaterial
  photoWallSize?: { width: number; height: number }
  interiorLights: THREE.Light[]
  nightOnlyEmissives: Array<{ mat: THREE.MeshStandardMaterial; base: number }>
  /** 仅用于实时光栅模式的辅助光晕（光追模式下自动隐藏，交由物理光线追踪计算） */
  rasterOnlyObjects: THREE.Object3D[]
  scallopMat: THREE.MeshBasicMaterial | null
}

/**
 * 精致商业景观树盆栽（真实弯曲木干 + 大量薄片自然叶片，告别多面体球简模）
 */
export function createArchitecturalPlanter(seed = 1): THREE.Group {
  const g = new THREE.Group()

  // 水泥质感梯形收口花箱 + 金属压边
  const potMat = new THREE.MeshStandardMaterial({
    color: '#292d36',
    roughness: 0.76,
    metalness: 0.12
  })
  const pot = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.66, 0.84), potMat)
  pot.position.y = 0.33
  pot.castShadow = true
  pot.receiveShadow = true
  g.add(pot)

  const rim = new THREE.Mesh(
    new THREE.BoxGeometry(0.88, 0.055, 0.88),
    new THREE.MeshStandardMaterial({ color: '#171a21', metalness: 0.78, roughness: 0.28 })
  )
  rim.position.y = 0.66
  g.add(rim)

  // 鹅卵石铺面
  const soil = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.04, 0.76),
    new THREE.MeshStandardMaterial({ color: '#463f38', roughness: 0.94 })
  )
  soil.position.y = 0.65
  g.add(soil)

  // 主干与二级枝杈
  const barkMat = new THREE.MeshStandardMaterial({ color: '#4c3829', roughness: 0.88 })
  const mainTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.048, 0.98, 10), barkMat)
  mainTrunk.position.set(0, 1.12, 0)
  mainTrunk.rotation.z = 0.05
  mainTrunk.castShadow = true
  g.add(mainTrunk)

  const branches = [
    { pos: [0.14, 1.34, 0.06], rot: [0.35, 0.2, -0.58], len: 0.56 },
    { pos: [-0.15, 1.38, -0.05], rot: [-0.28, -0.3, 0.55], len: 0.58 },
    { pos: [0.05, 1.48, -0.13], rot: [-0.52, 0.15, -0.22], len: 0.5 },
    { pos: [-0.06, 1.5, 0.14], rot: [0.48, -0.2, 0.26], len: 0.48 }
  ]
  for (const b of branches) {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, b.len, 8), barkMat)
    br.position.set(b.pos[0], b.pos[1], b.pos[2])
    br.rotation.set(b.rot[0], b.rot[1], b.rot[2])
    br.castShadow = true
    g.add(br)
  }

  // 自然橄榄树/琴叶榕薄片叶簇（110 片交错角度椭圆叶片，光追下呈现真实叶片透光与细腻碎影）
  const leafGeo = new THREE.CircleGeometry(0.088, 6)
  leafGeo.scale(1.38, 0.66, 1)

  const leafMats = [
    new THREE.MeshStandardMaterial({ color: '#2f4d35', roughness: 0.62, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: '#3d6141', roughness: 0.58, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: '#243d2a', roughness: 0.68, side: THREE.DoubleSide })
  ]

  let s = seed * 9187 + 13
  const rnd = () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }

  const canopyCenters = [
    [0, 1.82, 0, 0.34],
    [0.28, 1.56, 0.14, 0.28],
    [-0.28, 1.6, -0.1, 0.28],
    [0.12, 1.66, -0.24, 0.26],
    [-0.14, 1.64, 0.24, 0.26]
  ]

  for (const [cx, cy, cz, rad] of canopyCenters) {
    for (let i = 0; i < 22; i++) {
      const theta = rnd() * Math.PI * 2
      const phi = Math.acos(2 * rnd() - 1)
      const r = rad * (0.45 + 0.55 * rnd())
      const leaf = new THREE.Mesh(leafGeo, leafMats[i % leafMats.length])
      leaf.position.set(
        cx + Math.sin(phi) * Math.cos(theta) * r,
        cy + Math.cos(phi) * r * 0.78,
        cz + Math.sin(phi) * Math.sin(theta) * r
      )
      leaf.rotation.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI)
      leaf.scale.setScalar(0.75 + rnd() * 0.55)
      leaf.castShadow = true
      g.add(leaf)
    }
  }

  return g
}

export function applyWallPbrToMaterial(
  mat: THREE.MeshStandardMaterial,
  wallType: WallMaterialType
): void {
  mat.map?.dispose()
  mat.bumpMap?.dispose()
  mat.roughnessMap?.dispose()

  const pbr = createWallPbrTextures(wallType)
  mat.map = pbr.map
  mat.bumpMap = pbr.bumpMap
  mat.roughnessMap = pbr.roughnessMap
  mat.bumpScale = pbr.bumpScale
  mat.roughness = pbr.roughness
  mat.metalness = pbr.metalness
  mat.color.set(pbr.color)
  mat.needsUpdate = true
}

export function buildSceneEnvironment(
  sceneType: SceneEnvironmentType,
  wallType: WallMaterialType,
  photoTexture?: THREE.Texture | null,
  photoParams?: PhotoSceneParams,
  storefrontStyle: StorefrontStyleType = 'cafe',
  signageSceneStyle: SignageSceneStyleType = 'wayfinding-pylon'
): BuiltEnvironment {
  if (sceneType === 'storefront') return buildStorefront(wallType, storefrontStyle)
  if (sceneType === 'lobby') return buildSignageSceneEnvironment(signageSceneStyle, wallType)
  if (sceneType === 'photo-scene') return buildPhotoScene(photoTexture ?? null, photoParams)
  return buildOutdoorPlaza()
}

/**
 * 为尚未上传实拍图的「现场实拍」模式生成一张带空白门头招牌位的写实参考底图
 */
function createDefaultStorefrontPhotoTexture(): THREE.CanvasTexture {
  const w = 1280
  const h = 720
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!

  // 街景天空与建筑背景
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.45)
  sky.addColorStop(0, '#7ba4d0')
  sky.addColorStop(1, '#dce7f2')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)

  // 二层建筑立面
  ctx.fillStyle = '#5f656e'
  ctx.fillRect(0, 56, w, 125)
  for (let x = 40; x < w; x += 110) {
    ctx.fillStyle = '#3c434d'
    ctx.fillRect(x, 76, 76, 86)
  }

  // 一层空门头招牌大梁区域（灰色铝塑板，方便用户直接看到上墙效果）
  const fasciaGrad = ctx.createLinearGradient(0, 178, 0, 355)
  fasciaGrad.addColorStop(0, '#363b44')
  fasciaGrad.addColorStop(1, '#272b33')
  ctx.fillStyle = fasciaGrad
  ctx.fillRect(60, 178, w - 120, 178)

  ctx.strokeStyle = 'rgba(255,255,255,0.08)'
  ctx.lineWidth = 2
  for (let x = 60; x <= w - 60; x += 290) {
    ctx.beginPath()
    ctx.moveTo(x, 178)
    ctx.lineTo(x, 356)
    ctx.stroke()
  }

  // 两侧石材墙柱
  ctx.fillStyle = '#474c54'
  ctx.fillRect(0, 178, 62, 470)
  ctx.fillRect(w - 62, 178, 62, 470)

  // 下方商铺玻璃橱窗与门框
  ctx.fillStyle = '#1d2229'
  ctx.fillRect(62, 356, w - 124, 290)
  const glassGrad = ctx.createLinearGradient(62, 356, w - 62, 646)
  glassGrad.addColorStop(0, '#3d4c5c')
  glassGrad.addColorStop(0.5, '#2b333d')
  glassGrad.addColorStop(1, '#1e252e')
  ctx.fillStyle = glassGrad
  ctx.fillRect(80, 368, w - 160, 268)

  ctx.strokeStyle = '#12151a'
  ctx.lineWidth = 10
  for (const mx of [390, 640, 890]) {
    ctx.beginPath()
    ctx.moveTo(mx, 362)
    ctx.lineTo(mx, 642)
    ctx.stroke()
  }

  // 门口人行道地面
  ctx.fillStyle = '#8b8f96'
  ctx.fillRect(0, 644, w, h - 644)

  // 提示角标（上传自己实拍图后自动替换）
  ctx.fillStyle = 'rgba(255,255,255,0.22)'
  ctx.font = '600 18px "Microsoft YaHei", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('示例空门头底图 · 可在右侧上传你的真实商铺门头/大堂照片', w / 2, 336)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function buildPhotoScene(
  photoTexture: THREE.Texture | null,
  photoParams?: PhotoSceneParams
): BuiltEnvironment {
  const group = new THREE.Group()
  group.name = 'PhotoSceneEnvironment'

  const aspect = Math.max(0.6, Math.min(2.6, photoParams?.aspectRatio ?? 16 / 9))
  const wallW = 13.4
  const wallH = wallW / aspect

  const activeTex = photoTexture ?? createDefaultStorefrontPhotoTexture()
  activeTex.colorSpace = THREE.SRGBColorSpace

  // 实拍墙面材质：既清晰呈现真实照片细节，又真实接收 3D 发光字的阴影与背打光线！
  const photoWallMat = new THREE.MeshStandardMaterial({
    map: activeTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: activeTex,
    emissiveIntensity: 0.62,
    roughness: 0.78,
    metalness: 0.04
  })

  const photoPlane = new THREE.Mesh(new THREE.PlaneGeometry(wallW, wallH), photoWallMat)
  photoPlane.position.set(0, wallH / 2, 0)
  photoPlane.receiveShadow = true
  group.add(photoPlane)

  // 四周暗色延伸遮罩背板，避免轻微旋转镜头时边缘透出天空背景
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#0e1118',
    roughness: 0.92
  })
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(46, 30), frameMat)
  backdrop.position.set(0, wallH / 2, -0.12)
  group.add(backdrop)

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(46, 26),
    new THREE.MeshStandardMaterial({ color: '#171a22', roughness: 0.65, metalness: 0.1 })
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.set(0, 0, 12.8)
  ground.receiveShadow = true
  group.add(ground)

  const boxX = photoParams?.boxX ?? 0.5
  const boxY = photoParams?.boxY ?? 0.34
  const anchorX = (boxX - 0.5) * wallW
  const anchorY = (1 - boxY) * wallH

  return {
    group,
    wallAnchor: new THREE.Vector3(anchorX, anchorY, 0.015),
    groundAnchor: new THREE.Vector3(anchorX, 0.1, 0.4),
    wallMaterialTarget: null,
    photoWallMat,
    photoWallSize: { width: wallW, height: wallH },
    interiorLights: [],
    nightOnlyEmissives: [],
    rasterOnlyObjects: [],
    scallopMat: null
  }
}

function buildStorefront(
  wallType: WallMaterialType,
  storefrontStyle: StorefrontStyleType = 'cafe'
): BuiltEnvironment {
  const group = new THREE.Group()
  group.name = 'StorefrontEnvironment'
  const interiorLights: THREE.Light[] = []
  const nightOnlyEmissives: Array<{ mat: THREE.MeshStandardMaterial; base: number }> = []
  const rasterOnlyObjects: THREE.Object3D[] = []

  // 微湿花岗岩人行道铺装（含法线凹凸与反光差异）
  const pavingPbr = createPavingPbrTextures(false)
  const groundMat = new THREE.MeshStandardMaterial({
    map: pavingPbr.map,
    bumpMap: pavingPbr.bumpMap,
    bumpScale: 0.018,
    roughnessMap: pavingPbr.roughnessMap,
    roughness: 0.56,
    metalness: 0.16
  })
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(76, 76), groundMat)
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  group.add(ground)

  // 街道路缘石与柏油马路
  const curbMat = new THREE.MeshStandardMaterial({ color: '#454a54', roughness: 0.78 })
  const curb = new THREE.Mesh(new THREE.BoxGeometry(56, 0.14, 0.38), curbMat)
  curb.position.set(0, 0.07, 5.2)
  curb.receiveShadow = true
  group.add(curb)

  const roadMat = new THREE.MeshStandardMaterial({ color: '#1b1f26', roughness: 0.44, metalness: 0.14 })
  const road = new THREE.Mesh(new THREE.PlaneGeometry(76, 18), roadMat)
  road.rotation.x = -Math.PI / 2
  road.position.set(0, -0.02, 14.2)
  road.receiveShadow = true
  group.add(road)

  // 建筑外立面两侧干挂石材立柱与邻铺墙体
  const archPbr = createWallPbrTextures('dark-slate')
  const archMat = new THREE.MeshStandardMaterial({
    map: archPbr.map,
    bumpMap: archPbr.bumpMap,
    bumpScale: 0.018,
    roughnessMap: archPbr.roughnessMap,
    roughness: 0.74,
    metalness: 0.1
  })
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 8.8, 1.65), archMat)
    pillar.position.set(side * 6.05, 4.4, -0.8)
    pillar.castShadow = true
    pillar.receiveShadow = true
    group.add(pillar)

    const wingWall = new THREE.Mesh(new THREE.BoxGeometry(11, 8.8, 1.35), archMat)
    wingWall.position.set(side * 12.8, 4.4, -1.08)
    wingWall.receiveShadow = true
    group.add(wingWall)
  }

  // 二层现代建筑玻璃幕墙立面、铝格栅与挑檐
  const trimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#171a22'),
    metalness: 0.85,
    roughness: 0.28
  })
  const upperCornice = new THREE.Mesh(new THREE.BoxGeometry(24, 0.26, 1.15), trimMat)
  upperCornice.position.set(0, 6.24, -0.22)
  upperCornice.castShadow = true
  group.add(upperCornice)

  const upperFacade = new THREE.Mesh(
    new THREE.BoxGeometry(18.5, 2.5, 0.8),
    new THREE.MeshStandardMaterial({ color: '#1b2029', roughness: 0.25, metalness: 0.6 })
  )
  upperFacade.position.set(0, 7.55, -0.58)
  group.add(upperFacade)

  for (let gx = -8.4; gx <= 8.4; gx += 0.65) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.32, 0.18), trimMat)
    fin.position.set(gx, 7.5, -0.1)
    fin.castShadow = true
    group.add(fin)
  }

  // 真实物理分块干挂招牌底板（4 列 × 2 行真实缝隙，光追下每条缝隙都有真实环境光遮蔽！）
  const fasciaBack = new THREE.Mesh(
    new THREE.BoxGeometry(9.65, 2.62, 0.36),
    new THREE.MeshStandardMaterial({ color: '#0b0d12', roughness: 0.9 })
  )
  fasciaBack.position.set(0, 4.78, -0.26)
  group.add(fasciaBack)

  const fasciaMat = new THREE.MeshStandardMaterial()
  applyWallPbrToMaterial(fasciaMat, wallType)

  const cols = 4
  const rows = 2
  const gap = 0.024
  const totalW = 9.56
  const totalH = 2.56
  const tileW = (totalW - gap * (cols - 1)) / cols
  const tileH = (totalH - gap * (rows - 1)) / rows
  const tileGeo = new THREE.BoxGeometry(tileW, tileH, 0.08)

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const tile = new THREE.Mesh(tileGeo, fasciaMat)
      const tx = -totalW / 2 + tileW / 2 + c * (tileW + gap)
      const ty = 4.78 - totalH / 2 + tileH / 2 + r * (tileH + gap)
      tile.position.set(tx, ty, -0.04)
      tile.castShadow = true
      tile.receiveShadow = true
      group.add(tile)
    }
  }

  // 门头上下黑钛铝型材收边压条
  const topTrim = new THREE.Mesh(new THREE.BoxGeometry(9.88, 0.15, 0.68), trimMat)
  topTrim.position.set(0, 6.11, -0.16)
  group.add(topTrim)

  const bottomTrim = new THREE.Mesh(new THREE.BoxGeometry(9.88, 0.14, 0.68), trimMat)
  bottomTrim.position.set(0, 3.45, -0.16)
  group.add(bottomTrim)

  // 门头顶部 4 盏悬臂洗墙射灯（高能量自发光灯泡 + 真实 SpotLight 参与光追照明！）
  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#fff6e2',
    emissive: '#ffd28e',
    emissiveIntensity: 8.5,
    roughness: 0.2
  })
  nightOnlyEmissives.push({ mat: bulbMat, base: 8.5 })

  for (const lx of [-3.3, -1.1, 1.1, 3.3]) {
    const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 16), trimMat)
    basePlate.rotation.x = Math.PI / 2
    basePlate.position.set(lx, 5.98, 0.02)
    group.add(basePlate)

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 12), trimMat)
    arm.rotation.x = Math.PI / 2
    arm.position.set(lx, 5.98, 0.44)
    group.add(arm)

    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.095, 0.18, 16), trimMat)
    head.rotation.x = 0.58
    head.position.set(lx, 5.92, 0.86)
    group.add(head)

    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.075, 16), bulbMat)
    bulb.rotation.x = Math.PI / 2 + 0.58
    bulb.position.set(lx, 5.83, 0.81)
    group.add(bulb)

    // 真实射灯光源（光追下在岩板墙面投射出物理精准的洗墙光斑与文字软影！）
    const spot = new THREE.SpotLight('#ffdeb0', 7.5, 9, Math.PI / 4.2, 0.72, 1.5)
    spot.position.set(lx, 5.8, 0.82)
    spot.target.position.set(lx, 4.4, 0)
    group.add(spot, spot.target)
    interiorLights.push(spot)
  }

  // 实时模式辅助洗墙光斑（光追模式自动隐藏）
  const scallopTex = createSpotlightScallopTexture()
  const scallopMat = new THREE.MeshBasicMaterial({
    map: scallopTex,
    color: new THREE.Color('#ffe0b2'),
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  const scallopPlane = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 2.3), scallopMat)
  scallopPlane.position.set(0, 4.92, 0.008)
  scallopPlane.userData.rasterOnly = true
  rasterOnlyObjects.push(scallopPlane)
  group.add(scallopPlane)

  // 按所选商业业态构建差异化实体 3D 室内空间与外立面特征（中式宫灯/奶茶雨棚/服装模特/酒吧霓虹/科技展厅/医美/商超等）
  const businessDetails = buildStorefrontBusinessDetails(storefrontStyle)
  group.add(businessDetails.group)
  interiorLights.push(...businessDetails.lights)
  nightOnlyEmissives.push(...businessDetails.nightEmissives)

  // 物理透射反光钢化玻璃橱窗（光追下同时真实折射室内与反射街景天空！）
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#eef7ff'),
    transmission: 0.92,
    ior: 1.5,
    thickness: 0.04,
    roughness: 0.04,
    metalness: 0.02,
    transparent: true,
    opacity: 1
  })
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 3.38), glassMat)
  glass.position.set(0, 1.7, -0.3)
  group.add(glass)

  // 垂直窗框立挺 + 底部踢脚横梁
  for (const mx of [-4.6, -1.65, 1.65, 4.6]) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.09, 3.42, 0.16), trimMat)
    mullion.position.set(mx, 1.71, -0.28)
    mullion.castShadow = true
    group.add(mullion)
  }
  const baseKick = new THREE.Mesh(new THREE.BoxGeometry(9.25, 0.18, 0.18), trimMat)
  baseKick.position.set(0, 0.09, -0.28)
  group.add(baseKick)

  // 双开玻璃门黄铜/香槟金长拉手
  const handleMat = new THREE.MeshStandardMaterial({
    color: '#e5c687',
    metalness: 0.92,
    roughness: 0.18
  })
  for (const hx of [-0.14, 0.14]) {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.88, 12), handleMat)
    handle.position.set(hx, 1.26, -0.15)
    group.add(handle)
  }

  // 门口迎宾踏垫
  const matMesh = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.025, 0.95),
    new THREE.MeshStandardMaterial({ color: '#1b1e24', roughness: 0.95 })
  )
  matMesh.position.set(0, 0.013, 0.35)
  matMesh.receiveShadow = true
  group.add(matMesh)

  // 两侧精细真叶景观盆栽
  const leftPlanter = createArchitecturalPlanter(1)
  leftPlanter.position.set(-5.15, 0, 0.65)
  group.add(leftPlanter)

  const rightPlanter = createArchitecturalPlanter(2)
  rightPlanter.position.set(5.15, 0, 0.65)
  group.add(rightPlanter)

  // 商业街现代金属路灯
  const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 6.2, 16), trimMat)
  lampPole.position.set(7.2, 3.1, 4.5)
  lampPole.castShadow = true
  group.add(lampPole)

  const lampHeadMat = new THREE.MeshStandardMaterial({
    color: '#fff4dc',
    emissive: '#ffc978',
    emissiveIntensity: 6.0
  })
  nightOnlyEmissives.push({ mat: lampHeadMat, base: 6.0 })
  const lampGlobe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 20), lampHeadMat)
  lampGlobe.position.set(7.2, 6.25, 4.5)
  group.add(lampGlobe)

  const streetLight = new THREE.PointLight('#ffd294', 12, 18, 1.8)
  streetLight.position.set(7.2, 6.0, 4.5)
  group.add(streetLight)
  interiorLights.push(streetLight)

  return {
    group,
    wallAnchor: new THREE.Vector3(0, 4.78, 0.008),
    groundAnchor: new THREE.Vector3(0, 0, 2.2),
    wallMaterialTarget: fasciaMat,
    interiorLights,
    nightOnlyEmissives,
    rasterOnlyObjects,
    scallopMat
  }
}

export function buildLobbyEnvironment(wallType: WallMaterialType): BuiltEnvironment {
  const group = new THREE.Group()
  group.name = 'LobbyEnvironment'
  const interiorLights: THREE.Light[] = []
  const nightOnlyEmissives: Array<{ mat: THREE.MeshStandardMaterial; base: number }> = []
  const rasterOnlyObjects: THREE.Object3D[] = []

  const floorPbr = createPavingPbrTextures(true)
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorPbr.map,
    bumpMap: floorPbr.bumpMap,
    bumpScale: 0.008,
    roughnessMap: floorPbr.roughnessMap,
    roughness: 0.22,
    metalness: 0.14
  })
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), floorMat)
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  group.add(floor)

  // 大堂主背景形象墙（完整 PBR）
  const wallMat = new THREE.MeshStandardMaterial()
  applyWallPbrToMaterial(wallMat, wallType)
  const mainWall = new THREE.Mesh(new THREE.BoxGeometry(10.6, 5.7, 0.45), wallMat)
  mainWall.position.set(0, 2.85, -0.225)
  mainWall.receiveShadow = true
  group.add(mainWall)

  const sideWallMat = new THREE.MeshStandardMaterial({ color: '#1b1f27', roughness: 0.65 })
  const goldTrim = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cba460'),
    metalness: 0.9,
    roughness: 0.22
  })
  const coveMat = new THREE.MeshStandardMaterial({
    color: '#fff4df',
    emissive: '#ffd596',
    emissiveIntensity: 4.5,
    roughness: 0.2
  })
  nightOnlyEmissives.push({ mat: coveMat, base: 4.5 })

  for (const sx of [-1, 1]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5.7, 0.56), goldTrim)
    trim.position.set(sx * 5.36, 2.85, -0.18)
    group.add(trim)

    const sideLed = new THREE.Mesh(new THREE.BoxGeometry(0.045, 5.5, 0.06), coveMat)
    sideLed.position.set(sx * 5.26, 2.85, 0.03)
    group.add(sideLed)

    const wing = new THREE.Mesh(new THREE.BoxGeometry(6.5, 5.8, 0.4), sideWallMat)
    wing.position.set(sx * 8.65, 2.9, -0.65)
    group.add(wing)

    const planter = createArchitecturalPlanter(sx > 0 ? 4 : 3)
    planter.position.set(sx * 4.55, 0, 1.35)
    planter.scale.setScalar(0.95)
    group.add(planter)
  }

  const ceiling = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.4, 5.2),
    new THREE.MeshStandardMaterial({ color: '#191c23', roughness: 0.8 })
  )
  ceiling.position.set(0, 5.85, 1.8)
  group.add(ceiling)

  const coveStrip = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.06, 0.12), coveMat)
  coveStrip.position.set(0, 5.64, 0.24)
  group.add(coveStrip)

  const scallopTex = createSpotlightScallopTexture()
  const scallopMat = new THREE.MeshBasicMaterial({
    map: scallopTex,
    color: new THREE.Color('#ffdfb0'),
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  const scallop = new THREE.Mesh(new THREE.PlaneGeometry(10.0, 2.8), scallopMat)
  scallop.position.set(0, 4.45, 0.008)
  scallop.userData.rasterOnly = true
  rasterOnlyObjects.push(scallop)
  group.add(scallop)

  // 奢华拼花石材接待前台 + 台面艺术花器与极简台灯
  const deskMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#232730'),
    roughness: 0.34,
    metalness: 0.22
  })
  const desk = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.04, 0.88), deskMat)
  desk.position.set(0, 0.52, 2.45)
  desk.castShadow = true
  desk.receiveShadow = true
  group.add(desk)

  const deskFrontAccent = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.04, 0.02), goldTrim)
  deskFrontAccent.position.set(0, 0.72, 2.9)
  group.add(deskFrontAccent)

  const deskTop = new THREE.Mesh(
    new THREE.BoxGeometry(4.74, 0.08, 0.98),
    new THREE.MeshStandardMaterial({ color: '#ebe6de', roughness: 0.22, metalness: 0.06 })
  )
  deskTop.position.set(0, 1.08, 2.45)
  group.add(deskTop)

  // 台面艺术金属台灯
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.04, 18), goldTrim)
  lampBase.position.set(1.75, 1.14, 2.45)
  group.add(lampBase)
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 10), goldTrim)
  lampStem.position.set(1.75, 1.32, 2.45)
  group.add(lampStem)
  const lampShade = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 18), coveMat)
  lampShade.position.set(1.75, 1.54, 2.45)
  group.add(lampShade)

  const deskGlow = new THREE.Mesh(new THREE.BoxGeometry(4.45, 0.04, 0.9), coveMat)
  deskGlow.position.set(0, 0.03, 2.45)
  group.add(deskGlow)

  const washL = new THREE.SpotLight('#ffefd4', 10, 13, Math.PI / 3.4, 0.75, 1.3)
  washL.position.set(-2.7, 5.5, 1.8)
  washL.target.position.set(-2.7, 3.0, 0)
  group.add(washL, washL.target)

  const washR = new THREE.SpotLight('#ffefd4', 10, 13, Math.PI / 3.4, 0.75, 1.3)
  washR.position.set(2.7, 5.5, 1.8)
  washR.target.position.set(2.7, 3.0, 0)
  group.add(washR, washR.target)
  interiorLights.push(washL, washR)

  return {
    group,
    wallAnchor: new THREE.Vector3(0, 3.45, 0.01),
    groundAnchor: new THREE.Vector3(0, 0, 1.0),
    wallMaterialTarget: wallMat,
    interiorLights,
    nightOnlyEmissives,
    rasterOnlyObjects,
    scallopMat
  }
}

function buildOutdoorPlaza(): BuiltEnvironment {
  const group = new THREE.Group()
  group.name = 'OutdoorPlazaEnvironment'
  const interiorLights: THREE.Light[] = []
  const nightOnlyEmissives: Array<{ mat: THREE.MeshStandardMaterial; base: number }> = []
  const rasterOnlyObjects: THREE.Object3D[] = []

  const pavingPbr = createPavingPbrTextures(false)
  const groundMat = new THREE.MeshStandardMaterial({
    map: pavingPbr.map,
    bumpMap: pavingPbr.bumpMap,
    bumpScale: 0.018,
    roughnessMap: pavingPbr.roughnessMap,
    roughness: 0.52,
    metalness: 0.16
  })
  const ground = new THREE.Mesh(new THREE.CircleGeometry(54, 96), groundMat)
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  group.add(ground)

  const stageMat = new THREE.MeshStandardMaterial({
    color: '#343a46',
    roughness: 0.45,
    metalness: 0.18
  })
  const step1 = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.1, 0.12, 72), stageMat)
  step1.position.y = 0.06
  step1.receiveShadow = true
  group.add(step1)

  const step2 = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.0, 0.12, 72), stageMat)
  step2.position.y = 0.18
  step2.receiveShadow = true
  group.add(step2)

  const ringGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffe5b4',
    emissive: '#ffc970',
    emissiveIntensity: 4.5
  })
  nightOnlyEmissives.push({ mat: ringGlowMat, base: 4.5 })
  const ringGlow = new THREE.Mesh(new THREE.TorusGeometry(3.82, 0.022, 10, 80), ringGlowMat)
  ringGlow.rotation.x = Math.PI / 2
  ringGlow.position.y = 0.12
  group.add(ringGlow)

  const bollardMat = new THREE.MeshStandardMaterial({ color: '#1b1f27', metalness: 0.8, roughness: 0.3 })
  for (const angle of [-2.4, -1.7, -0.9, 0.9, 1.7, 2.4]) {
    const r = 6.8
    const bx = Math.sin(angle) * r
    const bz = Math.cos(angle) * r
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.72, 14), bollardMat)
    post.position.set(bx, 0.36, bz)
    post.castShadow = true
    group.add(post)

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.14, 14), ringGlowMat)
    cap.position.set(bx, 0.68, bz)
    group.add(cap)
  }

  for (const [idx, pair] of [
    [-4.8, -2.6],
    [4.8, -2.6]
  ].entries()) {
    const p = createArchitecturalPlanter(idx + 5)
    p.position.set(pair[0], 0, pair[1])
    p.scale.setScalar(1.25)
    group.add(p)
  }

  // 远景城市摩天楼天际线
  const cityTex = createCityBuildingTexture()
  const skylineMat = new THREE.MeshStandardMaterial({
    map: cityTex,
    color: new THREE.Color('#232938'),
    emissive: new THREE.Color('#ffffff'),
    emissiveMap: cityTex,
    emissiveIntensity: 1.6,
    roughness: 0.65
  })
  nightOnlyEmissives.push({ mat: skylineMat, base: 1.6 })

  const buildings = [
    { x: -24, z: -22, w: 5.5, h: 18, d: 5 },
    { x: -16.5, z: -25, w: 5.2, h: 24, d: 5 },
    { x: -9.5, z: -27, w: 6.2, h: 30, d: 5.5 },
    { x: -1.8, z: -29, w: 5.8, h: 19, d: 5.2 },
    { x: 6.2, z: -28, w: 6.4, h: 27, d: 5.6 },
    { x: 14.5, z: -25, w: 5.6, h: 21, d: 5 },
    { x: 22.5, z: -22, w: 5.4, h: 16, d: 4.8 }
  ]
  for (const b of buildings) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), skylineMat)
    mesh.position.set(b.x, b.h / 2, b.z)
    group.add(mesh)
  }

  return {
    group,
    wallAnchor: new THREE.Vector3(0, 2.8, 0),
    groundAnchor: new THREE.Vector3(0, 0.24, 0),
    wallMaterialTarget: null,
    interiorLights,
    nightOnlyEmissives,
    rasterOnlyObjects,
    scallopMat: null
  }
}

export function getLightingPalette(timeOfDay: TimeOfDay) {
  if (timeOfDay === 'day') {
    return {
      envIntensity: 1.05,
      bgIntensity: 1.0,
      hemiIntensity: 1.25,
      hemiSky: '#eef6ff',
      hemiGround: '#877f74',
      dirIntensity: 2.1,
      dirColor: '#fff8ea',
      dirPos: new THREE.Vector3(11, 19, 14),
      bloomStrength: 0.16,
      bloomThreshold: 1.1,
      exposure: 1.0,
      interiorMult: 0.16,
      scallopOpacity: 0.04
    }
  }
  if (timeOfDay === 'dusk') {
    return {
      envIntensity: 0.85,
      bgIntensity: 0.95,
      hemiIntensity: 0.62,
      hemiSky: '#8ca6d6',
      hemiGround: '#29222c',
      dirIntensity: 0.95,
      dirColor: '#ffb87d',
      dirPos: new THREE.Vector3(-12, 9, 11),
      bloomStrength: 0.5,
      bloomThreshold: 0.84,
      exposure: 1.05,
      interiorMult: 0.78,
      scallopOpacity: 0.2
    }
  }
  return {
    envIntensity: 0.72,
    bgIntensity: 0.9,
    hemiIntensity: 0.28,
    hemiSky: '#2e416a',
    hemiGround: '#10131b',
    dirIntensity: 0.32,
    dirColor: '#a8c6ff',
    dirPos: new THREE.Vector3(6, 15, 12),
    bloomStrength: 0.65,
    bloomThreshold: 0.78,
    exposure: 1.08,
    interiorMult: 1.0,
    scallopOpacity: 0.26
  }
}
