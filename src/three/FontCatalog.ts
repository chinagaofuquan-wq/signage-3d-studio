export type SignageFontGroupId =
  | 'all'
  | 'sans'
  | 'ad-bold'
  | 'serif'
  | 'calligraphy'
  | 'latin'

export interface SignageFontOption {
  id: string
  name: string
  tag: string
  group: Exclude<SignageFontGroupId, 'all'>
  family: string
  /** 推荐字重（避免粗体/书法字被二次合成过粗） */
  weight: number
  sample: string
}

export const SIGNAGE_FONT_GROUPS: Array<{ id: SignageFontGroupId; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'sans', label: '现代黑体' },
  { id: 'ad-bold', label: '广告粗字' },
  { id: 'serif', label: '高端宋体' },
  { id: 'calligraphy', label: '国风书法' },
  { id: 'latin', label: '英文潮牌' }
]

export const DEFAULT_MAIN_FONT =
  '"Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif'

export const DEFAULT_SUB_FONT =
  '"Futura Md BT", "Century Gothic", "Microsoft YaHei", sans-serif'

export const SIGNAGE_FONTS: SignageFontOption[] = [
  // ================= 现代黑体 =================
  {
    id: 'yahei',
    name: '微软雅黑 · 现代黑体',
    tag: '百搭商业标准',
    group: 'sans',
    family: DEFAULT_MAIN_FONT,
    weight: 700,
    sample: '星辰咖啡'
  },
  {
    id: 'fzlanting-h',
    name: '方正兰亭特黑',
    tag: '品牌厚黑 · 质感强',
    group: 'sans',
    family: '"FZLanTingHeiS-H-GB", "Microsoft YaHei", sans-serif',
    weight: 400,
    sample: '星辰咖啡'
  },
  {
    id: 'dengxian',
    name: '极简等线体',
    tag: '轻奢纤细 · 极简风',
    group: 'sans',
    family: '"DengXian", "PingFang SC", "Microsoft YaHei", sans-serif',
    weight: 600,
    sample: '星辰咖啡'
  },
  {
    id: 'simhei',
    name: '经典标准黑体',
    tag: '稳重端正 · 工程导视',
    group: 'sans',
    family: '"SimHei", "Microsoft YaHei", sans-serif',
    weight: 400,
    sample: '星辰咖啡'
  },

  // ================= 广告粗字 / 圆体 =================
  {
    id: 'fzchaocuhei',
    name: '方正超粗黑',
    tag: '门头巨醒目',
    group: 'ad-bold',
    family: '"FZChaoCuHei-M10", "SimHei", sans-serif',
    weight: 400,
    sample: '星辰咖啡'
  },
  {
    id: 'hy-zongyi',
    name: '汉仪综艺体',
    tag: '经典招牌综艺字',
    group: 'ad-bold',
    family: '"汉仪综艺体简", "SimHei", sans-serif',
    weight: 400,
    sample: '星辰咖啡'
  },
  {
    id: 'hy-dahei',
    name: '汉仪大黑简',
    tag: '厚重连锁大门头',
    group: 'ad-bold',
    family: '"汉仪大黑简", "SimHei", sans-serif',
    weight: 400,
    sample: '星辰咖啡'
  },
  {
    id: 'wending-ad',
    name: '文鼎中特广告体',
    tag: '商业活力大字',
    group: 'ad-bold',
    family: '"文鼎中特广告体", "SimHei", sans-serif',
    weight: 400,
    sample: '星辰咖啡'
  },
  {
    id: 'fzcuyuan',
    name: '方正粗圆体',
    tag: '茶饮烘焙 · 亲和圆润',
    group: 'ad-bold',
    family: '"FZCuYuan-M03S", "Microsoft YaHei", sans-serif',
    weight: 400,
    sample: '星辰咖啡'
  },

  // ================= 高端宋体 / 衬线 =================
  {
    id: 'fzdabiaosong',
    name: '方正大标宋',
    tag: '高奢杂志 · 轻奢买手',
    group: 'serif',
    family: '"FZDaBiaoSong-B06S", "SimSun", serif',
    weight: 400,
    sample: '星辰咖啡'
  },
  {
    id: 'fzcusong',
    name: '方正粗宋',
    tag: '厚重品牌衬线',
    group: 'serif',
    family: '"FZCuSong-B09S", "SimSun", serif',
    weight: 400,
    sample: '星辰咖啡'
  },
  {
    id: 'simsun',
    name: '经典雅致宋体',
    tag: '文艺书卷 · 茶空间',
    group: 'serif',
    family: '"SimSun", "Songti SC", serif',
    weight: 700,
    sample: '星辰咖啡'
  },
  {
    id: 'fangsong',
    name: '古典仿宋体',
    tag: '雅致东方韵味',
    group: 'serif',
    family: '"FangSong", "STFangsong", serif',
    weight: 700,
    sample: '星辰咖啡'
  },

  // ================= 国风书法 / 行楷 / 隶魏 =================
  {
    id: 'fzxingkai',
    name: '方正行楷',
    tag: '中餐茶楼 · 潇洒大气',
    group: 'calligraphy',
    family: '"FZXingKai-S04S", "KaiTi", serif',
    weight: 400,
    sample: '星辰咖啡'
  },
  {
    id: 'yegenyou-brush',
    name: '叶根友毛笔行书',
    tag: '火锅江湖 · 豪迈笔锋',
    group: 'calligraphy',
    family: '"叶根友毛笔行书", "KaiTi", serif',
    weight: 400,
    sample: '星辰咖啡'
  },
  {
    id: 'fzweibei',
    name: '方正魏碑体',
    tag: '苍劲匾额 · 传统名店',
    group: 'calligraphy',
    family: '"FZWeiBei-S03S", "KaiTi", serif',
    weight: 400,
    sample: '星辰咖啡'
  },
  {
    id: 'fzlishu',
    name: '方正隶书',
    tag: '古韵端庄 · 茶馆酒肆',
    group: 'calligraphy',
    family: '"FZLiShu-S01S", "KaiTi", serif',
    weight: 400,
    sample: '星辰咖啡'
  },
  {
    id: 'fzshoujin',
    name: '方正瘦金书',
    tag: '风雅精雕 · 东方美学',
    group: 'calligraphy',
    family: '"FZShouJinShu-S10S", "FangSong", serif',
    weight: 400,
    sample: '星辰咖啡'
  },
  {
    id: 'fzzhanbihei',
    name: '方正毡笔黑',
    tag: '街头潮牌 · 手写个性',
    group: 'calligraphy',
    family: '"FZZhanBiHei-M22S", "Microsoft YaHei", sans-serif',
    weight: 400,
    sample: '星辰咖啡'
  },

  // ================= 英文潮牌 / 副标西文 =================
  {
    id: 'futura',
    name: 'Futura 几何现代',
    tag: '高奢副标首选',
    group: 'latin',
    family: DEFAULT_SUB_FONT,
    weight: 600,
    sample: 'STARLIGHT'
  },
  {
    id: 'century-gothic',
    name: 'Century Gothic 极简',
    tag: '圆润几何 · 时尚轻奢',
    group: 'latin',
    family: '"Century Gothic", "Microsoft YaHei", sans-serif',
    weight: 700,
    sample: 'STARLIGHT'
  },
  {
    id: 'bodoni',
    name: 'Bodoni 高定衬线',
    tag: '时尚大牌 · 杂志感',
    group: 'latin',
    family: '"Bodoni MT", "Georgia", "SimSun", serif',
    weight: 700,
    sample: 'STARLIGHT'
  },
  {
    id: 'copperplate',
    name: 'Copperplate 镌刻铭文',
    tag: '酒店咖啡 · 复古铭牌',
    group: 'latin',
    family: '"Copperplate Gothic Bold", "Georgia", serif',
    weight: 600,
    sample: 'STARLIGHT'
  },
  {
    id: 'impact',
    name: 'Impact 潮牌粗黑',
    tag: '酒吧夜店 · 强视觉冲击',
    group: 'latin',
    family: '"Impact", "Arial Black", "SimHei", sans-serif',
    weight: 400,
    sample: 'NIGHT LAB'
  },
  {
    id: 'brush-script',
    name: 'Brush Script 手写花体',
    tag: '法式烘焙 · 微醺手写',
    group: 'latin',
    family: '"Brush Script MT", "Georgia", cursive',
    weight: 400,
    sample: 'Atelier'
  }
]

export function getFontOptionByFamily(family?: string): SignageFontOption | undefined {
  if (!family) return undefined
  return SIGNAGE_FONTS.find((f) => f.family === family)
}

export function getRecommendedFontWeight(family: string, defaultWeight: number): number {
  const hit = getFontOptionByFamily(family)
  return hit ? hit.weight : defaultWeight
}
