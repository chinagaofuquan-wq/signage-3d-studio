import * as THREE from 'three'
import type { TimeOfDay } from '../types/signage'

/**
 * 生成 360° 物理能量级等距柱状投影 HDRI 环境贴图（FloatType DataTexture）
 * 同时供 WebGLPathTracer 物理全局光照采样 & 实时 PBR 反射使用
 */
export function createPhysicalSkyHDRI(timeOfDay: TimeOfDay): THREE.DataTexture {
  const width = 512
  const height = 256
  const data = new Float32Array(width * height * 4)

  // 预设各时段的太阳/月光方向与高动态范围辐射亮度
  const preset = getSkyPreset(timeOfDay)
  const sunDir = preset.sunDir.clone().normalize()
  const dir = new THREE.Vector3()

  for (let y = 0; y < height; y++) {
    // v = 0 为底部(南极), v = 1 为天顶(北极)
    const v = 1 - (y + 0.5) / height
    const phi = (1 - v) * Math.PI // 0 = 天顶, PI = 底部
    const sinPhi = Math.sin(phi)
    const cosPhi = Math.cos(phi) // = dir.y

    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width
      const theta = (u - 0.5) * Math.PI * 2
      dir.set(Math.sin(theta) * sinPhi, cosPhi, Math.cos(theta) * sinPhi)

      let r = 0
      let g = 0
      let b = 0

      if (dir.y >= 0) {
        // 天空穹顶垂直渐变
        const t = Math.pow(Math.min(1, dir.y), preset.zenithPower)
        r = THREE.MathUtils.lerp(preset.horizon[0], preset.zenith[0], t)
        g = THREE.MathUtils.lerp(preset.horizon[1], preset.zenith[1], t)
        b = THREE.MathUtils.lerp(preset.horizon[2], preset.zenith[2], t)

        // 太阳/晚霞大气米氏散射光晕
        const sunDot = Math.max(0, dir.dot(sunDir))
        const halo = Math.pow(sunDot, preset.haloPower) * preset.haloIntensity
        const disc = Math.pow(sunDot, 420) * preset.sunIntensity
        r += preset.sunColor[0] * (halo + disc)
        g += preset.sunColor[1] * (halo + disc)
        b += preset.sunColor[2] * (halo + disc)

        // 夜景城市地平线微弱暖色光污染反射带（给金属与玻璃真实城市反射轮廓）
        if (timeOfDay === 'night') {
          const cityBand = Math.exp(-Math.pow((dir.y - 0.04) * 14, 2))
          const shimmer = 0.72 + 0.28 * Math.sin(theta * 9 + 1.2) * Math.cos(theta * 5)
          r += 0.42 * cityBand * shimmer
          g += 0.28 * cityBand * shimmer
          b += 0.19 * cityBand * shimmer
        }
      } else {
        // 地面半球柔和漫反射回弹（防止玻璃/金属底部反射死黑）
        const gT = Math.min(1, -dir.y * 3.2)
        r = THREE.MathUtils.lerp(preset.horizon[0] * 0.6, preset.ground[0], gT)
        g = THREE.MathUtils.lerp(preset.horizon[1] * 0.6, preset.ground[1], gT)
        b = THREE.MathUtils.lerp(preset.horizon[2] * 0.6, preset.ground[2], gT)
      }

      // 城市夜景柔和街灯环境反射高光点（让拉丝金属字壳呈现真实都市微反射）
      if (timeOfDay === 'night' || timeOfDay === 'dusk') {
        const streetAngle = Math.atan2(dir.x, dir.z)
        const lampElev = Math.exp(-Math.pow((dir.y - 0.14) * 18, 2))
        const lampPulse = Math.pow(Math.max(0, Math.cos(streetAngle * 4)), 28)
        const mult = timeOfDay === 'night' ? 1.85 : 0.9
        r += 1.0 * lampElev * lampPulse * mult
        g += 0.78 * lampElev * lampPulse * mult
        b += 0.48 * lampElev * lampPulse * mult
      }

      const idx = (y * width + x) * 4
      data[idx] = r
      data[idx + 1] = g
      data[idx + 2] = b
      data[idx + 3] = 1
    }
  }

  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType)
  tex.mapping = THREE.EquirectangularReflectionMapping
  tex.minFilter = THREE.LinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.colorSpace = THREE.LinearSRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function getSkyPreset(timeOfDay: TimeOfDay) {
  if (timeOfDay === 'day') {
    return {
      zenith: [0.32, 0.58, 1.05] as [number, number, number],
      horizon: [1.15, 1.25, 1.38] as [number, number, number],
      ground: [0.22, 0.21, 0.2] as [number, number, number],
      zenithPower: 0.52,
      sunDir: new THREE.Vector3(0.48, 0.62, 0.62),
      sunColor: [1.0, 0.94, 0.82] as [number, number, number],
      sunIntensity: 18.0,
      haloPower: 14,
      haloIntensity: 0.85
    }
  }
  if (timeOfDay === 'dusk') {
    return {
      zenith: [0.06, 0.11, 0.28] as [number, number, number],
      horizon: [0.72, 0.38, 0.26] as [number, number, number],
      ground: [0.06, 0.05, 0.06] as [number, number, number],
      zenithPower: 0.48,
      sunDir: new THREE.Vector3(-0.65, 0.18, 0.74),
      sunColor: [1.0, 0.58, 0.3] as [number, number, number],
      sunIntensity: 11.0,
      haloPower: 9,
      haloIntensity: 1.15
    }
  }
  // night 城市深邃夜景
  return {
    zenith: [0.012, 0.02, 0.048] as [number, number, number],
    horizon: [0.055, 0.075, 0.13] as [number, number, number],
    ground: [0.015, 0.016, 0.022] as [number, number, number],
    zenithPower: 0.55,
    sunDir: new THREE.Vector3(0.4, 0.52, 0.75),
    sunColor: [0.55, 0.72, 1.0] as [number, number, number],
    sunIntensity: 1.8,
    haloPower: 18,
    haloIntensity: 0.16
  }
}
