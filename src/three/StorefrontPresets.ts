import * as THREE from 'three'
import type { StorefrontStyleType } from '../types/signage'

export interface StorefrontStyleMeta {
  id: StorefrontStyleType
  label: string
  tag: string
  desc: string
  accentHex: string
}

export const STOREFRONT_STYLES: StorefrontStyleMeta[] = [
  {
    id: 'cafe',
    label: '精品咖啡烘焙',
    tag: '餐饮轻食',
    desc: '木格栅暖光吧台、意式咖啡机与橄榄树盆栽',
    accentHex: '#e2b86b'
  },
  {
    id: 'chinese-dining',
    label: '新中式餐饮茶楼',
    tag: '中餐火锅',
    desc: '黛瓦飞檐挑檐、花格木窗、发光宫灯与竹景',
    accentHex: '#d9483b'
  },
  {
    id: 'tea-beverage',
    label: '网红奶茶甜品',
    tag: '新茶饮',
    desc: '圆弧遮阳雨棚、外带取餐窗口与明亮奶油吧台',
    accentHex: '#f59e6c'
  },
  {
    id: 'fashion-boutique',
    label: '高端服装买手店',
    tag: '轻奢零售',
    desc: '香槟金通顶橱窗、雕塑模特展台与轨道射灯',
    accentHex: '#d4b483'
  },
  {
    id: 'bar-nightlife',
    label: '潮流酒吧夜店',
    tag: '夜经济',
    desc: '暗黑工业风立面、霓虹灯条与炫彩发光酒墙',
    accentHex: '#ec4899'
  },
  {
    id: 'tech-retail',
    label: '数码科技旗舰店',
    tag: '科技汽车',
    desc: '极简银铝幕墙、贯穿冰蓝灯槽与软膜发光天花',
    accentHex: '#38bdf8'
  },
  {
    id: 'beauty-clinic',
    label: '医美护肤 / 药房',
    tag: '医疗美业',
    desc: '洁净白石立面、柔光灯带与 6000K 明亮导诊厅',
    accentHex: '#34d399'
  },
  {
    id: 'convenience-mart',
    label: '24H 便利商超',
    tag: '社区零售',
    desc: '三色标志楣板、双开感应门与通明超市货架',
    accentHex: '#fb923c'
  }
]

export interface StorefrontDecorationResult {
  group: THREE.Group
  lights: THREE.Light[]
  nightEmissives: Array<{ mat: THREE.MeshStandardMaterial; base: number }>
}

/**
 * 为商业门头按所选业态构建差异化实体 3D 室内空间、门框造型、雨棚/宫灯/霓虹/灯槽等外部建筑特征
 */
export function buildStorefrontBusinessDetails(
  style: StorefrontStyleType
): StorefrontDecorationResult {
  switch (style) {
    case 'chinese-dining':
      return buildChineseDiningDetails()
    case 'tea-beverage':
      return buildTeaBeverageDetails()
    case 'fashion-boutique':
      return buildFashionBoutiqueDetails()
    case 'bar-nightlife':
      return buildBarNightlifeDetails()
    case 'tech-retail':
      return buildTechRetailDetails()
    case 'beauty-clinic':
      return buildBeautyClinicDetails()
    case 'convenience-mart':
      return buildConvenienceMartDetails()
    case 'cafe':
    default:
      return buildCafeDetails()
  }
}

/**
 * 1. 精品咖啡烘焙（默认经典精品店）
 */
function buildCafeDetails(): StorefrontDecorationResult {
  const group = new THREE.Group()
  const lights: THREE.Light[] = []
  const nightEmissives: StorefrontDecorationResult['nightEmissives'] = []

  const wallWoodMat = new THREE.MeshStandardMaterial({ color: '#3c2a1d', roughness: 0.66 })
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: '#241811', roughness: 0.58 })
  const creamPlasterMat = new THREE.MeshStandardMaterial({ color: '#d8cfc2', roughness: 0.82 })
  const marbleTopMat = new THREE.MeshStandardMaterial({ color: '#e6e0d6', roughness: 0.22 })
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#e2e6ec', metalness: 0.94, roughness: 0.14 })
  const brassMat = new THREE.MeshStandardMaterial({ color: '#cfa45a', metalness: 0.88, roughness: 0.24 })

  addBasicShopShell(group, wallWoodMat, creamPlasterMat)

  // 后墙胡桃木装饰格栅
  for (let gx = -4.2; gx <= 4.2; gx += 0.24) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 3.35, 0.08), wallWoodMat)
    slat.position.set(gx, 1.72, -4.04)
    group.add(slat)
  }

  // 三层发光货架与咖啡器皿
  const shelfLedMat = new THREE.MeshStandardMaterial({
    color: '#fff1d4',
    emissive: '#ffbe6b',
    emissiveIntensity: 3.2
  })
  nightEmissives.push({ mat: shelfLedMat, base: 3.2 })

  const ceramicMat = new THREE.MeshStandardMaterial({ color: '#ece7df', roughness: 0.3 })
  const amberMat = new THREE.MeshPhysicalMaterial({ color: '#9e5324', roughness: 0.14, transmission: 0.6, ior: 1.5 })

  for (const sy of [1.45, 2.02, 2.58]) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.055, 0.36), darkWoodMat)
    plank.position.set(0, sy, -3.86)
    group.add(plank)

    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.025, 0.04), shelfLedMat)
    ledStrip.position.set(0, sy - 0.035, -3.82)
    group.add(ledStrip)

    for (let i = -5; i <= 5; i++) {
      if ((i + Math.round(sy * 10)) % 3 === 0) continue
      const isBottle = (i + 7) % 2 === 0
      const item = new THREE.Mesh(
        isBottle ? new THREE.CylinderGeometry(0.045, 0.055, 0.26, 12) : new THREE.CylinderGeometry(0.065, 0.06, 0.16, 12),
        isBottle ? amberMat : ceramicMat
      )
      item.position.set(i * 0.46, sy + (isBottle ? 0.155 : 0.105), -3.82)
      group.add(item)
    }
  }

  // 大理石吧台 + 意式咖啡机 + 磨豆机
  const counterBody = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.02, 0.78), darkWoodMat)
  counterBody.position.set(0, 0.51, -2.55)
  group.add(counterBody)
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(5.34, 0.08, 0.92), marbleTopMat)
  counterTop.position.set(0, 1.06, -2.55)
  group.add(counterTop)
  const kickLed = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.035, 0.04), shelfLedMat)
  kickLed.position.set(0, 0.04, -2.14)
  group.add(kickLed)

  const espresso = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.44, 0.48), chromeMat)
  espresso.position.set(-0.85, 1.32, -2.58)
  group.add(espresso)
  const grinder = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.42, 14), darkWoodMat)
  grinder.position.set(-0.1, 1.31, -2.55)
  group.add(grinder)

  // 圆桌餐椅
  for (const tx of [-3.15, 3.15]) {
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.045, 22), marbleTopMat)
    top.position.set(tx, 0.74, -1.35)
    group.add(top)
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.72, 10), brassMat)
    leg.position.set(tx, 0.36, -1.35)
    group.add(leg)
  }

  // 4 盏黄铜吊灯
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff5df', emissive: '#ffc470', emissiveIntensity: 6.2 })
  nightEmissives.push({ mat: bulbMat, base: 6.2 })
  for (const px of [-2.85, -0.95, 0.95, 2.85]) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.9, 8), darkWoodMat)
    cord.position.set(px, 2.98, -1.95)
    group.add(cord)
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.17, 0.16, 18, 1, true), brassMat)
    shade.position.set(px, 2.52, -1.95)
    group.add(shade)
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), bulbMat)
    bulb.position.set(px, 2.42, -1.95)
    group.add(bulb)
  }

  const shopLight = new THREE.PointLight('#ffca84', 13, 12, 1.7)
  shopLight.position.set(0, 2.5, -1.6)
  group.add(shopLight)
  lights.push(shopLight)

  return { group, lights, nightEmissives }
}

/**
 * 2. 新中式餐饮 / 火锅 / 茶楼门头（黛瓦飞檐 + 发光红宫灯 + 花格木棂）
 */
function buildChineseDiningDetails(): StorefrontDecorationResult {
  const group = new THREE.Group()
  const lights: THREE.Light[] = []
  const nightEmissives: StorefrontDecorationResult['nightEmissives'] = []

  const darkTimber = new THREE.MeshStandardMaterial({ color: '#2b1912', roughness: 0.62 })
  const lacquerRed = new THREE.MeshStandardMaterial({ color: '#7a1f1b', roughness: 0.36, metalness: 0.12 })
  const tileGrey = new THREE.MeshStandardMaterial({ color: '#24272d', roughness: 0.72, metalness: 0.15 })
  const ricePaper = new THREE.MeshStandardMaterial({ color: '#dfd2bc', roughness: 0.88 })
  const goldMat = new THREE.MeshStandardMaterial({ color: '#d4a652', metalness: 0.88, roughness: 0.24 })

  addBasicShopShell(group, darkTimber, ricePaper)

  // 中式黛瓦坡面挑檐（门头底部与顶部中式建筑语言）
  const eaveSlope = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.18, 1.15), tileGrey)
  eaveSlope.position.set(0, 3.48, 0.36)
  eaveSlope.rotation.x = 0.24
  eaveSlope.castShadow = true
  group.add(eaveSlope)

  // 挑檐瓦垄竖条
  for (let x = -4.9; x <= 4.9; x += 0.28) {
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.16, 8), tileGrey)
    rib.rotation.x = Math.PI / 2 + 0.24
    rib.position.set(x, 3.55, 0.36)
    group.add(rib)
  }

  // 朱红抱框门柱与中式回纹窗棂
  for (const sx of [-4.55, 4.55]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.4, 20), lacquerRed)
    col.position.set(sx, 1.7, -0.1)
    col.castShadow = true
    group.add(col)

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.46), tileGrey)
    plinth.position.set(sx, 0.14, -0.1)
    group.add(plinth)
  }

  // 橱窗内部中式竖向木格栅屏风与月洞门背景框
  for (let x = -4.2; x <= 4.2; x += 0.38) {
    if (Math.abs(x) < 1.35) continue
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 3.2, 0.06), darkTimber)
    bar.position.set(x, 1.65, -0.46)
    group.add(bar)
  }
  const moonGate = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.08, 14, 48), darkTimber)
  moonGate.position.set(0, 1.75, -3.5)
  group.add(moonGate)

  // 门檐下左右两盏暖红发光中式大宫灯！
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffebd2',
    emissive: '#ff6b35',
    emissiveIntensity: 4.8,
    roughness: 0.35
  })
  nightEmissives.push({ mat: lanternGlowMat, base: 4.8 })

  for (const lx of [-3.75, 3.75]) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.45, 8), darkTimber)
    rod.position.set(lx, 3.22, 0.56)
    group.add(rod)

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.56, 8), lanternGlowMat)
    body.position.set(lx, 2.75, 0.56)
    group.add(body)

    for (const cy of [3.05, 2.45]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.06, 8), goldMat)
      cap.position.set(lx, cy, 0.56)
      group.add(cap)
    }

    const lLight = new THREE.PointLight('#ff8a4c', 8, 7, 1.8)
    lLight.position.set(lx, 2.7, 0.72)
    group.add(lLight)
    lights.push(lLight)
  }

  // 室内中式八仙桌与暖黄圆灯
  for (const tx of [-2.5, 0, 2.5]) {
    const tbl = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.76, 0.9), darkTimber)
    tbl.position.set(tx, 0.38, -2.3)
    group.add(tbl)
  }

  const warmIn = new THREE.PointLight('#ffb86c', 12, 12, 1.6)
  warmIn.position.set(0, 2.55, -2.1)
  group.add(warmIn)
  lights.push(warmIn)

  return { group, lights, nightEmissives }
}

/**
 * 3. 网红奶茶 / 甜品潮饮门头（圆弧遮阳雨棚 + 外带取餐窗口 + 奶油白吧台）
 */
function buildTeaBeverageDetails(): StorefrontDecorationResult {
  const group = new THREE.Group()
  const lights: THREE.Light[] = []
  const nightEmissives: StorefrontDecorationResult['nightEmissives'] = []

  const creamMat = new THREE.MeshStandardMaterial({ color: '#f5efe6', roughness: 0.45 })
  const peachMat = new THREE.MeshStandardMaterial({ color: '#e88b6b', roughness: 0.52 })
  const oakMat = new THREE.MeshStandardMaterial({ color: '#b5885c', roughness: 0.62 })
  const mintMat = new THREE.MeshStandardMaterial({ color: '#79b89c', roughness: 0.45 })

  addBasicShopShell(group, oakMat, creamMat)

  // 标志性奶油+蜜桃色条纹倾斜布艺遮阳雨棚（Awning）
  const awningCount = 12
  const totalW = 9.4
  const segW = totalW / awningCount
  for (let i = 0; i < awningCount; i++) {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(segW - 0.008, 0.06, 1.15),
      i % 2 === 0 ? peachMat : creamMat
    )
    strip.position.set(-totalW / 2 + segW / 2 + i * segW, 3.22, 0.32)
    strip.rotation.x = 0.36
    strip.castShadow = true
    group.add(strip)

    // 前沿波浪垂边
    const valance = new THREE.Mesh(
      new THREE.BoxGeometry(segW - 0.008, 0.24, 0.04),
      i % 2 === 0 ? peachMat : creamMat
    )
    valance.position.set(-totalW / 2 + segW / 2 + i * segW, 2.9, 0.86)
    group.add(valance)
  }

  // 右侧外带取餐窗口台面（Pick-up Counter）+ 门前高脚吧椅
  const pickupShelf = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.09, 0.48), oakMat)
  pickupShelf.position.set(2.85, 1.05, 0.06)
  pickupShelf.castShadow = true
  group.add(pickupShelf)

  for (const sx of [2.1, 3.1, 3.85]) {
    const stoolTop = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 18), peachMat)
    stoolTop.position.set(sx, 0.72, 0.55)
    group.add(stoolTop)
    const stoolLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.7, 10), creamMat)
    stoolLeg.position.set(sx, 0.35, 0.55)
    group.add(stoolLeg)
  }

  // 室内明亮奶油白吧台 + 后墙 3 块发光奶茶菜单灯箱板
  const bar = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.0, 0.8), creamMat)
  bar.position.set(0, 0.5, -2.35)
  group.add(bar)
  const barTrim = new THREE.Mesh(new THREE.BoxGeometry(6.24, 0.16, 0.84), mintMat)
  barTrim.position.set(0, 0.12, -2.35)
  group.add(barTrim)

  const menuGlowMat = new THREE.MeshStandardMaterial({
    color: '#fffdf7',
    emissive: '#ffe9c6',
    emissiveIntensity: 3.6
  })
  nightEmissives.push({ mat: menuGlowMat, base: 3.6 })
  for (const mx of [-2.2, 0, 2.2]) {
    const menu = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.05, 0.08), menuGlowMat)
    menu.position.set(mx, 2.38, -3.95)
    group.add(menu)
  }

  const brightLight = new THREE.PointLight('#fff0d8', 16, 13, 1.5)
  brightLight.position.set(0, 2.65, -1.6)
  group.add(brightLight)
  lights.push(brightLight)

  return { group, lights, nightEmissives }
}

/**
 * 4. 高端服装 / 轻奢买手店门头（香槟金拱门框 + 雕塑展台模特 + 龙门挂衣架）
 */
function buildFashionBoutiqueDetails(): StorefrontDecorationResult {
  const group = new THREE.Group()
  const lights: THREE.Light[] = []
  const nightEmissives: StorefrontDecorationResult['nightEmissives'] = []

  const travertine = new THREE.MeshStandardMaterial({ color: '#ddd5c7', roughness: 0.65 })
  const champagneGold = new THREE.MeshStandardMaterial({ color: '#d9ba7b', metalness: 0.92, roughness: 0.2 })
  const darkPlinth = new THREE.MeshStandardMaterial({ color: '#22242a', roughness: 0.35 })
  const plasterWhite = new THREE.MeshStandardMaterial({ color: '#f0ece4', roughness: 0.45 })

  addBasicShopShell(group, travertine, plasterWhite)

  // 外立面香槟金高奢门套线框
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.14, 0.24), champagneGold)
  topBar.position.set(0, 3.36, -0.2)
  group.add(topBar)
  for (const x of [-4.58, -1.65, 1.65, 4.58]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.4, 0.22), champagneGold)
    post.position.set(x, 1.7, -0.2)
    group.add(post)
  }

  // 左右橱窗高定雕塑展台 + 极简时尚人体模特抽象造型
  for (const mx of [-3.15, 3.15]) {
    const podium = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.34, 36), darkPlinth)
    podium.position.set(mx, 0.17, -1.45)
    group.add(podium)

    // 模特底座支架 + 身形雕塑
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.35, 10), champagneGold)
    pole.position.set(mx, 0.95, -1.45)
    group.add(pole)

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.78, 20), plasterWhite)
    torso.position.set(mx, 1.48, -1.45)
    group.add(torso)

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 20), champagneGold)
    head.position.set(mx, 2.02, -1.45)
    group.add(head)

    // 橱窗专属顶置高定射灯
    const spot = new THREE.SpotLight('#fff4e2', 14, 8, Math.PI / 5, 0.6, 1.4)
    spot.position.set(mx, 3.25, -0.95)
    spot.target.position.set(mx, 1.2, -1.45)
    group.add(spot, spot.target)
    lights.push(spot)
  }

  // 店内中央香槟金龙门挂衣架与成衣陈列
  const rackTop = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.4, 12), champagneGold)
  rackTop.rotation.z = Math.PI / 2
  rackTop.position.set(0, 1.95, -3.15)
  group.add(rackTop)
  for (const rx of [-1.7, 1.7]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.95, 12), champagneGold)
    leg.position.set(rx, 0.975, -3.15)
    group.add(leg)
  }
  const garmentColors = ['#1f232b', '#c9b8a3', '#523b32', '#e8e4dc', '#2d3b45']
  for (let i = 0; i < 9; i++) {
    const coat = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.96, 0.42),
      new THREE.MeshStandardMaterial({ color: garmentColors[i % garmentColors.length], roughness: 0.78 })
    )
    coat.position.set(-1.35 + i * 0.34, 1.42, -3.15)
    group.add(coat)
  }

  const ceilingStripMat = new THREE.MeshStandardMaterial({
    color: '#fff8ec',
    emissive: '#ffe9c8',
    emissiveIntensity: 3.4
  })
  nightEmissives.push({ mat: ceilingStripMat, base: 3.4 })
  const strip = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.05, 0.08), ceilingStripMat)
  strip.position.set(0, 3.32, -3.85)
  group.add(strip)

  const shopLight = new THREE.PointLight('#fff2de', 12, 12, 1.6)
  shopLight.position.set(0, 2.8, -2.0)
  group.add(shopLight)
  lights.push(shopLight)

  return { group, lights, nightEmissives }
}

/**
 * 5. 潮流酒吧 / Livehouse / 夜店门头（工业暗黑 + 赛博霓虹灯条 + 炫彩酒墙）
 */
function buildBarNightlifeDetails(): StorefrontDecorationResult {
  const group = new THREE.Group()
  const lights: THREE.Light[] = []
  const nightEmissives: StorefrontDecorationResult['nightEmissives'] = []

  const darkMetal = new THREE.MeshStandardMaterial({ color: '#14161e', roughness: 0.42, metalness: 0.75 })
  const darkBrick = new THREE.MeshStandardMaterial({ color: '#1d1c24', roughness: 0.85 })
  const neonPink = new THREE.MeshStandardMaterial({
    color: '#ff94cc',
    emissive: '#ff2e93',
    emissiveIntensity: 6.2
  })
  const neonCyan = new THREE.MeshStandardMaterial({
    color: '#9bf2ff',
    emissive: '#00d8ff',
    emissiveIntensity: 5.5
  })
  nightEmissives.push({ mat: neonPink, base: 6.2 }, { mat: neonCyan, base: 5.5 })

  addBasicShopShell(group, darkMetal, darkBrick)

  // 门头下沿赛博双色霓虹装饰灯管
  const barGlow1 = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.045, 0.06), neonPink)
  barGlow1.position.set(0, 3.42, 0.16)
  group.add(barGlow1)

  for (const sx of [-4.62, 4.62]) {
    const vTube = new THREE.Mesh(new THREE.BoxGeometry(0.045, 3.35, 0.06), neonCyan)
    vTube.position.set(sx, 1.72, -0.1)
    group.add(vTube)
  }

  // 门口 VIP 金属立柱与暗红丝绒围栏
  const ropeMat = new THREE.MeshStandardMaterial({ color: '#8f1d38', roughness: 0.6 })
  for (const side of [-1, 1]) {
    for (const dx of [1.8, 3.2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.92, 12), darkMetal)
      post.position.set(side * dx, 0.46, 0.75)
      group.add(post)
    }
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.4, 10), ropeMat)
    rope.rotation.z = Math.PI / 2
    rope.position.set(side * 2.5, 0.76, 0.75)
    group.add(rope)
  }

  // 室内三层霓虹背光调酒酒墙 + 吧台
  for (const [idx, sy] of [1.4, 2.0, 2.6].entries()) {
    const backGlow = new THREE.Mesh(
      new THREE.BoxGeometry(6.6, 0.12, 0.05),
      idx % 2 === 0 ? neonCyan : neonPink
    )
    backGlow.position.set(0, sy + 0.16, -3.95)
    group.add(backGlow)

    const shelf = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.05, 0.34), darkMetal)
    shelf.position.set(0, sy, -3.82)
    group.add(shelf)

    for (let i = -7; i <= 7; i++) {
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.045, 0.28, 10),
        new THREE.MeshPhysicalMaterial({
          color: i % 3 === 0 ? '#50f2c0' : i % 3 === 1 ? '#f59e0b' : '#a855f7',
          transmission: 0.7,
          roughness: 0.1
        })
      )
      bottle.position.set(i * 0.42, sy + 0.16, -3.8)
      group.add(bottle)
    }
  }

  const counter = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.08, 0.8), darkMetal)
  counter.position.set(0, 0.54, -2.3)
  group.add(counter)

  const barLight1 = new THREE.PointLight('#ff3b9a', 14, 11, 1.6)
  barLight1.position.set(-2.2, 2.4, -1.8)
  const barLight2 = new THREE.PointLight('#00d8ff', 14, 11, 1.6)
  barLight2.position.set(2.2, 2.4, -1.8)
  group.add(barLight1, barLight2)
  lights.push(barLight1, barLight2)

  return { group, lights, nightEmissives }
}

/**
 * 6. 数码科技 / 新能源汽车体验店门头（银白铝板 + 冰蓝轮廓灯槽 + 纯白发光软膜天花）
 */
function buildTechRetailDetails(): StorefrontDecorationResult {
  const group = new THREE.Group()
  const lights: THREE.Light[] = []
  const nightEmissives: StorefrontDecorationResult['nightEmissives'] = []

  const silverAlu = new THREE.MeshStandardMaterial({ color: '#d5dce4', metalness: 0.82, roughness: 0.24 })
  const pureWhite = new THREE.MeshStandardMaterial({ color: '#f3f6fa', roughness: 0.28 })
  const lightWood = new THREE.MeshStandardMaterial({ color: '#d8be9a', roughness: 0.48 })
  const darkScreen = new THREE.MeshStandardMaterial({ color: '#0f1420', roughness: 0.12, metalness: 0.4 })

  const iceBlueLed = new THREE.MeshStandardMaterial({
    color: '#e0f7ff',
    emissive: '#38bdf8',
    emissiveIntensity: 5.0
  })
  const softCeilingMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#eef6ff',
    emissiveIntensity: 3.4
  })
  nightEmissives.push({ mat: iceBlueLed, base: 5.0 }, { mat: softCeilingMat, base: 3.4 })

  addBasicShopShell(group, pureWhite, pureWhite)

  // 门头上下贯穿式未来感冰蓝 LED 轮廓灯槽
  const topSlot = new THREE.Mesh(new THREE.BoxGeometry(9.7, 0.055, 0.08), iceBlueLed)
  topSlot.position.set(0, 6.03, 0.14)
  group.add(topSlot)

  const bottomSlot = new THREE.Mesh(new THREE.BoxGeometry(9.7, 0.055, 0.08), iceBlueLed)
  bottomSlot.position.set(0, 3.46, 0.14)
  group.add(bottomSlot)

  // 室内标志性整幅大面积发光软膜天花（Apple / 新能源旗舰店标志）
  const lightCeiling = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.06, 3.2), softCeilingMat)
  lightCeiling.position.set(0, 3.36, -2.2)
  group.add(lightCeiling)

  // 两张原木极简科技体验长桌 + 陈列笔记本/平板立体模型
  for (const tx of [-2.2, 2.2]) {
    const desk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.09, 1.1), lightWood)
    desk.position.set(tx, 0.88, -2.1)
    group.add(desk)
    for (const lx of [-1.45, 1.45]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.86, 0.95), silverAlu)
      leg.position.set(tx + lx, 0.43, -2.1)
      group.add(leg)
    }

    // 桌面数码产品陈列
    for (const dx of [-0.9, 0, 0.9]) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.02, 0.28), silverAlu)
      base.position.set(tx + dx, 0.94, -2.1)
      group.add(base)
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.02), darkScreen)
      screen.position.set(tx + dx, 1.06, -2.23)
      screen.rotation.x = -0.22
      group.add(screen)
    }
  }

  // 后墙巨幅科技品牌 LED 展示墙
  const backScreen = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.1, 0.08), darkScreen)
  backScreen.position.set(0, 1.85, -4.02)
  group.add(backScreen)
  const screenBorder = new THREE.Mesh(new THREE.BoxGeometry(6.32, 2.22, 0.04), iceBlueLed)
  screenBorder.position.set(0, 1.85, -4.05)
  group.add(screenBorder)

  const coolLight = new THREE.PointLight('#e8f4ff', 17, 14, 1.4)
  coolLight.position.set(0, 2.8, -1.8)
  group.add(coolLight)
  lights.push(coolLight)

  return { group, lights, nightEmissives }
}

/**
 * 7. 医美护肤 / 连锁药房 / 口腔诊所门头（洁净白石 + 翡翠绿柔光灯带 + 明亮导诊厅）
 */
function buildBeautyClinicDetails(): StorefrontDecorationResult {
  const group = new THREE.Group()
  const lights: THREE.Light[] = []
  const nightEmissives: StorefrontDecorationResult['nightEmissives'] = []

  const cleanWhite = new THREE.MeshStandardMaterial({ color: '#f4f7f9', roughness: 0.28 })
  const softStone = new THREE.MeshStandardMaterial({ color: '#e4ebe8', roughness: 0.42 })
  const mintAccent = new THREE.MeshStandardMaterial({
    color: '#b8ffdf',
    emissive: '#10b981',
    emissiveIntensity: 4.0
  })
  const pureLed = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#f0f9ff',
    emissiveIntensity: 3.8
  })
  nightEmissives.push({ mat: mintAccent, base: 4.0 }, { mat: pureLed, base: 3.8 })

  addBasicShopShell(group, softStone, cleanWhite)

  // 门头下沿医疗/美业洁净绿白柔光灯条 + 右侧标志性发光十字标识灯箱
  const strip = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.055, 0.08), mintAccent)
  strip.position.set(0, 3.44, 0.14)
  group.add(strip)

  // 室内洁白弧感导诊前台 + 背光护肤/药品陈列柜
  const desk = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.02, 0.78), cleanWhite)
  desk.position.set(0, 0.51, -2.35)
  group.add(desk)
  const deskLine = new THREE.Mesh(new THREE.BoxGeometry(4.64, 0.045, 0.8), mintAccent)
  deskLine.position.set(0, 0.08, -2.35)
  group.add(deskLine)

  for (const gx of [-3.3, 3.3]) {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.7, 0.42), cleanWhite)
    cab.position.set(gx, 1.35, -3.85)
    group.add(cab)
    for (const sy of [1.1, 1.65, 2.2]) {
      const rowLed = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.03, 0.06), pureLed)
      rowLed.position.set(gx, sy, -3.62)
      group.add(rowLed)
    }
  }

  const ceilingBar = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.05, 0.45), pureLed)
  ceilingBar.position.set(0, 3.36, -2.0)
  group.add(ceilingBar)

  const brightWhite = new THREE.PointLight('#f2fbff', 17, 13, 1.4)
  brightWhite.position.set(0, 2.75, -1.8)
  group.add(brightWhite)
  lights.push(brightWhite)

  return { group, lights, nightEmissives }
}

/**
 * 8. 24H 便利店 / 社区商超门头（三色标志楣板条 + 敞亮多排超市货架 + 收银台）
 */
function buildConvenienceMartDetails(): StorefrontDecorationResult {
  const group = new THREE.Group()
  const lights: THREE.Light[] = []
  const nightEmissives: StorefrontDecorationResult['nightEmissives'] = []

  const tileFloor = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.36 })
  const wallWhite = new THREE.MeshStandardMaterial({ color: '#f3f4f6', roughness: 0.5 })
  const shelfSteel = new THREE.MeshStandardMaterial({ color: '#d1d5db', metalness: 0.4, roughness: 0.45 })

  const stripeOrange = new THREE.MeshStandardMaterial({
    color: '#ff9b42',
    emissive: '#f97316',
    emissiveIntensity: 2.2
  })
  const stripeGreen = new THREE.MeshStandardMaterial({
    color: '#4ade80',
    emissive: '#16a34a',
    emissiveIntensity: 2.0
  })
  const stripeRed = new THREE.MeshStandardMaterial({
    color: '#f87171',
    emissive: '#dc2626',
    emissiveIntensity: 2.0
  })
  const tubeWhite = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#ffffff',
    emissiveIntensity: 4.2
  })
  nightEmissives.push(
    { mat: stripeOrange, base: 2.2 },
    { mat: stripeGreen, base: 2.0 },
    { mat: stripeRed, base: 2.0 },
    { mat: tubeWhite, base: 4.2 }
  )

  addBasicShopShell(group, tileFloor, wallWhite)

  // 标志性便利店门头下沿三色企业识别发光条
  const s1 = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.08, 0.08), stripeOrange)
  s1.position.set(0, 3.6, 0.08)
  const s2 = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.07, 0.08), stripeGreen)
  s2.position.set(0, 3.51, 0.08)
  const s3 = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.06, 0.08), stripeRed)
  s3.position.set(0, 3.43, 0.08)
  group.add(s1, s2, s3)

  // 室内三排通明商超货架 + 彩色商品盒
  const boxColors = ['#ef4444', '#3b82f6', '#f59e0b', '#10b981', '#ec4899', '#eab308']
  for (const gx of [-3.0, -0.6, 2.4]) {
    const rack = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.1, 0.55), shelfSteel)
    rack.position.set(gx, 1.05, -2.55)
    group.add(rack)

    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 5; col++) {
        const prod = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.28, 0.22),
          new THREE.MeshStandardMaterial({
            color: boxColors[(row * 5 + col + Math.abs(Math.round(gx))) % boxColors.length],
            roughness: 0.45
          })
        )
        prod.position.set(gx - 0.64 + col * 0.32, 0.38 + row * 0.46, -2.26)
        group.add(prod)
      }
    }
  }

  // 顶部通明多排荧光灯管
  for (const tz of [-1.2, -2.5, -3.5]) {
    const tube = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.05, 0.14), tubeWhite)
    tube.position.set(0, 3.36, tz)
    group.add(tube)
  }

  const martLight = new THREE.PointLight('#ffffff', 18, 14, 1.4)
  martLight.position.set(0, 2.8, -1.6)
  group.add(martLight)
  lights.push(martLight)

  return { group, lights, nightEmissives }
}

function addBasicShopShell(
  group: THREE.Group,
  floorMat: THREE.Material,
  wallMat: THREE.Material
): void {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 4.2), floorMat)
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, 0.02, -2.3)
  floor.receiveShadow = true
  group.add(floor)

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 4.2), wallMat)
  ceiling.rotation.x = Math.PI / 2
  ceiling.position.set(0, 3.42, -2.3)
  group.add(ceiling)

  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 3.45), wallMat)
  backWall.position.set(0, 1.72, -4.1)
  backWall.receiveShadow = true
  group.add(backWall)

  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 3.45), wallMat)
    sw.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2
    sw.position.set(side * 4.65, 1.72, -2.2)
    group.add(sw)
  }
}
