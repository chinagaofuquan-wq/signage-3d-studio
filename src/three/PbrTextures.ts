import * as THREE from 'three'
import type { WallMaterialType } from '../types/signage'

export interface PbrTextureSet {
  map: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
  roughness: number
  metalness: number
  bumpScale: number
  color: string
}

/**
 * 确定性伪随机数，避免每次切换材质时纹理闪烁跳变
 */
function createRng(seed: number) {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

function makeTex(
  canvas: HTMLCanvasElement,
  rx: number,
  ry: number,
  isColor: boolean
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(rx, ry)
  tex.anisotropy = 8
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace
  return tex
}

/**
 * 生成写实建筑墙面 PBR 贴图组（Albedo + Bump + Roughness）
 */
export function createWallPbrTextures(type: WallMaterialType): PbrTextureSet {
  const size = 1024
  const colorCanvas = document.createElement('canvas')
  const bumpCanvas = document.createElement('canvas')
  const roughCanvas = document.createElement('canvas')
  colorCanvas.width = bumpCanvas.width = roughCanvas.width = size
  colorCanvas.height = bumpCanvas.height = roughCanvas.height = size

  const cCtx = colorCanvas.getContext('2d')!
  const bCtx = bumpCanvas.getContext('2d')!
  const rCtx = roughCanvas.getContext('2d')!
  const rand = createRng(type.length * 1337 + 42)

  if (type === 'dark-slate') {
    // 干挂深灰天然岩板
    cCtx.fillStyle = '#252932'
    cCtx.fillRect(0, 0, size, size)
    bCtx.fillStyle = '#909090'
    bCtx.fillRect(0, 0, size, size)
    rCtx.fillStyle = '#a8a8a8'
    rCtx.fillRect(0, 0, size, size)

    // 天然岩层色差云纹
    for (let i = 0; i < 42; i++) {
      const x = rand() * size
      const y = rand() * size
      const rx = 80 + rand() * 260
      const ry = 26 + rand() * 90
      const grad = cCtx.createRadialGradient(x, y, 4, x, y, rx)
      const light = rand() > 0.5
      grad.addColorStop(0, light ? 'rgba(62,68,80,0.22)' : 'rgba(18,20,26,0.25)')
      grad.addColorStop(1, 'rgba(37,41,50,0)')
      cCtx.fillStyle = grad
      cCtx.save()
      cCtx.translate(x, y)
      cCtx.scale(1, ry / rx)
      cCtx.beginPath()
      cCtx.arc(0, 0, rx, 0, Math.PI * 2)
      cCtx.fill()
      cCtx.restore()
    }

    // 微颗粒石材肌理
    for (let i = 0; i < 6500; i++) {
      const px = rand() * size
      const py = rand() * size
      const w = 1 + rand() * 7
      const h = 1 + rand() * 3
      const shade = Math.floor(26 + rand() * 34)
      cCtx.fillStyle = `rgba(${shade},${shade + 3},${shade + 9},0.22)`
      cCtx.fillRect(px, py, w, h)

      const bVal = Math.floor(115 + rand() * 55)
      bCtx.fillStyle = `rgba(${bVal},${bVal},${bVal},0.35)`
      bCtx.fillRect(px, py, w, h)

      const rVal = Math.floor(130 + rand() * 75)
      rCtx.fillStyle = `rgba(${rVal},${rVal},${rVal},0.3)`
      rCtx.fillRect(px, py, w + 2, h + 2)
    }

    // 干挂大板凹槽拼缝（深色胶缝 + 明显凹陷 bump）
    drawPanelGrooves(cCtx, bCtx, rCtx, size, 2, 3, 5)

    return {
      map: makeTex(colorCanvas, 2.5, 1.5, true),
      bumpMap: makeTex(bumpCanvas, 2.5, 1.5, false),
      roughnessMap: makeTex(roughCanvas, 2.5, 1.5, false),
      roughness: 0.72,
      metalness: 0.12,
      bumpScale: 0.022,
      color: '#ffffff'
    }
  }

  if (type === 'brushed-black-alu') {
    // 干挂拉丝黑钛铝塑板
    cCtx.fillStyle = '#1b1f27'
    cCtx.fillRect(0, 0, size, size)
    bCtx.fillStyle = '#888888'
    bCtx.fillRect(0, 0, size, size)
    rCtx.fillStyle = '#626262'
    rCtx.fillRect(0, 0, size, size)

    // 高频横向拉丝金属微纹
    for (let y = 0; y < size; y += 2) {
      const a = 0.025 + rand() * 0.065
      const light = rand() > 0.45
      cCtx.fillStyle = light ? `rgba(255,255,255,${a.toFixed(3)})` : `rgba(0,0,0,${a.toFixed(3)})`
      cCtx.fillRect(0, y, size, 1.4)

      const b = Math.floor(120 + (rand() - 0.5) * 46)
      bCtx.fillStyle = `rgb(${b},${b},${b})`
      bCtx.fillRect(0, y, size, 1.5)

      const r = Math.floor(82 + rand() * 48)
      rCtx.fillStyle = `rgb(${r},${r},${r})`
      rCtx.fillRect(0, y, size, 1.5)
    }

    drawPanelGrooves(cCtx, bCtx, rCtx, size, 2, 2, 6)

    return {
      map: makeTex(colorCanvas, 2.5, 1.5, true),
      bumpMap: makeTex(bumpCanvas, 2.5, 1.5, false),
      roughnessMap: makeTex(roughCanvas, 2.5, 1.5, false),
      roughness: 0.36,
      metalness: 0.78,
      bumpScale: 0.015,
      color: '#ffffff'
    }
  }

  if (type === 'warm-marble') {
    // 爵士白 / 卡拉卡塔高级暖白大理石
    cCtx.fillStyle = '#e5e0d7'
    cCtx.fillRect(0, 0, size, size)
    bCtx.fillStyle = '#909090'
    bCtx.fillRect(0, 0, size, size)
    rCtx.fillStyle = '#484848'
    rCtx.fillRect(0, 0, size, size)

    // 柔和天然石脉
    for (let i = 0; i < 36; i++) {
      const alpha = 0.06 + rand() * 0.14
      const warm = rand() > 0.6
      cCtx.strokeStyle = warm
        ? `rgba(164, 140, 108, ${alpha.toFixed(3)})`
        : `rgba(116, 118, 124, ${alpha.toFixed(3)})`
      cCtx.lineWidth = 1.5 + rand() * 6
      cCtx.beginPath()
      let x = rand() * size
      let y = 0
      cCtx.moveTo(x, y)
      for (let s = 0; s < 10; s++) {
        x += (rand() - 0.38) * 140
        y += size / 9
        cCtx.lineTo(x, y)
      }
      cCtx.stroke()
    }

    drawPanelGrooves(cCtx, bCtx, rCtx, size, 2, 2, 3)

    return {
      map: makeTex(colorCanvas, 2.2, 1.5, true),
      bumpMap: makeTex(bumpCanvas, 2.2, 1.5, false),
      roughnessMap: makeTex(roughCanvas, 2.2, 1.5, false),
      roughness: 0.24,
      metalness: 0.06,
      bumpScale: 0.01,
      color: '#ffffff'
    }
  }

  if (type === 'wood-slat') {
    // 现代立体胡桃木格栅条
    cCtx.fillStyle = '#140d09'
    cCtx.fillRect(0, 0, size, size)
    bCtx.fillStyle = '#181818'
    bCtx.fillRect(0, 0, size, size)
    rCtx.fillStyle = '#d0d0d0'
    rCtx.fillRect(0, 0, size, size)

    const slatW = 36
    const gap = 12
    for (let x = 0; x < size; x += slatW + gap) {
      const toneShift = (rand() - 0.5) * 18
      const grad = cCtx.createLinearGradient(x, 0, x + slatW, 0)
      grad.addColorStop(0, `rgb(${74 + toneShift},${47 + toneShift * 0.6},${29 + toneShift * 0.4})`)
      grad.addColorStop(0.5, `rgb(${112 + toneShift},${74 + toneShift * 0.6},${46 + toneShift * 0.4})`)
      grad.addColorStop(1, `rgb(${64 + toneShift},${40 + toneShift * 0.6},${24 + toneShift * 0.4})`)
      cCtx.fillStyle = grad
      cCtx.fillRect(x, 0, slatW, size)

      // 纵向细腻木纤维
      for (let k = 0; k < 22; k++) {
        const kx = x + rand() * slatW
        cCtx.fillStyle = `rgba(28,15,8,${(0.08 + rand() * 0.14).toFixed(3)})`
        cCtx.fillRect(kx, 0, 1.5, size)
      }

      bCtx.fillStyle = '#e8e8e8'
      bCtx.fillRect(x + 2, 0, slatW - 4, size)
      rCtx.fillStyle = '#929292'
      rCtx.fillRect(x, 0, slatW, size)
    }

    return {
      map: makeTex(colorCanvas, 3.2, 1.5, true),
      bumpMap: makeTex(bumpCanvas, 3.2, 1.5, false),
      roughnessMap: makeTex(roughCanvas, 3.2, 1.5, false),
      roughness: 0.62,
      metalness: 0.05,
      bumpScale: 0.045,
      color: '#ffffff'
    }
  }

  // concrete 清水混凝土大板
  cCtx.fillStyle = '#84888e'
  cCtx.fillRect(0, 0, size, size)
  bCtx.fillStyle = '#8c8c8c'
  bCtx.fillRect(0, 0, size, size)
  rCtx.fillStyle = '#c8c8c8'
  rCtx.fillRect(0, 0, size, size)

  for (let i = 0; i < 8000; i++) {
    const px = rand() * size
    const py = rand() * size
    const v = Math.floor(105 + rand() * 54)
    cCtx.fillStyle = `rgba(${v},${v},${v + 2},0.22)`
    cCtx.fillRect(px, py, 4, 4)
    const bv = Math.floor(110 + rand() * 55)
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`
    bCtx.fillRect(px, py, 4, 4)
  }
  drawPanelGrooves(cCtx, bCtx, rCtx, size, 2, 2, 4)

  // 对拉螺栓凹孔
  for (const px of [96, 416, 608, 928]) {
    for (const py of [128, 384, 640, 896]) {
      cCtx.fillStyle = 'rgba(34,37,42,0.65)'
      cCtx.beginPath()
      cCtx.arc(px, py, 10, 0, Math.PI * 2)
      cCtx.fill()

      bCtx.fillStyle = '#101010'
      bCtx.beginPath()
      bCtx.arc(px, py, 10, 0, Math.PI * 2)
      bCtx.fill()
    }
  }

  return {
    map: makeTex(colorCanvas, 2.4, 1.5, true),
    bumpMap: makeTex(bumpCanvas, 2.4, 1.5, false),
    roughnessMap: makeTex(roughCanvas, 2.4, 1.5, false),
    roughness: 0.82,
    metalness: 0.04,
    bumpScale: 0.028,
    color: '#ffffff'
  }
}

function drawPanelGrooves(
  cCtx: CanvasRenderingContext2D,
  bCtx: CanvasRenderingContext2D,
  rCtx: CanvasRenderingContext2D,
  size: number,
  cols: number,
  rows: number,
  width: number
) {
  cCtx.fillStyle = 'rgba(8, 10, 14, 0.72)'
  bCtx.fillStyle = '#080808'
  rCtx.fillStyle = '#f5f5f5'

  for (let c = 0; c < cols; c++) {
    const x = Math.round((c / cols) * size)
    cCtx.fillRect(x, 0, width, size)
    bCtx.fillRect(x, 0, width, size)
    rCtx.fillRect(x, 0, width, size)
  }
  for (let r = 0; r < rows; r++) {
    const y = Math.round((r / rows) * size)
    cCtx.fillRect(0, y, size, width)
    bCtx.fillRect(0, y, size, width)
    rCtx.fillRect(0, y, size, width)
  }
}

/**
 * 写实石材地砖 PBR 贴图组（带微湿反光差异，夜景反射灯光极其真实）
 */
export function createPavingPbrTextures(isIndoor = false): {
  map: THREE.CanvasTexture
  bumpMap: THREE.CanvasTexture
  roughnessMap: THREE.CanvasTexture
} {
  const size = 1024
  const c = document.createElement('canvas')
  const b = document.createElement('canvas')
  const r = document.createElement('canvas')
  c.width = b.width = r.width = size
  c.height = b.height = r.height = size

  const cCtx = c.getContext('2d')!
  const bCtx = b.getContext('2d')!
  const rCtx = r.getContext('2d')!
  const rand = createRng(isIndoor ? 777 : 999)

  cCtx.fillStyle = isIndoor ? '#c9c4bb' : '#2c3038'
  cCtx.fillRect(0, 0, size, size)
  bCtx.fillStyle = '#909090'
  bCtx.fillRect(0, 0, size, size)
  rCtx.fillStyle = isIndoor ? '#424242' : '#858585'
  rCtx.fillRect(0, 0, size, size)

  // 地砖块微色差与局部微湿高光区
  const step = 256
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const delta = Math.floor((rand() - 0.5) * 14)
      if (isIndoor) {
        cCtx.fillStyle = `rgb(${198 + delta},${193 + delta},${184 + delta})`
      } else {
        cCtx.fillStyle = `rgb(${44 + delta},${48 + delta},${56 + delta})`
      }
      cCtx.fillRect(gx * step + 4, gy * step + 4, step - 8, step - 8)

      const rShade = isIndoor ? Math.floor(54 + rand() * 32) : Math.floor(88 + rand() * 76)
      rCtx.fillStyle = `rgb(${rShade},${rShade},${rShade})`
      rCtx.fillRect(gx * step + 4, gy * step + 4, step - 8, step - 8)
    }
  }

  // 颗粒肌理
  for (let i = 0; i < 5000; i++) {
    const px = rand() * size
    const py = rand() * size
    cCtx.fillStyle = isIndoor
      ? `rgba(110,104,95,${(rand() * 0.08).toFixed(3)})`
      : `rgba(255,255,255,${(rand() * 0.05).toFixed(3)})`
    cCtx.fillRect(px, py, 3, 3)
  }

  drawPanelGrooves(cCtx, bCtx, rCtx, size, 4, 4, 6)

  const repeat = isIndoor ? 10 : 12
  return {
    map: makeTex(c, repeat, repeat, true),
    bumpMap: makeTex(b, repeat, repeat, false),
    roughnessMap: makeTex(r, repeat, repeat, false)
  }
}

/**
 * 拉丝金属微纹理（用于不锈钢/香槟金/黑钛金/玫瑰金字壳，特写镜头质感极佳）
 */
let cachedBrushedBump: THREE.CanvasTexture | null = null
export function getBrushedMetalBumpTexture(): THREE.CanvasTexture {
  if (cachedBrushedBump) return cachedBrushedBump
  const size = 512
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')!
  const rand = createRng(2026)

  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, size, size)
  for (let y = 0; y < size; y++) {
    const v = Math.floor(105 + rand() * 50)
    ctx.fillStyle = `rgb(${v},${v},${v})`
    ctx.fillRect(0, y, size, 1)
  }
  cachedBrushedBump = makeTex(c, 4, 4, false)
  return cachedBrushedBump
}

/**
 * 绘制高质感精品商铺橱窗室内透视画布（用于商业门头玻璃深处，替代单调纯色块）
 */
export function createShopInteriorTexture(): THREE.CanvasTexture {
  const w = 1024
  const h = 512
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!

  // 温暖高级室内渐变底色
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#2a2018')
  bg.addColorStop(0.55, '#3b2b1e')
  bg.addColorStop(1, '#1d1510')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // 后墙实木格栅与展示壁龛
  for (let x = 0; x < w; x += 28) {
    ctx.fillStyle = x % 56 === 0 ? 'rgba(20,12,6,0.28)' : 'rgba(130,90,52,0.08)'
    ctx.fillRect(x, 0, 12, h * 0.78)
  }

  // 三个发光陈列货架灯槽
  for (const sx of [110, 400, 690]) {
    ctx.fillStyle = '#241911'
    ctx.fillRect(sx, 110, 220, 220)
    for (const sy of [165, 225, 285]) {
      // 暖色层板灯带
      const glow = ctx.createLinearGradient(0, sy - 8, 0, sy + 24)
      glow.addColorStop(0, 'rgba(255,210,140,0.75)')
      glow.addColorStop(1, 'rgba(255,180,95,0)')
      ctx.fillStyle = glow
      ctx.fillRect(sx + 8, sy, 204, 26)

      ctx.fillStyle = '#4e3523'
      ctx.fillRect(sx + 4, sy - 6, 212, 7)

      // 货架上的咖啡罐/瓶器剪影
      ctx.fillStyle = '#18110c'
      for (let p = 0; p < 5; p++) {
        const bw = 18 + (p % 2) * 8
        const bh = 24 + ((p * 7) % 18)
        ctx.fillRect(sx + 22 + p * 38, sy - 6 - bh, bw, bh)
      }
    }
  }

  // 顶部 4 盏暖光吊灯柔和散景光晕
  for (const lx of [180, 410, 630, 850]) {
    ctx.strokeStyle = 'rgba(20,16,14,0.85)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(lx, 0)
    ctx.lineTo(lx, 92)
    ctx.stroke()

    const halo = ctx.createRadialGradient(lx, 108, 6, lx, 108, 120)
    halo.addColorStop(0, 'rgba(255, 232, 186, 0.95)')
    halo.addColorStop(0.28, 'rgba(255, 194, 112, 0.45)')
    halo.addColorStop(1, 'rgba(255, 170, 80, 0)')
    ctx.fillStyle = halo
    ctx.beginPath()
    ctx.arc(lx, 108, 120, 0, Math.PI * 2)
    ctx.fill()

    // 吊灯灯罩
    ctx.fillStyle = '#181615'
    ctx.beginPath()
    ctx.arc(lx, 96, 22, Math.PI, 0)
    ctx.fill()
  }

  // 底部吧台微暖反光
  const counterGrad = ctx.createLinearGradient(0, 360, 0, h)
  counterGrad.addColorStop(0, '#5a3f29')
  counterGrad.addColorStop(0.12, '#3a2719')
  counterGrad.addColorStop(1, '#1a120c')
  ctx.fillStyle = counterGrad
  ctx.fillRect(0, 360, w, h - 360)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * 门头顶部射灯向下投射到招牌墙面的真实扇形光斑（Wall Scallop）贴图
 */
export function createSpotlightScallopTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const ctx = c.getContext('2d')!

  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, 512, 256)

  const spots = [82, 198, 314, 430]
  for (const sx of spots) {
    const grad = ctx.createRadialGradient(sx, 26, 4, sx, 98, 118)
    grad.addColorStop(0, 'rgba(255, 240, 212, 0.85)')
    grad.addColorStop(0.35, 'rgba(255, 224, 178, 0.32)')
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.ellipse(sx, 95, 72, 125, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * 户外城市摩天楼夜景万家灯火窗户纹理
 */
export function createCityBuildingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 512
  const ctx = c.getContext('2d')!
  const rand = createRng(8088)

  ctx.fillStyle = '#0c1018'
  ctx.fillRect(0, 0, 256, 512)

  for (let y = 18; y < 490; y += 18) {
    for (let x = 14; x < 240; x += 22) {
      if (rand() > 0.62) {
        const warm = rand() > 0.35
        const alpha = (0.28 + rand() * 0.55).toFixed(2)
        ctx.fillStyle = warm
          ? `rgba(255, 218, 152, ${alpha})`
          : `rgba(168, 212, 255, ${alpha})`
        ctx.fillRect(x, y, 13, 8)
      }
    }
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}
