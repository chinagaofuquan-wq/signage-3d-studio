import type { StreetScenePreset } from '../three/StreetSceneCatalog'

const DB_NAME = 'signage-3d-custom-streets-db'
const STORE_NAME = 'custom_streets'
const DB_VERSION = 1

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error || new Error('无法打开本地街景库数据库'))
  })
}

/**
 * 将高像素手机实拍图压缩至最大 1920px 高清 JPEG，确保本地门头库极速加载不卡顿
 */
export async function optimizePhotoForLibrary(dataUrl: string): Promise<{
  imageUrl: string
  aspectRatio: number
}> {
  if (!dataUrl.startsWith('data:image/')) {
    return { imageUrl: dataUrl, aspectRatio: 16 / 9 }
  }
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image()
    el.onload = () => resolve(el)
    el.onerror = () => reject(new Error('无法读取实拍门头照片'))
    el.src = dataUrl
  })
  const natW = img.naturalWidth || 1920
  const natH = img.naturalHeight || 1080
  const aspectRatio = Math.max(0.6, Math.min(2.6, natW / natH))
  const maxSide = 1920
  const scale = Math.min(1, maxSide / Math.max(natW, natH))
  const outW = Math.max(1, Math.round(natW * scale))
  const outH = Math.max(1, Math.round(natH * scale))

  const canvas = document.createElement('canvas')
  canvas.width = outW
  canvas.height = outH
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0, outW, outH)
  return {
    imageUrl: canvas.toDataURL('image/jpeg', 0.9),
    aspectRatio
  }
}

export async function listCustomStreetScenes(): Promise<StreetScenePreset[]> {
  try {
    const db = await openDb()
    return await new Promise<StreetScenePreset[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).getAll()
      req.onsuccess = () => {
        const list = (req.result as Array<StreetScenePreset & { savedAt?: number }>) || []
        list.sort((a, b) => (b.savedAt ?? 0) - (a.savedAt ?? 0))
        resolve(list)
      }
      req.onerror = () => reject(req.error)
    })
  } catch {
    return []
  }
}

export async function saveCustomStreetScene(
  preset: StreetScenePreset & { savedAt?: number }
): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put({ ...preset, savedAt: preset.savedAt ?? Date.now() })
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error || new Error('保存自定义街景失败'))
  })
}

export async function deleteCustomStreetScene(id: string): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error || new Error('删除自定义街景失败'))
  })
}
