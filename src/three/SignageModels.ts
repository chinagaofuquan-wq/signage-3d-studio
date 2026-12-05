import * as THREE from 'three'
import type { SignageConfig, SignageModelPresetId } from '../types/signage'
import { createLedMaterial, createShellMaterial } from './SignageBuilder'
import { DEFAULT_MAIN_FONT, DEFAULT_SUB_FONT, getRecommendedFontWeight } from './FontCatalog'

export interface SignageModelPreset {
  id: SignageModelPresetId
  name: string
  category: string
  tag: string
  accentHex: string
  description: string
  /** 选中该标识模型时推荐的默认实景落位（null 表示保持原位） */
  defaultPlacement: {
    boxX: number
    boxY: number
    boxWidth: number
    yawDeg: number
    pitchDeg: number
  } | null
  /** 该模型自然宽幅（米），用于实景框选自适应缩放 */
  baseSpanMeters: number
  promptEn: string
  promptZh: string
}

export const SIGNAGE_MODEL_PRESETS: SignageModelPreset[] = [
  {
    id: 'none',
    name: '纯标识上墙',
    category: '默认',
    tag: '无外框 · 立体字/SVG',
    accentHex: '#94a3b8',
    description: '不套用导视载体外框，直接将 3D 发光字、SVG 矢量或图片建模标识贴合在实景安装面上。',
    defaultPlacement: null,
    baseSpanMeters: 5.0,
    promptEn: '',
    promptZh: ''
  },
  {
    id: 'totem-wayfinding',
    name: '户外落地导视立牌',
    category: '落地立牌',
    tag: '精神堡垒 · 双面发光',
    accentHex: '#f0b95b',
    description: '现代商业广场/科创园区双面落地式金属框架导视立牌，配石材基座、侧边贯穿灯槽与多栏楼层指引。',
    defaultPlacement: { boxX: 0.72, boxY: 0.56, boxWidth: 0.16, yawDeg: -16, pitchDeg: 0 },
    baseSpanMeters: 1.9,
    promptEn:
      'a sleek freestanding architectural outdoor wayfinding monument totem sign with a brushed metallic housing, vertical recessed LED light channel, dark stone plinth base, and illuminated directory lettering',
    promptZh:
      '现代建筑感户外落地式导视立牌/精神堡垒，拉丝金属主壳体配贯穿式竖向发光灯槽、深色石材基座与高清发光品牌导视栏'
  },
  {
    id: 'blade-round',
    name: '圆形悬挑侧招灯箱',
    category: '侧招灯箱',
    tag: '双面发光 · 铁艺双臂',
    accentHex: '#fb923c',
    description: '商业街、咖啡馆、酒店及商场走廊经典圆形双面发光侧招灯箱，带墙面金属法兰底座与双支臂。',
    defaultPlacement: { boxX: 0.28, boxY: 0.42, boxWidth: 0.18, yawDeg: 18, pitchDeg: 0 },
    baseSpanMeters: 1.8,
    promptEn:
      'a stylish double-sided circular projecting wall-mounted illuminated blade lightbox sign with brushed metal cylindrical rim, matte steel mounting flange and twin horizontal brackets, glowing diffuser face',
    promptZh:
      '精致商业街圆形双面发光悬挑侧招灯箱，拉丝金属圆筒边框配墙体法兰底座与双支臂支架，高透柔光导光板发光面'
  },
  {
    id: 'blade-rect',
    name: '方形悬挑门牌侧招',
    category: '侧招灯箱',
    tag: '90° 侧装 · 刀牌导视',
    accentHex: '#f472b6',
    description: '商场、写字楼、医院与商业街区常用 90° 侧装圆角方形双面刀牌灯箱，配重型法兰支架与方向导视。',
    defaultPlacement: { boxX: 0.28, boxY: 0.42, boxWidth: 0.22, yawDeg: 18, pitchDeg: 0 },
    baseSpanMeters: 2.3,
    promptEn:
      'a modern rectangular cantilevered 90-degree projecting blade wayfinding lightbox sign with slim brushed metal housing, twin wall-mounting arms, glowing edge light strip, and crisp directional signage',
    promptZh:
      '现代 90° 墙面侧装方形悬挑双面刀牌灯箱，超薄金属边框配双支臂安装底座、上下氛围光边与清晰导视文字'
  },
  {
    id: 'hanging-sign',
    name: '双杆悬吊导视吊牌',
    category: '悬吊吊牌',
    tag: '商场/机场/地库 · 吊装',
    accentHex: '#60a5fa',
    description: '购物中心、交通枢纽与地下车库通道顶部双不锈钢吊杆悬吊式发光导视吊牌，含方向箭头与功能区图标。',
    defaultPlacement: { boxX: 0.5, boxY: 0.24, boxWidth: 0.42, yawDeg: 0, pitchDeg: 4 },
    baseSpanMeters: 4.2,
    promptEn:
      'an overhead suspended ceiling wayfinding lightbox sign hung by twin brushed stainless steel rods and ceiling flanges, ultra-slim metallic frame with crisp backlit directional arrows and lettering',
    promptZh:
      '顶部双拉丝不锈钢吊杆悬吊式超薄发光导视吊牌，极窄金属包边配清晰背光方向箭头、图标与中英双语导视内容'
  },
  {
    id: 'directory-wall',
    name: '楼层索引导视看板',
    category: '楼层索引',
    tag: '电梯厅/大堂 · 总索引',
    accentHex: '#e0bc73',
    description: '写字楼电梯厅、企业大堂与商场公共区壁挂式大型楼层总索引牌，含顶部主标眉板与 5 层金属分割索引条。',
    defaultPlacement: { boxX: 0.5, boxY: 0.48, boxWidth: 0.26, yawDeg: 0, pitchDeg: 0 },
    baseSpanMeters: 2.6,
    promptEn:
      'a prestigious wall-mounted architectural floor directory index board with brushed metal bevel framing, illuminated top brand header, and neatly aligned multi-floor directory strips with recessed perimeter glow',
    promptZh:
      '甲级写字楼及高端商场壁挂式楼层总索引导视牌，金属精工边框、顶部发光品牌眉板、分层楼层索引条与周边隐蔽背光'
  },
  {
    id: 'plaque-door',
    name: '四角螺钉高级门牌',
    category: '科室铭牌',
    tag: '广告钉 · 双层亚克力',
    accentHex: '#a78bfa',
    description: '高端办公室科室门牌、VIP 包厢牌、企业授权牌与形象墙铭牌，带 4 颗精工不锈钢离墙广告钉与双层复底面板。',
    defaultPlacement: { boxX: 0.5, boxY: 0.36, boxWidth: 0.32, yawDeg: 0, pitchDeg: 0 },
    baseSpanMeters: 3.0,
    promptEn:
      'an upscale architectural door plaque and brand nameplate mounted with four brushed stainless-steel standoff barrel bolts, layered frosted crystal acrylic and metallic backing panel with crisp engraved lettering',
    promptZh:
      '高端建筑科室门牌与品牌铭牌，四角精工不锈钢离墙广告钉固定、双层水晶亚克力与拉丝金属复底面板及精致铭文'
  },
  {
    id: 'a-frame-stand',
    name: '外摆 A 字迎宾水牌',
    category: '落地水牌',
    tag: '门口外摆 · 折叠立牌',
    accentHex: '#34d399',
    description: '精品咖啡、展厅、酒店大堂与买手店门口高频使用的双脚金属折叠 A 字迎宾立牌/广告水牌。',
    defaultPlacement: { boxX: 0.74, boxY: 0.72, boxWidth: 0.16, yawDeg: -22, pitchDeg: 0 },
    baseSpanMeters: 1.5,
    promptEn:
      'a stylish modern freestanding metallic A-frame sidewalk sandwich board welcome stand sign placed naturally on the pavement, slim powder-coated metal frame with clean crisp brand display panel',
    promptZh:
      '现代精品商业外摆金属折叠 A 字迎宾立牌/水牌，纤细烤漆金属人字支架与高清品牌展示面板，自然摆放在门口地面'
  },
  {
    id: 'lawn-sign',
    name: '园区多向指路指示牌',
    category: '户外指路',
    tag: '景区/社区 · 多向箭头',
    accentHex: '#4ade80',
    description: '公园、景区、科创园与品质社区步道旁的双柱落地多向指示牌，配备 3 层错落尖头方向路牌与顶部标识冠。',
    defaultPlacement: { boxX: 0.72, boxY: 0.62, boxWidth: 0.22, yawDeg: -14, pitchDeg: 0 },
    baseSpanMeters: 2.2,
    promptEn:
      'a refined architectural outdoor directional fingerpost wayfinding sign mounted on sleek twin dark metal posts with tiered arrow-shaped directional blades and an illuminated brand header plate',
    promptZh:
      '精致现代园区及景区双柱落地多向指路指示牌，深色金属双立柱配顶部品牌冠板与三层错落方向箭头路牌'
  }
]

export function getSignageModelPresetById(id?: string): SignageModelPreset {
  return SIGNAGE_MODEL_PRESETS.find((item) => item.id === id) ?? SIGNAGE_MODEL_PRESETS[0]
}

/**
 * 构建选中的常用 3D 标识标牌成品模型（局部坐标居中于 (0, 0, 0)，可直接贴合任意实景照片或 3D 墙面）
 */
export function buildSignageCarrierModel(config: SignageConfig): THREE.Group {
  switch (config.signageModel) {
    case 'totem-wayfinding':
      return buildWayfindingTotemModel(config)
    case 'blade-round':
      return buildRoundBladeModel(config)
    case 'blade-rect':
      return buildRectBladeModel(config)
    case 'hanging-sign':
      return buildHangingSignModel(config)
    case 'directory-wall':
      return buildDirectoryWallModel(config)
    case 'plaque-door':
      return buildDoorPlaqueModel(config)
    case 'a-frame-stand':
      return buildAFrameStandModel(config)
    case 'lawn-sign':
      return buildLawnDirectionalModel(config)
    default:
      return new THREE.Group()
  }
}

function getMainAndSub(config: SignageConfig): { main: string; sub: string } {
  const main =
    config.sourceMode === 'svg' && config.svgFileName
      ? config.svgFileName.replace(/\.svg$/i, '').slice(0, 12)
      : config.mainText.trim() || '星辰标识'
  const sub = config.subText.trim() || 'WAYFINDING SYSTEM'
  return { main, sub }
}

function makeCanvasFaceMaterial(
  canvas: HTMLCanvasElement,
  powerOn: boolean,
  ledIntensity: number,
  emissiveMult = 0.95
): THREE.MeshStandardMaterial {
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return new THREE.MeshStandardMaterial({
    map: tex,
    emissive: powerOn ? new THREE.Color('#ffffff') : new THREE.Color('#000000'),
    emissiveMap: powerOn ? tex : null,
    emissiveIntensity: powerOn ? Math.min(1.6, ledIntensity * emissiveMult) : 0,
    roughness: 0.24,
    metalness: 0.14,
    toneMapped: false
  })
}

function createSecondaryMetal(config: SignageConfig): THREE.MeshStandardMaterial {
  return createShellMaterial(
    config.shellFinish === 'brushed-gold' ? 'black-titanium' : 'brushed-gold'
  )
}

/**
 * 1. 户外落地导视立牌 / 精神堡垒（中心位于 (0,0,0)）
 */
function buildWayfindingTotemModel(config: SignageConfig): THREE.Group {
  const g = new THREE.Group()
  g.name = 'CarrierTotemWayfinding'

  const mainMat = createShellMaterial(config.shellFinish)
  const accentMat = createSecondaryMetal(config)
  const ledMat = createLedMaterial(config.ledColor, config.ledIntensity, config.powerOn, false)
  const plinthMat = new THREE.MeshStandardMaterial({ color: '#262b34', roughness: 0.7, metalness: 0.12 })

  // 基座（底部 y = -2.25）
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.26, 0.72), plinthMat)
  plinth.position.set(0, -2.12, 0)
  plinth.castShadow = true
  plinth.receiveShadow = true
  g.add(plinth)

  const baseLed = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.035, 0.74), ledMat)
  baseLed.position.set(0, -1.98, 0)
  g.add(baseLed)

  // 主牌体 + 错落金属翼板 + 贯穿式竖向灯槽
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.26, 4.05, 0.34), mainMat)
  body.position.set(-0.14, 0.04, 0)
  body.castShadow = true
  body.receiveShadow = true
  g.add(body)

  const wing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.38, 0.42), accentMat)
  wing.position.set(0.56, 0.2, 0.02)
  wing.castShadow = true
  g.add(wing)

  const ledSlot = new THREE.Mesh(new THREE.BoxGeometry(0.055, 4.08, 0.44), ledMat)
  ledSlot.position.set(0.39, 0.06, 0.02)
  g.add(ledSlot)

  // 正反高清版面
  const { main, sub } = getMainAndSub(config)
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 1536
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#151922'
  ctx.fillRect(0, 0, c.width, c.height)

  const fg = config.powerOn ? config.ledColor : '#9aa3b2'
  const bright = config.powerOn ? '#fffdf8' : '#c6ccd6'
  const mainFont = config.fontFamily || DEFAULT_MAIN_FONT
  const subFont = config.subFontFamily || DEFAULT_SUB_FONT

  // 顶部菱形标志
  ctx.strokeStyle = fg
  ctx.lineWidth = 10
  ctx.beginPath()
  ctx.moveTo(256, 92)
  ctx.lineTo(324, 160)
  ctx.lineTo(256, 228)
  ctx.lineTo(188, 160)
  ctx.closePath()
  ctx.stroke()

  // 竖排/横排自适应主标
  const chars = Array.from(main).slice(0, 6)
  ctx.fillStyle = bright
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (chars.length <= 4 && !/^[A-Za-z0-9\s]+$/.test(main)) {
    ctx.font = `${getRecommendedFontWeight(mainFont, 700)} 88px ${mainFont}`
    chars.forEach((ch, idx) => {
      ctx.fillText(ch, 256, 355 + idx * 116)
    })
  } else {
    ctx.font = `${getRecommendedFontWeight(mainFont, 700)} 62px ${mainFont}`
    ctx.fillText(main, 256, 470, 420)
  }

  ctx.fillStyle = fg
  ctx.font = `${getRecommendedFontWeight(subFont, 600)} 28px ${subFont}`
  ctx.fillText(sub.slice(0, 20), 256, 865, 420)

  ctx.fillStyle = fg
  ctx.fillRect(80, 930, 352, 5)

  const rows = [
    ['↑', '综合服务中心', 'SERVICE CENTER'],
    ['→', 'A 座科创总部', 'TOWER A · OFFICE'],
    ['←', '地下停车场 P', 'PARKING GARAGE']
  ]
  rows.forEach(([arrow, zh, en], i) => {
    const y = 1040 + i * 145
    ctx.fillStyle = fg
    ctx.font = '800 44px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(arrow, 95, y)
    ctx.textAlign = 'left'
    ctx.fillStyle = bright
    ctx.font = '600 32px "Microsoft YaHei", sans-serif'
    ctx.fillText(zh, 148, y - 14, 300)
    ctx.fillStyle = 'rgba(215, 224, 240, 0.7)'
    ctx.font = '500 20px sans-serif'
    ctx.fillText(en, 148, y + 24, 300)
  })

  const faceMat = makeCanvasFaceMaterial(c, config.powerOn, config.ledIntensity, 0.85)
  const front = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 3.74), faceMat)
  front.position.set(-0.14, 0.04, 0.176)
  g.add(front)

  const back = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 3.74), faceMat)
  back.rotation.y = Math.PI
  back.position.set(-0.14, 0.04, -0.176)
  g.add(back)

  return g
}

/**
 * 2. 圆形双面发光悬挑侧招灯箱
 */
function buildRoundBladeModel(config: SignageConfig): THREE.Group {
  const g = new THREE.Group()
  g.name = 'CarrierRoundBlade'

  const rimMat = createShellMaterial(config.shellFinish)
  const bracketMat = new THREE.MeshStandardMaterial({ color: '#1b1f28', metalness: 0.85, roughness: 0.28 })
  const ledMat = createLedMaterial(config.ledColor, config.ledIntensity, config.powerOn, false)

  // 左侧墙体法兰安装座 + 双水平圆管支臂
  const flange = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.28), bracketMat)
  flange.position.set(-0.92, 0, 0)
  flange.castShadow = true
  g.add(flange)

  for (const ay of [-0.28, 0.28]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.34, 14), bracketMat)
    arm.rotation.z = Math.PI / 2
    arm.position.set(-0.74, ay, 0)
    arm.castShadow = true
    g.add(arm)
  }

  // 圆筒金属外框
  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 0.2, 48), rimMat)
  cylinder.rotation.x = Math.PI / 2
  cylinder.position.set(0.08, 0, 0)
  cylinder.castShadow = true
  cylinder.receiveShadow = true
  g.add(cylinder)

  // 外圈发光光环
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.018, 12, 56), ledMat)
  haloRing.position.set(0.08, 0, 0.1)
  g.add(haloRing)

  const { main, sub } = getMainAndSub(config)
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const ctx = c.getContext('2d')!
  ctx.fillStyle = config.powerOn ? '#fffcf4' : '#e5e7eb'
  ctx.fillRect(0, 0, 512, 512)

  ctx.strokeStyle = '#1b1f29'
  ctx.lineWidth = 14
  ctx.beginPath()
  ctx.arc(256, 256, 224, 0, Math.PI * 2)
  ctx.stroke()

  ctx.strokeStyle = config.ledColor
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.arc(256, 256, 200, 0, Math.PI * 2)
  ctx.stroke()

  const mainFont = config.fontFamily || DEFAULT_MAIN_FONT
  const subFont = config.subFontFamily || DEFAULT_SUB_FONT
  ctx.fillStyle = '#14171f'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `${getRecommendedFontWeight(mainFont, 700)} 86px ${mainFont}`
  ctx.fillText(main, 256, 236, 350)

  ctx.fillStyle = '#4b5563'
  ctx.font = `${getRecommendedFontWeight(subFont, 600)} 28px ${subFont}`
  ctx.fillText(sub.slice(0, 18), 256, 320, 320)

  const faceMat = makeCanvasFaceMaterial(c, config.powerOn, config.ledIntensity, 0.92)
  const frontFace = new THREE.Mesh(new THREE.CircleGeometry(0.71, 48), faceMat)
  frontFace.position.set(0.08, 0, 0.105)
  g.add(frontFace)

  const backFace = new THREE.Mesh(new THREE.CircleGeometry(0.71, 48), faceMat)
  backFace.rotation.y = Math.PI
  backFace.position.set(0.08, 0, -0.105)
  g.add(backFace)

  return g
}

/**
 * 3. 方形 90° 悬挑双面门牌/侧招灯箱
 */
function buildRectBladeModel(config: SignageConfig): THREE.Group {
  const g = new THREE.Group()
  g.name = 'CarrierRectBlade'

  const rimMat = createShellMaterial(config.shellFinish)
  const bracketMat = new THREE.MeshStandardMaterial({ color: '#1b1f28', metalness: 0.85, roughness: 0.28 })
  const ledMat = createLedMaterial(config.ledColor, config.ledIntensity, config.powerOn, false)

  // 左侧墙体法兰座 + 双水平方管支臂
  const flange = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.24, 0.3), bracketMat)
  flange.position.set(-1.14, 0, 0)
  flange.castShadow = true
  g.add(flange)

  for (const ay of [-0.4, 0.4]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.065, 0.065), bracketMat)
    arm.position.set(-0.95, ay, 0)
    arm.castShadow = true
    g.add(arm)
  }

  // 方形超薄金属箱体
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.92, 1.18, 0.18), rimMat)
  box.position.set(0.14, 0, 0)
  box.castShadow = true
  box.receiveShadow = true
  g.add(box)

  // 上下边缘氛围发光条
  for (const ey of [-0.6, 0.6]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.025, 0.19), ledMat)
    strip.position.set(0.14, ey, 0)
    g.add(strip)
  }

  const { main, sub } = getMainAndSub(config)
  const c = document.createElement('canvas')
  c.width = 768
  c.height = 460
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#141821'
  ctx.fillRect(0, 0, c.width, c.height)

  const fg = config.powerOn ? config.ledColor : '#9aa3b2'
  const bright = config.powerOn ? '#ffffff' : '#c6ccd6'
  const mainFont = config.fontFamily || DEFAULT_MAIN_FONT
  const subFont = config.subFontFamily || DEFAULT_SUB_FONT

  ctx.strokeStyle = fg
  ctx.lineWidth = 6
  ctx.strokeRect(24, 24, c.width - 48, c.height - 48)

  ctx.fillStyle = bright
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `${getRecommendedFontWeight(mainFont, 700)} 96px ${mainFont}`
  ctx.fillText(main, c.width / 2, 188, 660)

  ctx.fillStyle = fg
  ctx.font = `${getRecommendedFontWeight(subFont, 600)} 34px ${subFont}`
  ctx.fillText(sub.slice(0, 24), c.width / 2, 294, 640)

  ctx.fillStyle = 'rgba(255,255,255,0.72)'
  ctx.font = '600 24px "Microsoft YaHei", sans-serif'
  ctx.fillText('←  入口指引 · ENTRANCE  →', c.width / 2, 376)

  const faceMat = makeCanvasFaceMaterial(c, config.powerOn, config.ledIntensity, 0.88)
  const front = new THREE.Mesh(new THREE.PlaneGeometry(1.82, 1.08), faceMat)
  front.position.set(0.14, 0, 0.095)
  g.add(front)

  const back = new THREE.Mesh(new THREE.PlaneGeometry(1.82, 1.08), faceMat)
  back.rotation.y = Math.PI
  back.position.set(0.14, 0, -0.095)
  g.add(back)

  return g
}

/**
 * 4. 双杆悬吊导视吊牌（商场/机场/地库）
 */
function buildHangingSignModel(config: SignageConfig): THREE.Group {
  const g = new THREE.Group()
  g.name = 'CarrierHangingSign'

  const rimMat = createShellMaterial(config.shellFinish)
  const accentMat = createSecondaryMetal(config)
  const rodMat = new THREE.MeshStandardMaterial({ color: '#cfd6e0', metalness: 0.94, roughness: 0.16 })
  const ledMat = createLedMaterial(config.ledColor, config.ledIntensity, config.powerOn, false)

  // 双悬吊不锈钢圆杆 + 天花法兰座
  for (const rx of [-1.52, 1.52]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.95, 16), rodMat)
    rod.position.set(rx, 0.95, 0)
    g.add(rod)

    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 18), accentMat)
    flange.position.set(rx, 1.42, 0)
    g.add(flange)
  }

  // 超薄金属吊牌箱体 + 上下装饰线条
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.1, 1.04, 0.18), rimMat)
  body.castShadow = true
  body.receiveShadow = true
  g.add(body)

  for (const ey of [-0.53, 0.53]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(4.14, 0.036, 0.2), accentMat)
    trim.position.y = ey
    g.add(trim)
  }

  const bottomLed = new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.025, 0.06), ledMat)
  bottomLed.position.set(0, -0.55, 0.04)
  g.add(bottomLed)

  const { main, sub } = getMainAndSub(config)
  const c = document.createElement('canvas')
  c.width = 1280
  c.height = 320
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#12161f'
  ctx.fillRect(0, 0, c.width, c.height)

  const fg = config.powerOn ? config.ledColor : '#9ca3af'
  const bright = config.powerOn ? '#ffffff' : '#c6ccd6'
  const mainFont = config.fontFamily || DEFAULT_MAIN_FONT
  const subFont = config.subFontFamily || DEFAULT_SUB_FONT

  // 左侧大箭头色块
  ctx.fillStyle = fg
  ctx.fillRect(28, 28, 172, 264)
  ctx.fillStyle = '#12161f'
  ctx.font = '900 120px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('↗', 114, 164)

  // 中间主标与副标
  ctx.textAlign = 'left'
  ctx.fillStyle = bright
  ctx.font = `${getRecommendedFontWeight(mainFont, 700)} 96px ${mainFont}`
  ctx.fillText(main, 246, 128, 720)

  ctx.fillStyle = fg
  ctx.font = `${getRecommendedFontWeight(subFont, 600)} 36px ${subFont}`
  ctx.fillText(sub.slice(0, 32), 248, 224, 720)

  // 右侧电梯/车库快捷徽标
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(1010, 48)
  ctx.lineTo(1010, 272)
  ctx.stroke()

  ctx.textAlign = 'center'
  ctx.fillStyle = fg
  ctx.font = '800 72px sans-serif'
  ctx.fillText('P', 1142, 134)
  ctx.fillStyle = bright
  ctx.font = '600 26px "Microsoft YaHei", sans-serif'
  ctx.fillText('电梯 / 车库', 1142, 220)

  const faceMat = makeCanvasFaceMaterial(c, config.powerOn, config.ledIntensity, 0.9)
  const front = new THREE.Mesh(new THREE.PlaneGeometry(3.96, 0.92), faceMat)
  front.position.set(0, 0, 0.095)
  g.add(front)

  const back = new THREE.Mesh(new THREE.PlaneGeometry(3.96, 0.92), faceMat)
  back.rotation.y = Math.PI
  back.position.set(0, 0, -0.095)
  g.add(back)

  return g
}

/**
 * 5. 写字楼/商场壁挂楼层索引看板
 */
function buildDirectoryWallModel(config: SignageConfig): THREE.Group {
  const g = new THREE.Group()
  g.name = 'CarrierDirectoryWall'

  const frameMat = createShellMaterial(config.shellFinish)
  const ledMat = createLedMaterial(config.ledColor, config.ledIntensity, config.powerOn, false)

  // 金属斜边外框 + 背光灯槽
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.56, 3.16, 0.12), frameMat)
  frame.castShadow = true
  frame.receiveShadow = true
  g.add(frame)

  const glowBack = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.2, 0.04), ledMat)
  glowBack.position.set(0, 0, -0.055)
  g.add(glowBack)

  const { main, sub } = getMainAndSub(config)
  const c = document.createElement('canvas')
  c.width = 768
  c.height = 960
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#151821'
  ctx.fillRect(0, 0, c.width, c.height)

  const fg = config.powerOn ? config.ledColor : '#9ca3af'
  const bright = config.powerOn ? '#ffffff' : '#c7cdd6'
  const mainFont = config.fontFamily || DEFAULT_MAIN_FONT
  const subFont = config.subFontFamily || DEFAULT_SUB_FONT

  // 顶部品牌头板
  ctx.fillStyle = '#1e2330'
  ctx.fillRect(0, 0, c.width, 236)
  ctx.fillStyle = fg
  ctx.fillRect(0, 232, c.width, 6)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = bright
  ctx.font = `${getRecommendedFontWeight(mainFont, 700)} 74px ${mainFont}`
  ctx.fillText(main, c.width / 2, 98, 680)

  ctx.fillStyle = fg
  ctx.font = `${getRecommendedFontWeight(subFont, 600)} 28px ${subFont}`
  ctx.fillText(sub.slice(0, 26), c.width / 2, 176, 660)

  // 5 行楼层索引条
  const floors = [
    ['5F', '行政总裁会所 · EXECUTIVE LOUNGE'],
    ['4F', '国际会议中心 · CONFERENCE HALL'],
    ['3F', '品牌研发总部 · INNOVATION LAB'],
    ['2F', '商务接待展厅 · SHOWROOM'],
    ['1F', '大堂礼宾服务 · MAIN LOBBY']
  ]
  floors.forEach(([fl, desc], i) => {
    const y = 316 + i * 126
    ctx.fillStyle = 'rgba(255,255,255,0.04)'
    ctx.fillRect(44, y - 42, c.width - 88, 94)

    ctx.fillStyle = fg
    ctx.font = '800 42px sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText(fl, 72, y + 6)

    ctx.fillStyle = bright
    ctx.font = '500 28px "Microsoft YaHei", sans-serif'
    ctx.fillText(desc, 168, y + 6, 520)
  })

  const faceMat = makeCanvasFaceMaterial(c, config.powerOn, config.ledIntensity, 0.82)
  const front = new THREE.Mesh(new THREE.PlaneGeometry(2.42, 3.02), faceMat)
  front.position.set(0, 0, 0.065)
  g.add(front)

  return g
}

/**
 * 6. 四角精工广告钉高级门牌/铭牌
 */
function buildDoorPlaqueModel(config: SignageConfig): THREE.Group {
  const g = new THREE.Group()
  g.name = 'CarrierDoorPlaque'

  const metalMat = createShellMaterial(config.shellFinish)
  const ledMat = createLedMaterial(config.ledColor, config.ledIntensity, config.powerOn, false)

  // 底层金属背板
  const backPlate = new THREE.Mesh(new THREE.BoxGeometry(2.96, 1.38, 0.03), metalMat)
  backPlate.position.set(0, 0, -0.02)
  backPlate.castShadow = true
  g.add(backPlate)

  // 隐蔽背光光条
  const backGlow = new THREE.Mesh(new THREE.BoxGeometry(2.86, 1.28, 0.02), ledMat)
  backGlow.position.set(0, 0, -0.042)
  g.add(backGlow)

  // 前层水晶亚克力透光面板（微微离墙浮空）
  const acrylicFrame = new THREE.Mesh(
    new THREE.BoxGeometry(2.92, 1.34, 0.04),
    new THREE.MeshPhysicalMaterial({
      color: '#f4f7fb',
      roughness: 0.08,
      metalness: 0.05,
      transmission: 0.55,
      thickness: 0.05,
      transparent: true,
      opacity: 0.92
    })
  )
  acrylicFrame.position.set(0, 0, 0.04)
  g.add(acrylicFrame)

  // 4 颗高亮不锈钢广告钉（支脚螺柱 + 前帽盖）
  const boltMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.95, roughness: 0.14 })
  for (const bx of [-1.28, 1.28]) {
    for (const by of [-0.5, 0.5]) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.14, 18), boltMat)
      barrel.rotation.x = Math.PI / 2
      barrel.position.set(bx, by, 0.01)
      g.add(barrel)

      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.025, 20), boltMat)
      cap.rotation.x = Math.PI / 2
      cap.position.set(bx, by, 0.075)
      g.add(cap)
    }
  }

  const { main, sub } = getMainAndSub(config)
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 460
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#181c24'
  ctx.fillRect(0, 0, c.width, c.height)

  const fg = config.powerOn ? config.ledColor : '#b4bcc8'
  const bright = config.powerOn ? '#ffffff' : '#d1d5db'
  const mainFont = config.fontFamily || DEFAULT_MAIN_FONT
  const subFont = config.subFontFamily || DEFAULT_SUB_FONT

  ctx.strokeStyle = fg
  ctx.lineWidth = 4
  ctx.strokeRect(40, 36, c.width - 80, c.height - 72)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = bright
  ctx.font = `${getRecommendedFontWeight(mainFont, 700)} 112px ${mainFont}`
  ctx.fillText(main, c.width / 2, 188, 840)

  ctx.fillStyle = fg
  ctx.font = `${getRecommendedFontWeight(subFont, 600)} 38px ${subFont}`
  ctx.fillText(sub.slice(0, 30), c.width / 2, 316, 820)

  const faceMat = makeCanvasFaceMaterial(c, config.powerOn, config.ledIntensity, 0.8)
  const front = new THREE.Mesh(new THREE.PlaneGeometry(2.86, 1.28), faceMat)
  front.position.set(0, 0, 0.064)
  g.add(front)

  return g
}

/**
 * 7. 商业外摆 A 字折叠迎宾水牌
 */
function buildAFrameStandModel(config: SignageConfig): THREE.Group {
  const g = new THREE.Group()
  g.name = 'CarrierAFrameStand'

  const frameMat = createShellMaterial(config.shellFinish)
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1b1f27', metalness: 0.72, roughness: 0.36 })

  const tilt = 0.18
  // 前后两片斜倾人字金属框板
  for (const side of [-1, 1]) {
    const legGroup = new THREE.Group()
    legGroup.rotation.x = side * tilt
    legGroup.position.set(0, 0, -side * 0.24)

    const outer = new THREE.Mesh(new THREE.BoxGeometry(1.36, 1.98, 0.055), frameMat)
    outer.castShadow = true
    outer.receiveShadow = true
    legGroup.add(outer)

    // 底部防滑脚柱
    for (const lx of [-0.62, 0.62]) {
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.07), darkMat)
      foot.position.set(lx, -1.06, 0)
      legGroup.add(foot)
    }

    g.add(legGroup)
  }

  // 顶部铰链横轴
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.38, 16), darkMat)
  hinge.rotation.z = Math.PI / 2
  hinge.position.set(0, 0.99, 0)
  g.add(hinge)

  // 正面高清品牌水牌画面（贴合前板倾角）
  const { main, sub } = getMainAndSub(config)
  const c = document.createElement('canvas')
  c.width = 640
  c.height = 920
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#191d26'
  ctx.fillRect(0, 0, c.width, c.height)

  const fg = config.powerOn ? config.ledColor : '#c4a66a'
  const bright = '#fffdf8'
  const mainFont = config.fontFamily || DEFAULT_MAIN_FONT
  const subFont = config.subFontFamily || DEFAULT_SUB_FONT

  ctx.strokeStyle = fg
  ctx.lineWidth = 6
  ctx.strokeRect(32, 32, c.width - 64, c.height - 64)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = fg
  ctx.font = '600 28px sans-serif'
  ctx.fillText('—  WELCOME  —', c.width / 2, 130)

  ctx.fillStyle = bright
  ctx.font = `${getRecommendedFontWeight(mainFont, 700)} 92px ${mainFont}`
  ctx.fillText(main, c.width / 2, 360, 520)

  ctx.fillStyle = fg
  ctx.font = `${getRecommendedFontWeight(subFont, 600)} 34px ${subFont}`
  ctx.fillText(sub.slice(0, 22), c.width / 2, 475, 520)

  ctx.fillStyle = 'rgba(255,255,255,0.22)'
  ctx.fillRect(160, 560, 320, 3)

  ctx.fillStyle = 'rgba(240,244,252,0.82)'
  ctx.font = '500 30px "Microsoft YaHei", sans-serif'
  ctx.fillText('品质体验 · 欢迎光临', c.width / 2, 650)
  ctx.fillStyle = fg
  ctx.font = '600 24px sans-serif'
  ctx.fillText('OPEN DAILY  09:00 - 22:00', c.width / 2, 742)

  const faceMat = makeCanvasFaceMaterial(c, config.powerOn, config.ledIntensity, 0.55)
  const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 1.82), faceMat)
  frontFace.rotation.x = -tilt
  frontFace.position.set(0, 0.01, 0.275)
  g.add(frontFace)

  return g
}

/**
 * 8. 园区/景区双柱多向指路指示牌
 */
function buildLawnDirectionalModel(config: SignageConfig): THREE.Group {
  const g = new THREE.Group()
  g.name = 'CarrierLawnDirectional'

  const postMat = createShellMaterial(config.shellFinish)
  const accentMat = createSecondaryMetal(config)
  const ledMat = createLedMaterial(config.ledColor, config.ledIntensity, config.powerOn, false)

  // 双金属方管立柱 + 底座法兰
  for (const px of [-0.52, 0.52]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.1, 0.1), postMat)
    post.position.set(px, 0, 0)
    post.castShadow = true
    g.add(post)

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.24), accentMat)
    base.position.set(px, -1.52, 0)
    g.add(base)
  }

  // 顶部横冠主品牌牌
  const topBoard = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.58, 0.12), postMat)
  topBoard.position.set(0, 1.15, 0.02)
  topBoard.castShadow = true
  g.add(topBoard)

  const topLed = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.03, 0.14), ledMat)
  topLed.position.set(0, 1.46, 0.02)
  g.add(topLed)

  const { main, sub } = getMainAndSub(config)
  const mainFont = config.fontFamily || DEFAULT_MAIN_FONT
  const subFont = config.subFontFamily || DEFAULT_SUB_FONT
  const fg = config.powerOn ? config.ledColor : '#a5b0c0'
  const bright = config.powerOn ? '#ffffff' : '#d1d5db'

  // 顶部主牌文字贴图
  const cTop = document.createElement('canvas')
  cTop.width = 768
  cTop.height = 200
  const ctxTop = cTop.getContext('2d')!
  ctxTop.fillStyle = '#151923'
  ctxTop.fillRect(0, 0, 768, 200)
  ctxTop.textAlign = 'center'
  ctxTop.textBaseline = 'middle'
  ctxTop.fillStyle = bright
  ctxTop.font = `${getRecommendedFontWeight(mainFont, 700)} 74px ${mainFont}`
  ctxTop.fillText(main, 384, 78, 700)
  ctxTop.fillStyle = fg
  ctxTop.font = `${getRecommendedFontWeight(subFont, 600)} 28px ${subFont}`
  ctxTop.fillText(sub.slice(0, 26), 384, 150, 680)

  const topFace = new THREE.Mesh(
    new THREE.PlaneGeometry(2.04, 0.5),
    makeCanvasFaceMaterial(cTop, config.powerOn, config.ledIntensity, 0.85)
  )
  topFace.position.set(0, 1.15, 0.085)
  g.add(topFace)

  // 下方 3 块错落多向指路牌板
  const blades: Array<{ y: number; offsetX: number; text: string; arrow: string }> = [
    { y: 0.42, offsetX: 0.18, text: '游客服务中心  80m', arrow: '→' },
    { y: -0.14, offsetX: -0.18, text: '景观休闲广场  120m', arrow: '←' },
    { y: -0.7, offsetX: 0.14, text: '生态停车场 P  200m', arrow: '↗' }
  ]
  for (const b of blades) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.36, 0.08), postMat)
    plate.position.set(b.offsetX, b.y, 0.02)
    plate.castShadow = true
    g.add(plate)

    const cb = document.createElement('canvas')
    cb.width = 720
    cb.height = 140
    const ctxb = cb.getContext('2d')!
    ctxb.fillStyle = '#1b202b'
    ctxb.fillRect(0, 0, 720, 140)
    ctxb.fillStyle = fg
    ctxb.fillRect(0, 0, 14, 140)
    ctxb.textBaseline = 'middle'
    ctxb.fillStyle = fg
    ctxb.font = '800 54px sans-serif'
    ctxb.textAlign = 'center'
    ctxb.fillText(b.arrow, 68, 72)
    ctxb.fillStyle = bright
    ctxb.font = '600 40px "Microsoft YaHei", sans-serif'
    ctxb.textAlign = 'left'
    ctxb.fillText(b.text, 126, 72, 560)

    const bFace = new THREE.Mesh(
      new THREE.PlaneGeometry(1.84, 0.3),
      makeCanvasFaceMaterial(cb, config.powerOn, config.ledIntensity, 0.8)
    )
    bFace.position.set(b.offsetX, b.y, 0.064)
    g.add(bFace)
  }

  return g
}
