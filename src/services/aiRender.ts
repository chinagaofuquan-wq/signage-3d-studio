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
    desc: '最新 GA 主力香蕉模型，中文文字与多角度一致性极佳，支持 1K/2K/4K'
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
  /** 本地 HTTP 代理地址（可选，如 http://127.0.0.1:7890；留空时自动识别系统代理） */
  proxyUrl?: string
}

const STORAGE_KEY = 'signage3d_ai_provider_settings_v2'

export const DEFAULT_PROVIDER_SETTINGS: Record<AiProviderType, AiProviderSettings> = {
  gemini: {
    provider: 'gemini',
    apiKey: '',
    baseUrl: 'https://generativelanguage.googleapis.com',
    model: 'gemini-nano-banana-2.1',
    imageSize: '2K',
    denoisingStrength: 0.45,
    proxyUrl: ''
  },
  'openai-compatible': {
    provider: 'openai-compatible',
    apiKey: '',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-image-1',
    imageSize: '2K',
    denoisingStrength: 0.45,
    proxyUrl: ''
  },
  'sd-webui': {
    provider: 'sd-webui',
    apiKey: '',
    baseUrl: 'http://127.0.0.1:7860',
    model: 'sdxl / flux (当前加载模型)',
    imageSize: '2K',
    denoisingStrength: 0.42,
    proxyUrl: ''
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

interface UpstreamHttpResult {
  ok: boolean
  status: number
  text: string
  viaProxyServer: boolean
}

function normalizeGeminiBaseUrl(raw: string): string {
  return (raw.trim() || 'https://generativelanguage.googleapis.com')
    .replace(/\/+$/, '')
    .replace(/\/v1beta$/i, '')
    .replace(/\/v1$/i, '')
}

function normalizeOpenAIBaseUrl(raw: string): string {
  const cleaned = (raw.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '')
  return /\/v\d+$/i.test(cleaned) ? cleaned : `${cleaned}/v1`
}

/**
 * 优先走本地 Vite `/api/ai-proxy` 服务端转发（彻底绕过浏览器 CORS 预检并自动走系统代理）；
 * 若处于纯静态站点或浏览器独立代理环境，则自动平滑降级为浏览器无预检头直连。
 */
async function smartPostJson(opts: {
  targetUrl: string
  browserSafeUrl?: string
  headers: Record<string, string>
  browserSafeHeaders?: Record<string, string>
  body: unknown
  proxyUrl?: string
}): Promise<UpstreamHttpResult> {
  let proxyErrDetail = ''
  try {
    const proxyRes = await fetch('/api/ai-proxy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetUrl: opts.targetUrl,
        method: 'POST',
        headers: opts.headers,
        body: opts.body,
        proxyUrl: opts.proxyUrl?.trim() || undefined
      })
    })
    if (proxyRes.ok) {
      const data = (await proxyRes.json()) as {
        ok?: boolean
        status?: number
        text?: string
        networkError?: boolean
        error?: string
      }
      if (data.ok && typeof data.status === 'number') {
        return {
          ok: data.status >= 200 && data.status < 300,
          status: data.status,
          text: data.text ?? '',
          viaProxyServer: true
        }
      }
      if (data.error) {
        proxyErrDetail = data.error
      }
    }
  } catch {
    // 静态部署环境（无 /api/ai-proxy）自动进入浏览器直连
  }

  // 降级：浏览器原生 CORS 安全请求（不附加自定义预检头）
  try {
    const directRes = await fetch(opts.browserSafeUrl || opts.targetUrl, {
      method: 'POST',
      headers: opts.browserSafeHeaders ?? { 'Content-Type': 'application/json' },
      body: JSON.stringify(opts.body)
    })
    const text = await directRes.text()
    return {
      ok: directRes.ok,
      status: directRes.status,
      text,
      viaProxyServer: false
    }
  } catch (err) {
    const host = (() => {
      try {
        return new URL(opts.targetUrl).hostname
      } catch {
        return opts.targetUrl
      }
    })()
    const detail = proxyErrDetail ? `（${proxyErrDetail}）` : ''
    if (host.includes('googleapis.com')) {
      throw new Error(
        `无法连接到 Google 官方接口 ${host}${detail}。国内网络若使用 Clash / v2rayN 等软件，请开启「系统代理」或「TUN 模式」，或在下方「本地代理端口」填写如 http://127.0.0.1:7890 后重试。`
      )
    }
    throw new Error(
      `网络请求失败（无法连接 ${host}${detail}）：${err instanceof Error ? err.message : 'Failed to fetch'}`
    )
  }
}

function extractImageFromInteractionsJson(json: Record<string, unknown>): string | null {
  const directImg = json?.output_image as { data?: string; mime_type?: string; mimeType?: string } | undefined
  if (directImg?.data) {
    const outMime = directImg.mime_type ?? directImg.mimeType ?? 'image/png'
    return `data:${outMime};base64,${directImg.data}`
  }

  const outputs = (json?.outputs as Array<Record<string, unknown>> | undefined) ?? []
  for (const item of outputs) {
    if (item?.type === 'image' && typeof item?.data === 'string') {
      const outMime = (item.mime_type as string) ?? (item.mimeType as string) ?? 'image/png'
      return `data:${outMime};base64,${item.data}`
    }
  }

  // 兼容 steps[].model_output.content[] 新版步骤结构
  const steps = (json?.steps as Array<Record<string, unknown>> | undefined) ?? []
  for (let i = steps.length - 1; i >= 0; i--) {
    const mo = steps[i]?.model_output as { content?: Array<Record<string, unknown>> } | undefined
    const contents = mo?.content ?? []
    for (let j = contents.length - 1; j >= 0; j--) {
      const part = contents[j]
      if (part?.type === 'image' && typeof part?.data === 'string') {
        const outMime = (part.mime_type as string) ?? (part.mimeType as string) ?? 'image/png'
        return `data:${outMime};base64,${part.data}`
      }
    }
  }
  return null
}

function extractImageFromGenerateContentJson(json: Record<string, unknown>): string | null {
  const candidates = (json?.candidates as Array<Record<string, unknown>> | undefined) ?? []
  for (const cand of candidates) {
    const content = cand?.content as { parts?: Array<Record<string, unknown>> } | undefined
    const parts = content?.parts ?? []
    for (const part of parts) {
      const inline = (part?.inlineData ?? part?.inline_data) as
        | { data?: string; mimeType?: string; mime_type?: string }
        | undefined
      if (inline?.data) {
        const outMime = inline.mimeType ?? inline.mime_type ?? 'image/png'
        return `data:${outMime};base64,${inline.data}`
      }
    }
  }
  return null
}

function formatReadableUpstreamError(status: number, rawText: string, modelId: string): string {
  let msg = rawText.slice(0, 240)
  try {
    const parsed = JSON.parse(rawText) as { error?: { message?: string; status?: string } }
    if (parsed?.error?.message) {
      msg = parsed.error.message
    }
  } catch {
    // keep raw slice
  }
  if (status === 400 && /API key not valid/i.test(msg)) {
    return 'API Key 无效，请检查是否完整复制了 Google AI Studio 的密钥（通常以 AIzaSy 开头）。'
  }
  if (status === 429) {
    return `当前 API Key 触发速率或额度限制（HTTP 429）：${msg}`
  }
  if (status === 403) {
    return `当前 API Key 无权访问模型 ${modelId}（HTTP 403）：${msg}`
  }
  if (status === 404) {
    return `未找到模型「${modelId}」（HTTP 404），可尝试切换为 Nano Banana Pro 或 Nano Banana 2：${msg}`
  }
  return `香蕉模型接口返回 HTTP ${status}：${msg}`
}

/**
 * 调用 Google 官方 Nano Banana 香蕉模型：
 * 1. 优先通过同源代理调用最新官方 Interactions API (/v1beta/interactions)
 * 2. 若目标环境/中转站不支持 Interactions 或处于纯浏览器 CORS 模式，自动无缝回退至标准 generateContent
 */
async function renderWithNanoBanana(req: AiRenderRequest): Promise<string> {
  const { apiKey, baseUrl, model, imageSize, proxyUrl } = req.settings
  const cleanKey = apiKey.trim()
  if (!cleanKey) {
    throw new Error('请先粘贴你的 Google AI Studio API Key（密钥仅保存在当前浏览器本地）')
  }

  const cleanBase = normalizeGeminiBaseUrl(baseUrl)
  if (cleanKey.startsWith('sk-') && cleanBase.includes('googleapis.com')) {
    throw new Error(
      '检测到你填写的是 sk- 开头的中转站密钥，请将「接口地址 Base URL」改为你的中转站地址，或复制 Google AI Studio 中 AIzaSy 开头的官方密钥。'
    )
  }

  const primaryModel = model.trim() || 'gemini-nano-banana-2.1'
  const mimeMatch = req.sourceImageDataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/)
  const mimeType = mimeMatch?.[1] ?? 'image/jpeg'
  const base64Data = mimeMatch?.[2] ?? req.sourceImageDataUrl.split(',')[1]
  const fullPrompt = `${req.prompt}\n\nAvoid: ${req.negativePrompt}`

  // 1. 优先调用官方 Interactions API（支持 gemini-nano-banana-2.1 / gemini-3-pro-image 等全部新一代香蕉模型）
  const interactionsBody = {
    model: primaryModel,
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
  }

  const interactionsUrl = `${cleanBase}/v1beta/interactions`
  const generateContentModels = Array.from(
    new Set([
      primaryModel,
      ...(primaryModel === 'gemini-3-pro-image' ? ['gemini-3-pro-image-preview'] : []),
      ...(primaryModel === 'gemini-3.1-flash-image' ? ['gemini-3.1-flash-image-preview'] : [])
    ])
  )

  let lastStatus = 0
  let lastText = ''

  // 先走本地同源代理调用官方 Interactions API（注意：浏览器直连时跳过带 Api-Revision 头的 Interactions，直接走 CORS 原生放行的 generateContent?key=...）
  try {
    const proxyCheck = await fetch('/api/ai-proxy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        targetUrl: interactionsUrl,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': cleanKey,
          'Api-Revision': '2026-05-20'
        },
        body: interactionsBody,
        proxyUrl: proxyUrl?.trim() || undefined
      })
    })

    if (proxyCheck.ok) {
      const proxyData = (await proxyCheck.json()) as {
        ok?: boolean
        status?: number
        text?: string
        networkError?: boolean
      }
      if (proxyData.ok && typeof proxyData.status === 'number') {
        lastStatus = proxyData.status
        lastText = proxyData.text ?? ''
        if (proxyData.status >= 200 && proxyData.status < 300) {
          const parsed = JSON.parse(lastText) as Record<string, unknown>
          const img = extractImageFromInteractionsJson(parsed)
          if (img) return img
        }
        // 如果是明确的密钥错误或 429 配额错误，无需再重复请求回退端点，直接清晰报错
        if (proxyData.status === 401 || proxyData.status === 403 || proxyData.status === 429) {
          throw new Error(formatReadableUpstreamError(proxyData.status, lastText, primaryModel))
        }
      }
    }
  } catch (err) {
    // 如果上一步是我们主动抛出的明确鉴权/限流错误，直接上抛
    if (err instanceof Error && /HTTP (401|403|429)|API Key/.test(err.message)) {
      throw err
    }
  }

  // 2. 自动无缝回退至标准 generateContent 端点（同时支持本地服务端代理 & 浏览器原生无预检头 CORS 直连！）
  for (const candidateModel of generateContentModels) {
    const targetUrl = `${cleanBase}/v1beta/models/${encodeURIComponent(candidateModel)}:generateContent`
    const browserSafeUrl = `${targetUrl}?key=${encodeURIComponent(cleanKey)}`
    const gcBody = {
      contents: [
        {
          parts: [
            { inline_data: { mime_type: mimeType, data: base64Data } },
            { text: fullPrompt }
          ]
        }
      ],
      generationConfig: {
        responseModalities: ['IMAGE', 'TEXT'],
        imageConfig: {
          aspectRatio: '16:9',
          imageSize: imageSize || '2K'
        }
      }
    }

    const res = await smartPostJson({
      targetUrl,
      browserSafeUrl,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': cleanKey
      },
      browserSafeHeaders: {
        'Content-Type': 'application/json'
      },
      body: gcBody,
      proxyUrl
    })

    lastStatus = res.status
    lastText = res.text

    if (res.ok) {
      const json = JSON.parse(res.text) as Record<string, unknown>
      const img = extractImageFromGenerateContentJson(json)
      if (img) return img
      throw new Error('香蕉模型接口已响应，但返回内容中未包含图像数据，请切换其他香蕉模型重试。')
    }

    // 若 400 提示不支持 imageConfig，自动去掉 imageConfig 重试一次兼容老网关
    if (res.status === 400 && /imageConfig|imageSize|Unknown name/i.test(res.text)) {
      const minimalRes = await smartPostJson({
        targetUrl,
        browserSafeUrl,
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': cleanKey
        },
        browserSafeHeaders: { 'Content-Type': 'application/json' },
        body: {
          contents: gcBody.contents,
          generationConfig: { responseModalities: ['IMAGE', 'TEXT'] }
        },
        proxyUrl
      })
      if (minimalRes.ok) {
        const json = JSON.parse(minimalRes.text) as Record<string, unknown>
        const img = extractImageFromGenerateContentJson(json)
        if (img) return img
      }
      lastStatus = minimalRes.status
      lastText = minimalRes.text
    }

    if (res.status !== 404) {
      break
    }
  }

  throw new Error(formatReadableUpstreamError(lastStatus || 500, lastText, primaryModel))
}

async function renderWithOpenAICompatible(req: AiRenderRequest): Promise<string> {
  const { apiKey, baseUrl, model, proxyUrl } = req.settings
  const cleanKey = apiKey.trim()
  if (!cleanKey) {
    throw new Error('请先填写 OpenAI 兼容接口的 API Key')
  }

  const cleanBase = normalizeOpenAIBaseUrl(baseUrl)
  const modelId = model.trim() || 'gpt-image-1'

  // 优先兼容主流中转站的 /v1/chat/completions 多模态生图或 /v1/images/edits
  const chatEndpoint = `${cleanBase}/chat/completions`
  const editsEndpoint = `${cleanBase}/images/edits`

  // 1. 先尝试标准 /images/edits（若浏览器直连受阻，自动回退至同源代理下的多模态 chat/completions）
  try {
    const blob = await (await fetch(req.sourceImageDataUrl)).blob()
    const form = new FormData()
    form.append('model', modelId)
    form.append('prompt', req.prompt)
    form.append('image', blob, 'signage-3d-base.jpg')
    form.append('response_format', 'b64_json')

    const res = await fetch(editsEndpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cleanKey}`
      },
      body: form
    })

    if (res.ok) {
      const json = (await res.json()) as { data?: Array<{ b64_json?: string; url?: string }> }
      const first = json?.data?.[0]
      if (first?.b64_json) return `data:image/png;base64,${first.b64_json}`
      if (first?.url) return first.url
    }
  } catch {
    // 浏览器跨域或中转站不支持 multipart edits 时，自动走服务端代理下的 chat/completions 图生图
  }

  const chatRes = await smartPostJson({
    targetUrl: chatEndpoint,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cleanKey}`
    },
    browserSafeHeaders: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cleanKey}`
    },
    body: {
      model: modelId,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: `${req.prompt}\n\nAvoid: ${req.negativePrompt}` },
            { type: 'image_url', image_url: { url: req.sourceImageDataUrl } }
          ]
        }
      ]
    },
    proxyUrl
  })

  if (!chatRes.ok) {
    throw new Error(`OpenAI 兼容接口返回 HTTP ${chatRes.status}：${chatRes.text.slice(0, 220)}`)
  }

  const chatJson = JSON.parse(chatRes.text) as {
    choices?: Array<{ message?: { content?: unknown } }>
  }
  const rawContent = chatJson?.choices?.[0]?.message?.content
  const textContent = typeof rawContent === 'string' ? rawContent : JSON.stringify(rawContent ?? '')

  const dataUrlMatch = textContent.match(/data:image\/[a-zA-Z0-9+.-]+;base64,[A-Za-z0-9+/=]+/)
  if (dataUrlMatch) return dataUrlMatch[0]

  const mdUrlMatch = textContent.match(/!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/)
  if (mdUrlMatch?.[1]) return mdUrlMatch[1]

  const plainUrlMatch = textContent.match(/https?:\/\/[^\s"'<>]+\.(?:png|jpg|jpeg|webp)(?:\?[^\s"'<>]*)?/i)
  if (plainUrlMatch) return plainUrlMatch[0]

  throw new Error('接口已响应但未解析到图片结果，请确认该模型支持图像生成。')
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

  const res = await smartPostJson({
    targetUrl: endpoint,
    headers: { 'Content-Type': 'application/json' },
    body
  })

  if (!res.ok) {
    throw new Error(`本地 SD WebUI 返回 HTTP ${res.status}：${res.text.slice(0, 200)}`)
  }

  const json = JSON.parse(res.text) as { images?: string[] }
  const img = json?.images?.[0]
  if (img) {
    return img.startsWith('data:') ? img : `data:image/png;base64,${img}`
  }
  throw new Error('本地 SD WebUI 未返回重绘图像。')
}
