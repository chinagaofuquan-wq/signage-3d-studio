import type { SignageConfig } from '../types/signage'
import { getStreetScenePresetById } from '../three/StreetSceneCatalog'
import { getSignageScenePresetById } from '../three/SignageSceneCatalog'
import { getSignageModelPresetById } from '../three/SignageModels'

export type AiPhotoStyle =
  | 'architectural-photo'
  | 'rainy-cinematic'
  | 'luxury-minimal'
  | 'vibrant-street'

export interface GeneratedPromptBundle {
  englishPrompt: string
  chinesePrompt: string
  negativePrompt: string
  summaryTags: string[]
}

export const AI_PHOTO_STYLES: Array<{
  id: AiPhotoStyle
  label: string
  desc: string
}> = [
  {
    id: 'architectural-photo',
    label: '商业建筑实拍',
    desc: '单反 35mm 移轴镜头，真实商业街区与自然玻璃倒影'
  },
  {
    id: 'rainy-cinematic',
    label: '雨后电影质感',
    desc: '微湿花岗岩地面倒映暖色招牌灯影，高级氛围感'
  },
  {
    id: 'luxury-minimal',
    label: '高奢极简画册',
    desc: '杂志级克制影调，突出拉丝金属倒角与细腻材质肌理'
  },
  {
    id: 'vibrant-street',
    label: '都市烟火街景',
    desc: '点缀柔和虚化行人、绿植与都市背景散景，更具生活气息'
  }
]

const CRAFT_EN: Record<SignageConfig['craft'], string> = {
  'back-lit':
    'halo-lit brushed metal channel letters mounted on stainless standoff pins, casting a soft realistic warm LED backlight glow across the wall behind each stroke',
  'front-lit':
    'trimless front-lit acrylic resin LED channel letters with crisp luminous faces and metallic side returns',
  'trim-lit':
    'classic stainless-steel trim-cap front-lit LED channel letters with a distinct brushed metal rim framing the evenly glowing acrylic face',
  'blister-lit':
    'vacuum-formed domed blister acrylic front-lit LED channel letters with glossy pillowed 3D translucent faces and metallic side returns',
  'mini-lit':
    'precision CNC-carved acrylic mini illuminated letters glowing smoothly on both front bevels and back edges',
  neon: 'custom 3D flexible LED neon sign mounted on a clear acrylic backboard with brushed stainless standoff bolts and vivid luminous glow tubes',
  'pvc-letter':
    'CNC-routed matte PVC chevron board 3D dimensional letters with clean crisp flat edges and non-illuminated satin finish',
  'crystal-letter':
    'laser-cut crystal acrylic 3D letters featuring a thick transparent refractive clear acrylic base and a glossy colored acrylic top face (non-illuminated)',
  'metal-solid':
    'precision fabricated solid brushed metal 3D dimensional letters with sharp beveled edges and subtle architectural spotlight highlights (non-illuminated)'
}

const CRAFT_ZH: Record<SignageConfig['craft'], string> = {
  'back-lit': '精品不锈钢背发光立体字（带金属离墙支脚螺柱，字后向墙面投射细腻柔和的背打光晕）',
  'front-lit': '高端正面无边树脂发光字（正面均匀通透发光，侧面精密金属围边）',
  'trim-lit': '经典不锈钢包边发光字（外圈清晰金属包边，内嵌均匀透光亚克力正面发光）',
  'blister-lit': '立体鼓面吸塑发光字（高鼓面圆润透光吸塑亚克力面壳，饱满立体发光效果）',
  'mini-lit': '斜边精雕亚克力迷你双面发光字（正面与背面双面柔和出光）',
  neon: '高透亚克力背板立体柔性霓虹灯牌（四角不锈钢广告钉固定，高饱和发光灯管）',
  'pvc-letter': '精密雕刻 PVC 雪弗板立体字（哑光洁净质感，直边切割，不发光）',
  'crystal-letter': '高透有机玻璃水晶字（底层透明折射水晶底 + 顶层高光彩色亚克力贴面，不发光）',
  'metal-solid': '精工实心拉丝金属立体字（不发光，凸显倒角金属光泽与顶射灯光影）'
}

const FINISH_EN: Record<SignageConfig['shellFinish'], string> = {
  'brushed-gold': 'champagne brushed gold stainless steel',
  'brushed-steel': 'satin brushed silver stainless steel',
  'black-titanium': 'dark brushed black-titanium stainless steel',
  'rose-gold': 'brushed rose-gold titanium metal',
  'matte-white': 'matte powder-coated architectural white metal',
  'matte-black': 'matte anodized black aluminum'
}

const FINISH_ZH: Record<SignageConfig['shellFinish'], string> = {
  'brushed-gold': '拉丝香槟金不锈钢',
  'brushed-steel': '拉丝银色不锈钢',
  'black-titanium': '拉丝黑钛不锈钢',
  'rose-gold': '拉丝玫瑰金金属',
  'matte-white': '哑光烤漆白金属',
  'matte-black': '工业哑光黑烤漆'
}

const WALL_EN: Record<SignageConfig['wallMaterial'], string> = {
  'dark-slate': 'large-format matte dark charcoal natural slate stone cladding panels with recessed joints',
  'brushed-black-alu': 'architectural brushed black anodized aluminum composite fascia panels',
  'warm-marble': 'polished warm Calacatta white marble stone wall with delicate natural veining',
  'wood-slat': 'architectural vertical American walnut timber slat wall cladding',
  concrete: 'smooth architectural fair-faced poured concrete panels with subtle tie-rod holes'
}

const WALL_ZH: Record<SignageConfig['wallMaterial'], string> = {
  'dark-slate': '干挂深灰天然岩板大板（带真实凹槽胶缝）',
  'brushed-black-alu': '拉丝黑钛铝塑板幕墙',
  'warm-marble': '卡拉卡塔暖白天然大理石墙面',
  'wood-slat': '胡桃木立体实木格栅背景墙',
  concrete: '建筑清水混凝土板墙面'
}

const STOREFRONT_STYLE_EN: Record<SignageConfig['storefrontStyle'], string> = {
  cafe: 'upscale contemporary specialty coffee & bakery storefront facade with floor-to-ceiling low-iron glass shopfront windows showing a cozy warmly lit cafe interior with walnut wood slats, glowing shelving, marble coffee bar, espresso machine and brass pendant lamps, potted olive trees in concrete planters',
  'chinese-dining':
    'modern neo-Chinese fine dining restaurant and tea house storefront facade featuring dark tiled sloped eaves, carved dark timber lattice screens, glowing warm red silk palace lanterns hanging beneath the eave, stone column plinths, bamboo planters, and warmly lit timber dining booths inside',
  'tea-beverage':
    'trendy artisan milk-tea and dessert shop storefront featuring a cheerful cream-and-peach striped fabric awning, dedicated street-facing takeaway pick-up counter window with bar stools, bright creamy pastel interior bar with glowing menu lightboxes',
  'fashion-boutique':
    'high-end luxury fashion boutique and concept store facade with brushed champagne-gold full-height window frames, museum-grade sculptural display podiums with mannequins illuminated by crisp track spotlights, minimalist garment racks and travertine stone interior',
  'bar-nightlife':
    'stylish urban cocktail bar and livehouse storefront featuring dark industrial architectural cladding, subtle magenta and cyan architectural neon accent strips, sleek stanchion velvet barrier posts, and a dramatic glowing backlit spirits bottle wall visible inside',
  'tech-retail':
    'futuristic minimalist flagship tech & EV showroom storefront with brushed silver aluminum cladding, crisp continuous ice-blue recessed architectural LED light channels, ultra-clear frameless glass revealing a glowing stretched luminous ceiling and clean wooden product experience tables',
  'beauty-clinic':
    'pristine modern aesthetic skincare clinic and boutique pharmacy facade with clean architectural light stone cladding, subtle emerald-mint architectural light accent line, bright 6000K spotless reception desk and neatly backlit product shelves inside',
  'convenience-mart':
    'authentic bustling 24-hour neighborhood convenience store and supermarket storefront featuring signature tri-color illuminated horizontal fascia stripes, wide automatic glass sliding doors, bright evenly lit interior aisles stocked with colorful retail shelves'
}

const STOREFRONT_STYLE_ZH: Record<SignageConfig['storefrontStyle'], string> = {
  cafe: '高端现代精品咖啡烘焙店门头，落地超白玻璃透出暖光胡桃木格栅、大理石咖啡吧台、意式咖啡机与黄铜吊灯，门口水泥花箱橄榄树',
  'chinese-dining': '新中式高端餐饮茶楼门头，黛瓦坡面飞檐挑檐、深木花格窗棂、门檐下悬挂发光暖红宫灯灯笼、石柱础与雅致实木卡座内景',
  'tea-beverage': '网红新茶饮甜品店门头，奶油与蜜桃色条纹倾斜遮阳雨棚、外带取餐窗口与高脚吧椅、明亮奶油色吧台及后墙发光菜单灯箱',
  'fashion-boutique': '高端服装轻奢买手店门头，香槟金通顶极简玻璃橱窗框、高定雕塑展台人体模特与顶置轨道射灯、香槟金龙门挂衣架与洞石内景',
  'bar-nightlife': '潮流酒吧夜店门头，工业风暗黑建筑立面、门框双色霓虹装饰灯管、门口金属围栏，透出炫酷霓虹背光调酒酒墙与暗调吧台',
  'tech-retail': '数码科技与新能源汽车旗舰展厅门头，极简银铝立面配贯穿式冰蓝灯槽、无框大落地幕墙透出大面积发光软膜天花与木质体验长桌',
  'beauty-clinic': '医美护肤及连锁药房门头，洁净浅白石材立面与翡翠绿柔光灯带，透出 6000K 通透明亮导诊前台与整齐背光陈列柜',
  'convenience-mart': '24H 社区便利商超门头，标志性三色发光横向楣板条、敞亮自动感应玻璃门与通明整齐的多排超市货架商品'
}

const SCENE_EN: Record<SignageConfig['sceneType'], string> = {
  storefront:
    'upscale contemporary boutique storefront facade with floor-to-ceiling low-iron glass shopfront windows showing a cozy warmly lit cafe interior with wooden shelving, marble coffee bar, espresso machine and glowing brass pendant lamps, architectural cantilevered downlights on the fascia, lush potted olive trees in concrete planters, granite sidewalk',
  lobby:
    'luxury Grade-A corporate office building main lobby reception feature wall with recessed architectural cove lighting, minimalist stone reception desk, polished terrazzo marble floor with crisp reflections, indoor architectural greenery',
  outdoor:
    'modern commercial plaza entrance landmark with architectural granite paving, illuminated low landscape bollards, manicured planters, and distant metropolitan glass skyscrapers skyline',
  'photo-scene':
    'the exact real-world photographed storefront facade and architectural surroundings from the reference image, seamlessly integrating the 3D illuminated signage onto the real wall with authentic physical shadows, reflections, and ambient color spill'
}

const SCENE_ZH: Record<SignageConfig['sceneType'], string> = {
  storefront:
    '高端现代临街精品商铺门头，落地超白玻璃橱窗透出温暖的精品咖啡馆实景内景（木质陈列架、大理石吧台、意式咖啡机、暖光黄铜吊灯），门头顶部悬臂射灯洗墙，水泥花箱橄榄树盆栽与花岗岩人行道',
  lobby:
    '甲级写字楼高端大堂前台形象背景墙，内嵌隐藏洗墙灯槽，极简石材接待台，微反光抛光水磨石地面与室内绿植',
  outdoor:
    '现代商业综合体/科创园区户外广场入口，花岗岩石材台阶铺装、景观发光地灯柱、绿化花箱与远景都市摩天楼天际线',
  'photo-scene':
    '严格保留参考底图中的客户真实实拍建筑与门头环境，将 3D 立体发光标识以真实物理阴影、墙面溢光与透视完美融合安装在实拍墙面上'
}

const TIME_EN: Record<SignageConfig['timeOfDay'], string> = {
  day: 'bright natural afternoon daylight with crisp soft architectural shadows and clean blue sky reflections on the glass',
  dusk: 'cinematic blue-hour twilight sky with warm amber sunset horizon glow balancing smoothly against the illuminated signage',
  night:
    'atmospheric urban night photography, deep navy night sky, rich architectural contrast where the illuminated signage and warm interior lighting become the visual centerpiece'
}

const TIME_ZH: Record<SignageConfig['timeOfDay'], string> = {
  day: '晴朗自然日间天光，柔和建筑阴影与玻璃上的自然天空倒影',
  dusk: '电影感蓝调黄昏时刻，天际暖橙余晖与初亮的暖色发光标识交相辉映',
  night: '深邃都市夜景商业实拍，浓郁明暗对比，发光标识与室内橱窗暖光成为视觉焦点'
}

const STYLE_EN: Record<AiPhotoStyle, string> = {
  'architectural-photo':
    'shot on Canon EOS R5 with 35mm tilt-shift architectural lens, f/5.6, crisp natural optical reflections, true-to-life materials, ArchDaily commercial photography style, ultra photorealistic 8k',
  'rainy-cinematic':
    'after-rain damp granite pavement mirroring warm golden signage reflections, subtle atmospheric mist, Sony A7R V cinematic commercial night photography, rich depth and micro-contrast, ultra photorealistic 8k',
  'luxury-minimal':
    'high-end architectural magazine editorial photography, refined restrained exposure, ultra-fine metallic brushed texture micro-detail, clean luxury retail aesthetic, photorealistic 8k',
  'vibrant-street':
    'authentic bustling upscale lifestyle district ambiance, subtle motion-blurred pedestrians in the foreground edge, realistic street trees and city bokeh lights in the glass reflection, photorealistic 8k'
}

const STYLE_ZH: Record<AiPhotoStyle, string> = {
  'architectural-photo': '佳能 35mm 移轴建筑镜头实拍，ArchDaily 商业摄影风格，真实光学玻璃倒影与材质肌理，8K 照片级写实',
  'rainy-cinematic': '雨后微湿花岗岩人行道倒映温暖灯光，电影级商业夜景摄影，高质感细腻暗部层次，8K 照片级写实',
  'luxury-minimal': '高端建筑设计杂志画册风格，克制高级影调，极致拉丝金属倒角与石材细节，8K 照片级写实',
  'vibrant-street': '真实高端商业街区氛围，前景边缘轻微动态虚化行人，玻璃映出街道树木与都市散景灯光，8K 照片级写实'
}

function describeLedColor(hex: string): { en: string; zh: string } {
  const c = hex.toLowerCase()
  if (c === '#ffd28a' || c === '#ffd480') return { en: '3000K warm golden-white', zh: '3000K 暖金白光' }
  if (c === '#f2f7ff' || c === '#ffffff') return { en: '6000K pure crisp daylight-white', zh: '6000K 纯净正白光' }
  if (c === '#7be3ff') return { en: 'cool ice-cyan blue', zh: '冰川科技蓝光' }
  if (c === '#ffae38') return { en: 'rich amber-gold', zh: '浓郁琥珀金光' }
  if (c === '#ff4fa3') return { en: 'vibrant cyberpunk magenta-pink', zh: '赛博霓虹玫红光' }
  if (c === '#47f5a3') return { en: 'emerald mint green', zh: '翡翠薄荷绿光' }
  return { en: `custom ${hex.toUpperCase()} colored`, zh: `自定义 ${hex.toUpperCase()} 色光` }
}

/**
 * 根据当前 3D 广告标识配置自动生成结构锁死的高精度 AI 实景渲染提示词（中英双语 + 负向提示词）
 */
export function generateAiRenderPrompts(
  config: SignageConfig,
  style: AiPhotoStyle
): GeneratedPromptBundle {
  const led = describeLedColor(config.ledColor)
  const isPylon = config.sourceMode === 'pylon'
  const mainLabel = config.mainText.trim() || 'SIGNAGE'
  const subLabel = config.subText.trim()

  const textLockEn =
    config.sourceMode === 'svg'
      ? `Preserve the exact 3D geometric logo silhouette and placement from the reference 3D render without distorting any shapes.`
      : config.sourceMode === 'image-3d'
        ? `Preserve the exact 3D extruded logo graphic, colors, contours, thickness, and placement from the reference 3D render without altering its brand identity.`
        : config.sourceMode === 'model'
          ? `Preserve the exact 3D signage sculpture shape, proportion, and placement from the reference 3D render.`
          : `Strictly preserve the exact camera angle, layout, and exact lettering from the reference 3D render: main 3D signage reading "${mainLabel}"${
              subLabel ? ` with smaller subtitle reading "${subLabel}" beneath it` : ''
            }. Keep every Chinese and English character stroke sharp, accurate, and completely unaltered.`

  const textLockZh =
    config.sourceMode === 'svg'
      ? '严格保持参考 3D 底图的构图透视及矢量 Logo 几何轮廓不变形。'
      : config.sourceMode === 'image-3d'
        ? '严格保留参考 3D 底图中由图片建模生成的立体 Logo 图形轮廓、正面色彩与安装位置不变形。'
        : config.sourceMode === 'model'
          ? '严格保持参考 3D 底图的构图透视与 3D 标识模型造型比例。'
          : `严格保留参考 3D 底图的机位视角、招牌排版及精确文字内容：主招牌 3D 立体字为「${mainLabel}」${
              subLabel ? `，下方英文副标为「${subLabel}」` : ''
            }，确保每个中英文笔画精准锐利、不错字不扭曲。`

  const carrierModel =
    config.sceneType === 'lobby' && config.signageModel && config.signageModel !== 'none'
      ? getSignageModelPresetById(config.signageModel)
      : null

  const signageDescEn = isPylon
    ? `A monumental freestanding modern architectural pylon wayfinding sign crafted in ${FINISH_EN[config.shellFinish]} with architectural metallic accents, glowing vertical LED light strips, and illuminated directory panels`
    : carrierModel
      ? `${carrierModel.promptEn}, fabricated in ${FINISH_EN[config.shellFinish]}`
      : `Custom ${CRAFT_EN[config.craft]} fabricated in ${FINISH_EN[config.shellFinish]} (${config.depthCm}cm letter depth, ${config.standoffCm}cm wall standoff)${
          config.includeSideLightbox && config.sceneType === 'storefront'
            ? ', paired with a round double-sided projecting illuminated blade lightbox sign on the left pillar'
            : ''
        }`

  const signageDescZh = isPylon
    ? `大型现代户外落地式精神堡垒与发光导视立牌，主体采用${FINISH_ZH[config.shellFinish]}配金属装饰翼板、贯穿式竖向 LED 灯槽及发光楼层导视面板`
    : carrierModel
      ? `${carrierModel.promptZh}，框架外壳采用${FINISH_ZH[config.shellFinish]}材质`
      : `定制${CRAFT_ZH[config.craft]}，壳体采用${FINISH_ZH[config.shellFinish]}材质（字壳厚 ${config.depthCm}cm，离墙支脚 ${config.standoffCm}cm）${
          config.includeSideLightbox && config.sceneType === 'storefront'
            ? '，左侧墙柱搭配圆形双面发光侧招灯箱'
            : ''
        }`

  const powerEn = config.powerOn
    ? `The LED signage is switched ON, emitting realistic ${led.en} illumination (hex ${config.ledColor}) with natural light falloff, subtle halation, and soft physical bounce light onto surrounding textures.`
    : `The LED signage is switched OFF, clearly showcasing the unlit brushed metal craftsmanship, beveled edges, and natural translucent acrylic surfaces.`

  const powerZh = config.powerOn
    ? `标识处于通电亮灯状态，发出真实的${led.zh}（${config.ledColor}），在周围墙面与金属倒角上产生自然的光线衰减与物理漫反射光晕。`
    : `标识处于断电关灯状态，清晰呈现拉丝金属字壳倒角与未通电亚克力本色质感。`

  const activeStreetScene =
    config.sceneType === 'photo-scene'
      ? getStreetScenePresetById(config.photoScene.streetSceneId)
      : undefined
  const activeSignageScene =
    config.sceneType === 'lobby'
      ? getSignageScenePresetById(config.photoScene.streetSceneId || config.signageSceneStyle)
      : undefined

  const wallEn =
    config.sceneType === 'storefront'
      ? `Mounted onto ${WALL_EN[config.wallMaterial]}.`
      : ''
  const wallZh =
    config.sceneType === 'storefront'
      ? `安装于${WALL_ZH[config.wallMaterial]}之上。`
      : ''

  const sceneDescEn =
    config.sceneType === 'storefront'
      ? STOREFRONT_STYLE_EN[config.storefrontStyle]
      : activeSignageScene
        ? `${activeSignageScene.promptEn}; strictly preserve the photographed signage carrier and architectural surroundings from the reference image while seamlessly blending the 3D signage shadows and light spill onto the mounting surface`
        : activeStreetScene
          ? `${activeStreetScene.promptEn}; strictly preserve the photographed storefront architecture and street elements from the reference image while seamlessly blending the 3D signage shadows and light spill onto the fascia`
          : config.sceneType === 'lobby'
            ? SCENE_EN['photo-scene']
            : SCENE_EN[config.sceneType]
  const sceneDescZh =
    config.sceneType === 'storefront'
      ? STOREFRONT_STYLE_ZH[config.storefrontStyle]
      : activeSignageScene
        ? `${activeSignageScene.promptZh}；严格保留参考底图中的真实标牌载体与周边实景，将 3D 发光标识阴影与背打溢光自然融于真实安装面之上`
        : activeStreetScene
          ? `${activeStreetScene.promptZh}；严格保留参考底图中的真实街景建筑与周边元素，将 3D 发光字阴影与背打溢光自然融于真实门头之上`
          : config.sceneType === 'lobby'
            ? SCENE_ZH['photo-scene']
            : SCENE_ZH[config.sceneType]

  const englishPrompt = [
    `Photorealistic commercial architectural photography transforming this 3D layout into a real-world photograph.`,
    textLockEn,
    `${signageDescEn}.`,
    wallEn,
    powerEn,
    `Environment: ${sceneDescEn}.`,
    `Lighting & atmosphere: ${TIME_EN[config.timeOfDay]}.`,
    `${STYLE_EN[style]}.`
  ]
    .filter(Boolean)
    .join(' ')

  const chinesePrompt = [
    `将参考 3D 构图重绘为商业建筑摄影级真实实景照片。`,
    textLockZh,
    `${signageDescZh}。`,
    wallZh,
    powerZh,
    `实景环境：${sceneDescZh}。`,
    `光影时段：${TIME_ZH[config.timeOfDay]}。`,
    `摄影风格：${STYLE_ZH[style]}。`
  ]
    .filter(Boolean)
    .join('\n')

  const negativePrompt =
    'garbled text, misspelled letters, distorted Chinese characters, extra random logos, watermark, low-poly 3D render look, plastic CGI look, cartoon, blurry, overexposed blown-out highlights, crooked perspective'

  const summaryTags = [
    isPylon ? '精神堡垒' : CRAFT_ZH[config.craft].split('（')[0],
    FINISH_ZH[config.shellFinish],
    config.powerOn ? led.zh : '断电本色',
    config.timeOfDay === 'day' ? '日间' : config.timeOfDay === 'dusk' ? '黄昏' : '夜景'
  ]

  return {
    englishPrompt,
    chinesePrompt,
    negativePrompt,
    summaryTags
  }
}
