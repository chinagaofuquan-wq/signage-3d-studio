import type { TimeOfDay } from '../types/signage'

export type SignageSceneGroupId = 'all' | 'gate-landmark' | 'feature-wall' | 'indoor-signage'

export interface SignageSceneGroup {
  id: SignageSceneGroupId
  label: string
}

export const SIGNAGE_SCENE_GROUPS: SignageSceneGroup[] = [
  { id: 'all', label: '全部' },
  { id: 'gate-landmark', label: '门楼冠名' },
  { id: 'feature-wall', label: '形象标志墙' },
  { id: 'indoor-signage', label: '室内导视标牌' }
]

export interface SignageScenePreset {
  id: string
  group: Exclude<SignageSceneGroupId, 'all'>
  name: string
  category: string
  tag: string
  description: string
  imageUrl: string
  aspectRatio: number
  /** 实测校准后的标牌/标志安装位置（归一化坐标 0 ~ 1） */
  boxX: number
  boxY: number
  boxWidth: number
  yawDeg: number
  pitchDeg: number
  rollDeg: number
  nightDarken: number
  /** 推荐默认时辰 */
  recommendedTime: TimeOfDay
  /** AI 实景渲染提示词描述 */
  promptEn: string
  promptZh: string
}

const SIGNAGE_BASE = `${import.meta.env.BASE_URL}signage-scenes/`

export const SIGNAGE_SCENE_PRESETS: SignageScenePreset[] = [
  // ================= 门楼冠名（3 套） =================
  {
    id: 'signage-park-gate',
    group: 'gate-landmark',
    name: '科创园区跨街大门楼标志',
    category: '园区门楼',
    tag: '跨街铝梁 · 园区总导视',
    description:
      '现代高新科创产业园与企业总部主入口跨街大门楼，超大深灰阳极氧化铝空白冠名横梁、清水混凝土双柱、门卫道闸与研发厂区远景，专做大型企业冠名标志与园区导视主标。',
    imageUrl: SIGNAGE_BASE + 'signage-park-gate.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.494,
    boxY: 0.33,
    boxWidth: 0.48,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.72,
    recommendedTime: 'day',
    promptEn:
      'authentic grand modern Chinese high-tech industrial park and corporate campus main entrance gatehouse arch featuring a monumental flat matte dark slate-grey anodized aluminum blank signage beam, architectural concrete and silver aluminum piers, glass guardhouse, barrier arms, and landscaped corporate boulevard',
    promptZh:
      '真实现代高新科创产业园与企业总部主入口跨街大门门楼实景，超大深灰铝单板空白冠名横梁、清水混凝土双柱、玻璃门卫道闸与晴空现代研发厂区'
  },
  {
    id: 'signage-office-podium',
    group: 'gate-landmark',
    name: '甲级写字楼总部石材冠名墙',
    category: '大楼冠名',
    tag: '干挂莱姆石 · 玻璃雨棚',
    description:
      'CBD 甲级写字楼及集团总部裙楼入口干挂暖灰石材空白冠名标志墙，下方悬挑钢爪玻璃雨棚与双旋转大门，非常适合企业大楼冠名、楼号标志与精工立体金属字。',
    imageUrl: SIGNAGE_BASE + 'signage-office-podium.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.5,
    boxY: 0.315,
    boxWidth: 0.54,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.72,
    recommendedTime: 'day',
    promptEn:
      'authentic modern Chinese CBD Grade-A corporate headquarters office tower main entrance podium featuring a monumental blank warm-grey limestone architectural signage wall above a cantilevered clear glass canopy, twin revolving glass doors, wide granite steps, and landscaped plaza',
    promptZh:
      '真实现代 CBD 甲级写字楼与集团总部主入口裙楼石材冠名标志墙实景，挑高暖灰莱姆石空白安装面、悬挑玻璃雨棚与宽阔花岗岩广场台阶'
  },
  {
    id: 'signage-hotel-canopy',
    group: 'gate-landmark',
    name: '五星酒店入口黑岩门楼标志',
    category: '门楼雨棚',
    tag: '深黑花岗岩 · 古铜收边',
    description:
      '高端都市设计酒店/会所主入口落客门楼雨棚，深炭黑天然花岗岩空白楣板配古铜金属收边、旋转大门透出暖光水晶大堂，适合酒店品牌标志与高端背打光标识。',
    imageUrl: SIGNAGE_BASE + 'signage-hotel-canopy.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.5,
    boxY: 0.285,
    boxWidth: 0.56,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.45,
    recommendedTime: 'dusk',
    promptEn:
      'authentic luxury urban five-star hotel main entrance porte-cochere canopy fascia at golden dusk featuring a prominent blank honed dark charcoal granite signage fascia with bronze trim, bronze-framed revolving glass door revealing a warm crystal chandelier marble lobby, and manicured uplighted planters',
    promptZh:
      '真实都市高端五星级酒店主入口悬挑门楼标志实景，深炭黑天然花岗岩空白雨棚楣板配古铜收边、旋转玻璃门透出水晶吊灯大堂与暮色礼宾街景'
  },

  // ================= 形象标志墙（2 套） =================
  {
    id: 'signage-luxury-black-wall',
    group: 'feature-wall',
    name: '高端展厅黑金大理石形象墙',
    category: '黑石形象墙',
    tag: '黑金石材 · 香槟金框',
    description:
      '高奢展厅/集团会所/精品大堂室内哑光黑金花大理石超大空白形象标志墙，极细香槟金金属收边配对称暖光展柜与大理石地坪，金色/白色背发光标志对比度极佳。',
    imageUrl: SIGNAGE_BASE + 'signage-luxury-black-wall.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.5,
    boxY: 0.29,
    boxWidth: 0.5,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.48,
    recommendedTime: 'day',
    promptEn:
      'authentic upscale architectural indoor luxury showroom and reception feature wall clad in honed Nero Marquina black marble with razor-thin brushed champagne-gold framing, flanking warm illuminated glass display niches, and polished marble concourse floor',
    promptZh:
      '真实高端室内展厅与奢华品牌形象标志墙实景，哑光黑金花大理石超大空白墙面配极窄香槟金收边、对称暖光展柜与抛光大理石地面'
  },
  {
    id: 'signage-plaza-monolith',
    group: 'feature-wall',
    name: '商业广场独栋通高石材形象墙',
    category: '建筑形象墙',
    tag: '通高洞石体块 · 大尺标牌',
    description:
      '开放式商业广场中央独栋建筑超高米白洞石空白立面，极简纯净大尺幅安装背景，适合大型品牌视觉标志、雕塑感金属立体字与广场主形象标识。',
    imageUrl: SIGNAGE_BASE + 'signage-plaza-monolith.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.5,
    boxY: 0.3,
    boxWidth: 0.46,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.72,
    recommendedTime: 'dusk',
    promptEn:
      'authentic standalone architectural pavilion in an open-air metropolitan commercial plaza featuring a monumental double-height blank beige travertine limestone feature wall block, slim champagne-gold full-height glass facade below, and sculpted plaza planters',
    promptZh:
      '真实高端开放式商业广场独栋建筑通高米白洞石形象标志墙实景，超高体量干挂石材空白立面、香槟金玻璃幕墙与石材广场铺装'
  },

  // ================= 室内导视标牌（1 套） =================
  {
    id: 'signage-mall-atrium',
    group: 'indoor-signage',
    name: '高端商场室内中庭洞石标牌墙',
    category: '室内标牌',
    tag: '万象中庭 · 洞石铜框',
    description:
      '大型高端购物中心首层室内中庭标准商铺/品牌导视标牌墙，暖米白天然洞石配拉丝黄铜边框、水磨石反光地坪与二层中庭玻璃栏杆，适合室内标识标牌与无边发光字。',
    imageUrl: SIGNAGE_BASE + 'signage-mall-atrium.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.5,
    boxY: 0.34,
    boxWidth: 0.54,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.55,
    recommendedTime: 'day',
    promptEn:
      'authentic upscale modern Chinese shopping mall indoor concourse signage feature wall in warm ivory travertine stone framed in slim brushed brass, polished terrazzo mall floor, upper atrium glass balustrades, and softly blurred shoppers',
    promptZh:
      '真实高端购物中心室内中庭洞石标牌标志墙实景，暖米白洞石配拉丝黄铜边框空白安装面、抛光水磨石走廊地坪与中庭逛街客流'
  }
]

export function getSignageScenePresetById(id?: string): SignageScenePreset | undefined {
  if (!id) return undefined
  return SIGNAGE_SCENE_PRESETS.find((item) => item.id === id)
}
