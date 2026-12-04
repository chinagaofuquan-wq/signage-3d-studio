export type AiProviderType = 'gemini' | 'openai-compatible' | 'sd-webui'

export type BananaImageSize = '1K' | '2K' | '4K'

export interface BananaModelOption {
  id: string
  label: string
  badge: string
  desc: string
}

export const NANO_BANANA_MODELS: BananaModelOption[] = [
  {
    id: 'gemini-nano-banana-2.1',
    label: 'Nano Banana 2.1',
    badge: '主力推荐',
    desc: '最新主力香蕉模型，中文文字与多角度一致性极佳，支持 1K/2K/4K'
  },
  {
    id: 'gemini-3-pro-image',
    label: 'Nano Banana Pro',
    badge: '旗舰精渲',
    desc: '带深度思考推理，复杂光影与高保真招牌文字表现最佳'
  },
  {
    id: 'gemini-3.1-flash-image',
    label: 'Nano Banana 2',
    badge: '高速 4K',
    desc: '高效率商业出图模型，支持多参考图一致性'
  },
  {
    id: 'gemini-3.1-flash-lite-image',
    label: 'Nano Banana 2 Lite',
    badge: '极速轻量',
    desc: '出图最快成本最低，适合快速方案草稿对比'
  }
]

export interface AiProviderSettings {
  provider: AiProviderType
  apiKey: string
  baseUrl: string
  model: string
  imageSize: BananaImageSize
  denoisingStrength: number
}

const STORAGE_KEY = 'signage3d_ai_provider_settings_v2'

export const DEFAULT_PROVIDER_SETTINGS: Record<AiProviderType, AiProviderSettings> = {
  gemini: {
    provider: 'gemini',
    apiKey: '',
    baseUrl: 'https://generativelanguage.googleapis.com',
    model: 'gemini-nano-banana-2.1',
    imageSize: '2K',
    denoisingStrength: 0.45
  },
  'openai-compatible': {
    provider: 'openai-compatible',
    apiKey: '',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-image-1',
    imageSize: '2K',
    denoisingStrength: 0.45
  },
  'sd-webui': {
    provider: 'sd-webui',
    apiKey: '',
    baseUrl: 'http://127.0.0.1:7860',
    model: 'sdxl / flux (当前加载模型)',
    imageSize: '2K',
    denoisingStrength: 0.42
  }
}

export function loadAiProviderSettings(): AiProviderSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AiProviderSettings>
      const provider: AiProviderType =
        parsed.provider && parsed.provider in DEFAULT_PROVIDER_SETTINGS
          ? parsed.provider
          : 'gemini'
      return {
        ...DEFAULT_PROVIDER_SETTINGS[provider],
        ...parsed,
        provider
      }
    }
  } catch {
    // 忽略存储读取异常
  }
  return { ...DEFAULT_PROVIDER_SETTINGS.gemini }
}

export function saveAiProviderSettings(settings: AiProviderSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // 忽略存储写入异常
  }
}

export interface AiRenderRequest {
  settings: AiProviderSettings
  sourceImageDataUrl: string
  prompt: string
  negativePrompt: string
}

export interface AiRenderResponse {
  imageDataUrl: string
  providerLabel: string
  elapsedMs: number
}

export async function executeAiPhotorealisticRender(
  req: AiRenderRequest
): Promise<AiRenderResponse> {
  const start = performance.now()
  const { settings } = req

  if (settings.provider === 'gemini') {
    const imageDataUrl = await renderWithNanoBanana(req)
    const matched = NANO_BANANA_MODELS.find((m) => m.id === settings.model)
    return {
      imageDataUrl,
      providerLabel: `${matched ? matched.label : settings.model} (${settings.imageSize})`,
      elapsedMs: Math.round(performance.now() - start)
    }
  }

  if (settings.provider === 'openai-compatible') {
    const imageDataUrl = await renderWithOpenAICompatible(req)
    return {
      imageDataUrl,
      providerLabel: `OpenAI 兼容 (${settings.model})`,
      elapsedMs: Math.round(performance.now() - start)
    }
  }

  const imageDataUrl = await renderWithSdWebUI(req)
  return {
    imageDataUrl,
    providerLabel: '本地 SD WebUI (img2img)',
    elapsedMs: Math.round(performance.now() - start)
  }
}

/**
 * 调用 Google 官方 Nano Banana 香蕉模型（优先使用最新 Interactions API，若代理仅支持 generateContent 则自动回退）
 */
async function renderWithNanoBanana(req: AiRenderRequest): Promise<string> {
  const { apiKey, baseUrl, model, imageSize } = req.settings
  if (!apiKey.trim()) {
    throw new Error('请先填写 Gemini API Key（密钥仅保存在当前浏览器本地）')
  }

  const cleanBase = baseUrl.replace(/\/+$/, '')
  const modelId = model.trim() || 'gemini-nano-banana-2.1'
  const mimeMatch = req.sourceImageDataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/)
  const mimeType = mimeMatch?.[1] ?? 'image/jpeg'
  const base64Data = mimeMatch?.[2] ?? req.sourceImageDataUrl.split(',')[1]
  const fullPrompt = `${req.prompt}\n\nAvoid: ${req.negativePrompt}`

  // 1. 优先调用官方现代 Interactions API (/v1beta/interactions)
  const interactionsUrl = `${cleanBase}/v1beta/interactions`
  const interactionsRes = await fetch(interactionsUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey.trim(),
      'Api-Revision': '2026-05-20'
    },
    body: JSON.stringify({
      model: modelId,
      input: [
        { type: 'text', text: fullPrompt },
        {
          type: 'image',
          mime_type: mimeType,
          data: base64Data
        }
      ],
      response_format: {
        type: 'image',
        aspect_ratio: '16:9',
        image_size: imageSize || '2K'
      }
    })
  })

  if (interactionsRes.ok) {
    const json = await interactionsRes.json()
    const directImg = json?.output_image
    if (directImg?.data) {
      const outMime = directImg.mime_type ?? directImg.mimeType ?? 'image/png'
      return `data:${outMime};base64,${directImg.data}`
    }
    const outputs = json?.outputs ?? []
    for (const item of outputs) {
      if (item?.type === 'image' && item?.data) {
        const outMime = item.mime_type ?? item.mimeType ?? 'image/png'
        return `data:${outMime};base64,${item.data}`
      }
    }
  }

  // 2. 若用户使用的第三方中转站暂未支持 interactions (404/405)，自动回退至 generateContent
  if (interactionsRes.status === 404 || interactionsRes.status === 405) {
    const fallbackUrl = `${cleanBase}/v1beta/models/${encodeURIComponent(
      modelId
    )}:generateContent?key=${encodeURIComponent(apiKey.trim())}`
    const fallbackRes = await fetch(fallbackUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { inline_data: { mime_type: mimeType, data: base64Data } },
              { text: fullPrompt }
            ]
          }
        ],
        generationConfig: {
          responseModalities: ['IMAGE', 'TEXT']
        }
      })
    })
    if (!fallbackRes.ok) {
      const errText = await fallbackRes.text()
      throw new Error(`香蕉模型接口返回 HTTP ${fallbackRes.status}：${errText.slice(0, 220)}`)
    }
    const json = await fallbackRes.json()
    const parts = json?.candidates?.[0]?.content?.parts ?? []
    for (const part of parts) {
      const inline = part.inlineData ?? part.inline_data
      if (inline?.data) {
        const outMime = inline.mimeType ?? inline.mime_type ?? 'image/png'
        return `data:${outMime};base64,${inline.data}`
      }
    }
    throw new Error('接口已响应但未返回图像数据，请检查所选香蕉模型权限。')
  }

  const errText = await interactionsRes.text()
  throw new Error(`香蕉模型接口返回 HTTP ${interactionsRes.status}：${errText.slice(0, 220)}`)
}

async function renderWithOpenAICompatible(req: AiRenderRequest): Promise<string> {
  const { apiKey, baseUrl, model } = req.settings
  if (!apiKey.trim()) {
    throw new Error('请先填写 OpenAI 兼容接口的 API Key')
  }

  const cleanBase = baseUrl.replace(/\/+$/, '')
  const endpoint = `${cleanBase}/images/edits`

  const blob = await (await fetch(req.sourceImageDataUrl)).blob()
  const form = new FormData()
  form.append('model', model.trim() || 'gpt-image-1')
  form.append('prompt', req.prompt)
  form.append('image', blob, 'signage-3d-base.jpg')
  form.append('response_format', 'b64_json')

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey.trim()}`
    },
    body: form
  })

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`图像编辑接口返回 HTTP ${res.status}：${errText.slice(0, 220)}`)
  }

  const json = await res.json()
  const first = json?.data?.[0]
  if (first?.b64_json) {
    return `data:image/png;base64,${first.b64_json}`
  }
  if (first?.url) {
    return first.url
  }

  throw new Error('接口未返回有效图片字段（b64_json 或 url）。')
}

async function renderWithSdWebUI(req: AiRenderRequest): Promise<string> {
  const cleanBase = req.settings.baseUrl.replace(/\/+$/, '')
  const endpoint = `${cleanBase}/sdapi/v1/img2img`

  const body = {
    init_images: [req.sourceImageDataUrl],
    prompt: req.prompt,
    negative_prompt: req.negativePrompt,
    denoising_strength: req.settings.denoisingStrength,
    steps: 28,
    cfg_scale: 6.5,
    width: 1280,
    height: 720
  }

  let res: Response
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
  } catch {
    throw new Error(
      `无法连接到本地 WebUI (${endpoint})，请确认已启动并添加 --api --cors-allow-origins=* 参数。`
    )
  }

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`本地 SD WebUI 返回 HTTP ${res.status}：${errText.slice(0, 200)}`)
  }

  const json = await res.json()
  const img = json?.images?.[0]
  if (img) {
    return img.startsWith('data:') ? img : `data:image/png;base64,${img}`
  }
  throw new Error('本地 SD WebUI 未返回重绘图像。')
}
