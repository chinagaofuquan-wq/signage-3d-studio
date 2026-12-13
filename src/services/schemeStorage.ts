import type { SignageConfig } from '../types/signage'
import { DEFAULT_SIGNAGE_CONFIG } from '../three/SignageBuilder'
import { getStreetScenePresetById } from '../three/StreetSceneCatalog'
import { STOREFRONT_STYLES } from '../three/StorefrontPresets'
import { getSignageScenePresetById } from '../three/SignageSceneCatalog'
import { getSignageModelPresetById } from '../three/SignageModels'

export interface SavedCameraPose {
  position: [number, number, number]
  target: [number, number, number]
}

export interface SavedSignageSchemeMeta {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  thumbnailDataUrl: string | null
  sourceMode: SignageConfig['sourceMode']
  sceneLabel: string
  craftLabel: string
  brandLabel: string
}

export interface SavedSignageScheme extends SavedSignageSchemeMeta {
  config: SignageConfig
  camera: SavedCameraPose | null
}

export interface AutoDraftPayload {
  config: SignageConfig
  camera: SavedCameraPose | null
  updatedAt: number
}

const CRAFT_LABELS: Record<SignageConfig['craft'], string> = {
  'back-lit': '背发光字',
  'front-lit': '正面无边字',
  'trim-lit': '包边发光字',
  'blister-lit': '吸塑发光字',
  'mini-lit': '迷你双面字',
  neon: '柔性霓虹灯',
  'pvc-letter': 'PVC字',
  'crystal-letter': '水晶字',
  'metal-solid': '精工金属字'
}

export function buildSchemeSummaryLabels(config: SignageConfig): {
  sceneLabel: string
  craftLabel: string
  brandLabel: string
} {
  let sceneLabel = '实景环境'
  if (config.sceneType === 'photo-scene') {
    const street = getStreetScenePresetById(config.photoScene.streetSceneId)
    sceneLabel = street?.name || config.photoScene.fileName || '自定义实拍门头'
  } else if (config.sceneType === 'storefront') {
    const st = STOREFRONT_STYLES.find((s) => s.id === config.storefrontStyle)
    sceneLabel = st ? `3D · ${st.label}` : '3D 商业门头'
  } else if (config.sceneType === 'lobby') {
    const sg = getSignageScenePresetById(config.photoScene.streetSceneId || config.signageSceneStyle)
    sceneLabel = sg ? `标识实景 · ${sg.name}` : config.photoScene.fileName || '自定义标识实拍'
  } else if (config.sceneType === 'outdoor') {
    sceneLabel = '户外商业广场'
  }

  const carrierModel =
    config.sceneType === 'lobby' && config.signageModel && config.signageModel !== 'none'
      ? getSignageModelPresetById(config.signageModel)
      : null
  const craftLabel =
    config.sourceMode === 'pylon'
      ? '户外精神堡垒'
      : config.sourceMode === 'model'
        ? '外部 3D 模型'
        : carrierModel
          ? carrierModel.name
          : CRAFT_LABELS[config.craft] || '发光字'

  const brandLabel =
    config.sourceMode === 'svg'
      ? config.svgFileName?.replace(/\.svg$/i, '') || 'SVG 矢量标'
      : config.sourceMode === 'image-3d'
        ? config.image3d.fileName?.replace(/\.[^.]+$/, '') || '图片建模标'
        : config.sourceMode === 'model'
          ? config.customModelName || '3D 定制模型'
          : config.mainText.trim() || '未命名标识'

  return { sceneLabel, craftLabel, brandLabel }
}

/**
 * 合并默认配置，确保旧版或外部导入的方案文件向后兼容所有新增字段
 */
export function normalizeLoadedConfig(raw: Partial<SignageConfig> | undefined): SignageConfig {
  const base = DEFAULT_SIGNAGE_CONFIG
  return {
    ...base,
    ...raw,
    mainTextTransform: {
      ...base.mainTextTransform,
      ...(raw?.mainTextTransform ?? {})
    },
    subTextTransform: {
      ...base.subTextTransform,
      ...(raw?.subTextTransform ?? {})
    },
    image3d: {
      ...base.image3d,
      ...(raw?.image3d ?? {})
    },
    photoScene: {
      ...base.photoScene,
      ...(raw?.photoScene ?? {}),
      photoDataUrl:
        typeof raw?.photoScene?.photoDataUrl === 'string' &&
        (raw.photoScene.photoDataUrl.startsWith('/street-scenes/') ||
          raw.photoScene.photoDataUrl.startsWith('/signage-scenes/'))
          ? `${import.meta.env.BASE_URL}${raw.photoScene.photoDataUrl.slice(1)}`
          : raw?.photoScene?.photoDataUrl ?? base.photoScene.photoDataUrl
    },
    svgOffsetX: typeof raw?.svgOffsetX === 'number' ? raw.svgOffsetX : 0,
    svgOffsetY: typeof raw?.svgOffsetY === 'number' ? raw.svgOffsetY : 0
  }
}

// ================= IndexedDB 浏览器持久化层（大容量，不限 5MB） =================
const IDB_NAME = 'signage-3d-storage-v1'
const STORE_SCHEMES = 'schemes'
const STORE_DRAFT = 'draft'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_SCHEMES)) {
        db.createObjectStore(STORE_SCHEMES, { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains(STORE_DRAFT)) {
        db.createObjectStore(STORE_DRAFT, { keyPath: 'key' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function idbPutScheme(scheme: SavedSignageScheme): Promise<void> {
  try {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SCHEMES, 'readwrite')
      tx.objectStore(STORE_SCHEMES).put(scheme)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } catch {
    // ignore
  }
}

async function idbDeleteScheme(id: string): Promise<void> {
  try {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SCHEMES, 'readwrite')
      tx.objectStore(STORE_SCHEMES).delete(id)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } catch {
    // ignore
  }
}

async function idbListSchemes(): Promise<SavedSignageScheme[]> {
  try {
    const db = await openDb()
    return await new Promise<SavedSignageScheme[]>((resolve, reject) => {
      const tx = db.transaction(STORE_SCHEMES, 'readonly')
      const req = tx.objectStore(STORE_SCHEMES).getAll()
      req.onsuccess = () => resolve((req.result as SavedSignageScheme[]) || [])
      req.onerror = () => reject(req.error)
    })
  } catch {
    return []
  }
}

async function idbGetScheme(id: string): Promise<SavedSignageScheme | null> {
  try {
    const db = await openDb()
    return await new Promise<SavedSignageScheme | null>((resolve, reject) => {
      const tx = db.transaction(STORE_SCHEMES, 'readonly')
      const req = tx.objectStore(STORE_SCHEMES).get(id)
      req.onsuccess = () => resolve((req.result as SavedSignageScheme) || null)
      req.onerror = () => reject(req.error)
    })
  } catch {
    return null
  }
}

async function idbSaveDraft(draft: AutoDraftPayload): Promise<void> {
  try {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_DRAFT, 'readwrite')
      tx.objectStore(STORE_DRAFT).put({ key: 'latest', ...draft })
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } catch {
    // ignore
  }
}

async function idbLoadDraft(): Promise<AutoDraftPayload | null> {
  try {
    const db = await openDb()
    return await new Promise<AutoDraftPayload | null>((resolve, reject) => {
      const tx = db.transaction(STORE_DRAFT, 'readonly')
      const req = tx.objectStore(STORE_DRAFT).get('latest')
      req.onsuccess = () => {
        const res = req.result as (AutoDraftPayload & { key?: string }) | undefined
        if (!res?.config) resolve(null)
        else
          resolve({
            config: normalizeLoadedConfig(res.config),
            camera: res.camera ?? null,
            updatedAt: res.updatedAt || 0
          })
      }
      req.onerror = () => reject(req.error)
    })
  } catch {
    return null
  }
}

// ================= 对外统一双层存储 API（本地硬盘优先 + IndexedDB 兜底） =================

export async function listSavedSchemes(): Promise<SavedSignageSchemeMeta[]> {
  const merged = new Map<string, SavedSignageSchemeMeta>()

  // 1. 本地硬盘方案（public/saved-schemes/*.json）
  try {
    const res = await fetch('/api/schemes/list')
    if (res.ok) {
      const data = (await res.json()) as { ok: boolean; schemes?: SavedSignageSchemeMeta[] }
      if (data.ok && Array.isArray(data.schemes)) {
        for (const item of data.schemes) {
          merged.set(item.id, item)
        }
      }
    }
  } catch {
    // 静态构建环境走 IndexedDB
  }

  // 2. 合并 IndexedDB 中的方案
  const localItems = await idbListSchemes()
  for (const item of localItems) {
    const prev = merged.get(item.id)
    if (!prev || item.updatedAt > prev.updatedAt) {
      merged.set(item.id, {
        id: item.id,
        name: item.name,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
        thumbnailDataUrl: item.thumbnailDataUrl,
        sourceMode: item.sourceMode,
        sceneLabel: item.sceneLabel,
        craftLabel: item.craftLabel,
        brandLabel: item.brandLabel
      })
    }
  }

  return Array.from(merged.values()).sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function loadSavedScheme(id: string): Promise<SavedSignageScheme | null> {
  // 优先读本地硬盘最新版本
  try {
    const res = await fetch(`/api/schemes/get?id=${encodeURIComponent(id)}`)
    if (res.ok) {
      const data = (await res.json()) as { ok: boolean; scheme?: SavedSignageScheme }
      if (data.ok && data.scheme) {
        return {
          ...data.scheme,
          config: normalizeLoadedConfig(data.scheme.config)
        }
      }
    }
  } catch {
    // fallback to IDB
  }

  const local = await idbGetScheme(id)
  if (!local) return null
  return {
    ...local,
    config: normalizeLoadedConfig(local.config)
  }
}

export async function saveSignageScheme(scheme: SavedSignageScheme): Promise<void> {
  await idbPutScheme(scheme)
  try {
    await fetch('/api/schemes/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(scheme)
    })
  } catch {
    // 静态预览环境仅保 IndexedDB
  }
}

export async function deleteSavedScheme(id: string): Promise<void> {
  await idbDeleteScheme(id)
  try {
    await fetch('/api/schemes/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    })
  } catch {
    // ignore
  }
}

export async function saveAutoDraft(
  config: SignageConfig,
  camera: SavedCameraPose | null
): Promise<void> {
  const payload: AutoDraftPayload = {
    config,
    camera,
    updatedAt: Date.now()
  }
  await idbSaveDraft(payload)
  try {
    await fetch('/api/schemes/draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
  } catch {
    // ignore
  }
}

export async function loadAutoDraft(): Promise<AutoDraftPayload | null> {
  const [diskDraft, idbDraft] = await Promise.all([
    (async (): Promise<AutoDraftPayload | null> => {
      try {
        const res = await fetch('/api/schemes/draft')
        if (!res.ok) return null
        const data = (await res.json()) as { ok: boolean; draft?: AutoDraftPayload | null }
        if (data.ok && data.draft?.config) {
          return {
            config: normalizeLoadedConfig(data.draft.config),
            camera: data.draft.camera ?? null,
            updatedAt: data.draft.updatedAt || 0
          }
        }
      } catch {
        // ignore
      }
      return null
    })(),
    idbLoadDraft()
  ])

  if (diskDraft && idbDraft) {
    return diskDraft.updatedAt >= idbDraft.updatedAt ? diskDraft : idbDraft
  }
  return diskDraft || idbDraft || null
}

export function exportSchemeToJsonFile(scheme: SavedSignageScheme): void {
  const blob = new Blob([JSON.stringify(scheme, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const safeName = (scheme.name || 'signage-scheme').replace(/[\\/:*?"<>|]/g, '_')
  a.href = url
  a.download = `${safeName}.signage.json`
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function parseImportedSchemeFile(file: File): Promise<SavedSignageScheme> {
  const text = await file.text()
  const parsed = JSON.parse(text) as Partial<SavedSignageScheme>
  if (!parsed || typeof parsed !== 'object' || !parsed.config) {
    throw new Error('无效的方案工程文件，请选择由 SIGNAGE 3D 导出的 .json 方案文件')
  }
  const config = normalizeLoadedConfig(parsed.config)
  const labels = buildSchemeSummaryLabels(config)
  const now = Date.now()
  return {
    id: `import-${now.toString(36)}`,
    name: parsed.name || file.name.replace(/(\.signage)?\.json$/i, '') || '导入方案',
    createdAt: parsed.createdAt || now,
    updatedAt: now,
    thumbnailDataUrl: parsed.thumbnailDataUrl ?? null,
    sourceMode: config.sourceMode,
    sceneLabel: parsed.sceneLabel || labels.sceneLabel,
    craftLabel: parsed.craftLabel || labels.craftLabel,
    brandLabel: parsed.brandLabel || labels.brandLabel,
    config,
    camera: parsed.camera ?? null
  }
}
