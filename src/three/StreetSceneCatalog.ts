export type StreetSceneGroupId =
  | 'all'
  | 'custom'
  | 'dining'
  | 'mall-luxury'
  | 'beauty-clinic'
  | 'lifestyle'
  | 'nightlife'
  | 'auto-tech'
  | 'street-landmark'

export interface StreetSceneGroup {
  id: StreetSceneGroupId
  label: string
}

export const STREET_SCENE_GROUPS: StreetSceneGroup[] = [
  { id: 'all', label: '全部' },
  { id: 'custom', label: '我的自定义' },
  { id: 'dining', label: '餐饮烘焙' },
  { id: 'mall-luxury', label: '商场轻奢' },
  { id: 'beauty-clinic', label: '美业医疗' },
  { id: 'lifestyle', label: '生活教培' },
  { id: 'nightlife', label: '酒吧夜街' },
  { id: 'auto-tech', label: '汽车展厅' },
  { id: 'street-landmark', label: '酒店/园区/底商' }
]

export interface StreetScenePreset {
  id: string
  group: Exclude<StreetSceneGroupId, 'all'>
  name: string
  category: string
  tag: string
  description: string
  imageUrl: string
  aspectRatio: number
  /** 实测校准后的招牌安装位置（归一化坐标 0 ~ 1） */
  boxX: number
  boxY: number
  boxWidth: number
  yawDeg: number
  pitchDeg: number
  rollDeg: number
  nightDarken: number
  /** 推荐默认时辰 */
  recommendedTime: 'day' | 'dusk' | 'night'
  /** AI 实景渲染提示词描述 */
  promptEn: string
  promptZh: string
}

const STREET_BASE = `${import.meta.env.BASE_URL}street-scenes/`

export const STREET_SCENE_PRESETS: StreetScenePreset[] = [
  // ================= 餐饮烘焙（7 套） =================
  {
    id: 'street-cafe',
    group: 'dining',
    name: '安福路精品咖啡街景',
    category: '咖啡烘焙',
    tag: '梧桐洋房 · 深灰岩板',
    description: '上海安福路风格梧桐树影街区，深灰岩板空白门头配 4 盏悬臂洗墙射灯、藤编外摆与暖光咖啡馆内景。',
    imageUrl: STREET_BASE + 'street-cafe.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.505,
    boxY: 0.335,
    boxWidth: 0.56,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.7,
    recommendedTime: 'night',
    promptEn:
      'authentic upscale Shanghai Anfu Road tree-lined commercial street storefront with matte dark charcoal slate blank fascia, four brass cantilevered downlights, floor-to-ceiling black steel glass windows revealing a warm wooden cafe interior, outdoor rattan bistro seating, and dappled sycamore sunlight',
    promptZh:
      '上海安福路风格梧桐树影商业街区真实摄影门头，深灰岩板门头配悬臂射灯、黑框落地玻璃透出暖木精品咖啡馆内景与法式外摆藤椅'
  },
  {
    id: 'street-bakery',
    group: 'dining',
    name: '法式复古面包烘焙坊',
    category: '面包甜品',
    tag: '墨绿护墙板 · 复古鹅颈灯',
    description: '上海武康路/法租界风格，深墨绿古典线条木质门头配三盏黄铜鹅颈射灯、格子橱窗透出金黄可颂与法棍面包架。',
    imageUrl: STREET_BASE + 'street-bakery.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.5,
    boxY: 0.325,
    boxWidth: 0.44,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.68,
    recommendedTime: 'dusk',
    promptEn:
      'authentic French vintage artisan bakery storefront on a tree-lined Shanghai street featuring a deep matte forest-green molded wooden blank fascia with three brass gooseneck wall lamps, grid display windows revealing warm golden croissants and baguettes inside, potted flowers and boxwood on granite paving',
    promptZh:
      '真实上海武康路风格法式复古面包烘焙坊门头，深墨绿古典护墙板空门头配三盏黄铜鹅颈灯、木格橱窗透出金黄面包架与街边花盆'
  },
  {
    id: 'street-chinese',
    group: 'dining',
    name: '新中式餐饮茶楼街景',
    category: '中餐茶楼',
    tag: '黛瓦飞檐 · 宫灯木格',
    description: '青灰瓦檐坡顶、深胡桃木花格窗棂、门檐对称双宫灯与翠竹石阶，适合餐饮、茶空间与国风品牌。',
    imageUrl: STREET_BASE + 'street-chinese.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.5,
    boxY: 0.355,
    boxWidth: 0.44,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.68,
    recommendedTime: 'dusk',
    promptEn:
      'authentic modern neo-Chinese upscale restaurant and tea house streetfront facade with grey clay tiled sloped eaves, carved dark timber lattice windows, twin warm red silk lanterns hanging symmetrically, stone threshold steps, bamboo planters, and granite commercial plaza',
    promptZh:
      '真实新中式高端餐饮茶楼街景门头，黛瓦坡顶飞檐、精雕深木花格门窗、对称红丝宫灯、翠竹石盆与花岗岩石阶'
  },
  {
    id: 'street-hotpot',
    group: 'dining',
    name: '川渝火锅烧烤夜市街景',
    category: '火锅烧烤',
    tag: '青砖雕木匾 · 红灯笼烟火',
    description: '成都宽窄巷/重庆烟火气转角独栋餐饮门头，青砖石柱、深棕老木雕花牌匾、暖红灯笼与热气腾腾食客内景。',
    imageUrl: STREET_BASE + 'street-hotpot.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.505,
    boxY: 0.22,
    boxWidth: 0.36,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.42,
    recommendedTime: 'night',
    promptEn:
      'authentic bustling Chengdu Chongqing style Chinese hotpot and BBQ corner restaurant storefront at warm dusk with dark carved timber and slate blank signboard plaque under warm wash lighting, grey brick columns, open folding wooden glass doors revealing lively warm diners inside, red silk lanterns, and pedestrian food street',
    promptZh:
      '真实成都重庆烟火气川渝火锅烧烤转角独栋门头，深棕雕花老木牌匾、青砖门柱、敞开式折叠木门透出热闹暖光食客与两侧红灯笼美食街'
  },
  {
    id: 'street-tea',
    group: 'dining',
    name: '网红茶饮甜品步行街',
    category: '奶茶甜品',
    tag: '奶油微水泥 · 外带吧台',
    description: '暖奶油色微水泥圆角弧形门头、条纹遮阳雨棚、敞开式上翻外带取餐窗口与高脚吧凳。',
    imageUrl: STREET_BASE + 'street-tea.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.525,
    boxY: 0.24,
    boxWidth: 0.52,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.72,
    recommendedTime: 'day',
    promptEn:
      'authentic trendy Chinese pedestrian street milk-tea and artisan bakery storefront with warm cream micro-cement rounded fascia, beige-and-white striped fabric awning, flip-up takeaway window counter with bar stools, bright modern interior beverage bar, and sunlit stone pavement',
    promptZh:
      '真实商业步行街网红奶茶烘焙店门头，暖奶油色微水泥圆角招牌面、条纹布艺遮阳棚、外带取餐吧台与高脚凳'
  },
  {
    id: 'street-kiosk',
    group: 'dining',
    name: '商业广场快闪茶咖亭',
    category: '快闪外带',
    tag: '街区中庭 · 原木窗口',
    description: '开放式商业广场步行街独栋转角外带茶咖亭，奶油圆角门头配焦糖条纹雨棚、原木外带窗与周边逛街人流。',
    imageUrl: STREET_BASE + 'street-kiosk.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.508,
    boxY: 0.24,
    boxWidth: 0.48,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.72,
    recommendedTime: 'day',
    promptEn:
      'authentic open-air shopping center pedestrian promenade corner beverage kiosk with warm cream rounded micro-cement signboard fascia, striped awning, warm oak takeaway counter window with stools, lush vertical green plant wall, and bustling shoppers',
    promptZh:
      '真实开放式商业广场步行街独栋茶咖快闪亭，奶油圆角空白门头、条纹遮阳棚、原木外带取餐窗与绿植墙人流街景'
  },
  {
    id: 'street-japanese',
    group: 'dining',
    name: '日式原木料亭居酒屋',
    category: '日料居酒屋',
    tag: '炭黑烧杉 · 暖帘灯笼',
    description: '商业街区和风独栋日料/烧鸟/拉面馆门头，炭黑烧杉木空白招牌配三盏黄铜洗墙射灯、桧木格栅、素白麻布暖帘与双和纸灯笼。',
    imageUrl: STREET_BASE + 'street-japanese.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.5,
    boxY: 0.232,
    boxWidth: 0.38,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.45,
    recommendedTime: 'dusk',
    promptEn:
      'authentic Japanese izakaya and sushi restaurant storefront in an upscale modern commercial alley at golden dusk featuring a matte charcoal-black charred cedar blank signboard fascia lit by three minimal brass downlights, warm natural hinoki wood slats, blank cream linen noren half-curtain, twin glowing washi paper lanterns, frosted shoji sliding doors, and mossy basalt steps',
    promptZh:
      '真实商业街区和风日式料亭居酒屋门头，炭黑烧杉木空白大招牌配三盏黄铜射灯、温润桧木格栅、素白无字暖帘、双和纸灯笼与青枫翠竹石阶'
  },

  // ================= 商场轻奢（4 套） =================
  {
    id: 'street-mall',
    group: 'mall-luxury',
    name: '高端商场室内中庭铺位',
    category: '商场室内',
    tag: '万象城中庭 · 米白洞石',
    description: '万象城/高端购物中心首层室内标准商铺，天然暖米白洞石与拉丝黄铜门框、二层中庭玻璃栏杆、水磨石通道与往来客流。',
    imageUrl: STREET_BASE + 'street-mall.jpg',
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
      'authentic upscale modern Chinese shopping mall ground-floor indoor boutique storefront featuring a wide matte warm ivory travertine stone blank fascia framed in slim brushed brass, ultra-clear open glass entrance revealing a warmly lit luxury retail interior, polished terrazzo mall concourse floor, upper atrium glass balustrade, and blurred shoppers',
    promptZh:
      '真实万象城级高端购物中心室内中庭商铺门头，米白洞石配拉丝黄铜边框空白招牌、通透轻奢精品店内景、水磨石地坪与中庭逛街客流'
  },
  {
    id: 'street-fashion',
    group: 'mall-luxury',
    name: '一线商圈轻奢买手店',
    category: '服装买手',
    tag: '米白洞石 · 香槟金橱窗',
    description: '太古里/核心商圈气质，天然米白洞石干挂立面、香槟金极窄通顶橱窗、极简人体模特与雕塑花池。',
    imageUrl: STREET_BASE + 'street-fashion.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.5,
    boxY: 0.305,
    boxWidth: 0.52,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.72,
    recommendedTime: 'dusk',
    promptEn:
      'authentic luxury shopping district fashion flagship boutique street facade clad in natural beige travertine limestone with slim brushed champagne-gold full-height glass storefront frames, minimalist editorial mannequins inside, sculpted architectural planters, and clean marble pedestrian walkway',
    promptZh:
      '太古里风格高端商业街区服装买手店真实门头，天然米白洞石干挂幕墙、香槟金极窄落地橱窗、极简人体模特与雕塑绿植花池'
  },
  {
    id: 'street-flagship',
    group: 'mall-luxury',
    name: '太古里独栋轻奢旗舰馆',
    category: '独栋旗舰',
    tag: '通高洞石体块 · 广场独栋',
    description: '开放式高奢商业广场中央独栋石材盒子建筑，超高体量米白洞石立面适合大尺度品牌字母与极简金属发光标。',
    imageUrl: STREET_BASE + 'street-flagship.jpg',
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
      'authentic standalone luxury pavilion boutique building in an open-air metropolitan shopping plaza featuring a monumental double-height beige travertine stone facade block, tall champagne-gold glass showroom windows with mannequins, architectural plaza planters, and stone courtyard',
    promptZh:
      '真实高端开放式商业广场独栋轻奢旗舰馆，超高体量干挂米白洞石立面、香槟金大落地橱窗与广场石材铺装'
  },
  {
    id: 'street-jewelry',
    group: 'mall-luxury',
    name: '高奢黑石珠宝腕表旗舰',
    category: '珠宝腕表',
    tag: '黑金石材 · 香槟金边',
    description: 'SKP/恒隆级高奢商场室内珠宝腕表旗舰店，哑光黑金花大理石超大空白门头配极细香槟金收边、对称珠宝橱窗与暖琥珀大理石厅堂。',
    imageUrl: STREET_BASE + 'street-jewelry.jpg',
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
      'authentic ultra-luxury jewelry and fine watch boutique storefront inside an upscale modern shopping mall concourse featuring a monumental honed Nero Marquina dark black marble blank fascia framed in razor-thin brushed champagne-gold trim, flanking illuminated frameless glass display vitrines, warm amber-lit luxury salon interior, and polished marble mall floor',
    promptZh:
      '真实顶奢商场室内珠宝腕表旗舰店门头，哑光黑金花大理石超大空白招牌配香槟金极窄收边、对称内置珠宝展柜橱窗与暖光大理石奢华厅堂'
  },

  // ================= 美业医疗（3 套） =================
  {
    id: 'street-salon',
    group: 'beauty-clinic',
    name: '轻奢美发造型沙龙',
    category: '美发美甲',
    tag: '侘寂微水泥 · 拱门背光镜',
    description: '网红侘寂/轻奢美发美甲造型沙龙临街店，暖灰微水泥高门头配顶部隐藏洗墙灯槽、对称拱形橱窗透出椭圆背光镜台与绿植陶罐。',
    imageUrl: STREET_BASE + 'street-salon.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.505,
    boxY: 0.215,
    boxWidth: 0.58,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.7,
    recommendedTime: 'dusk',
    promptEn:
      'authentic chic modern Chinese wabi-sabi minimalist hair and beauty salon storefront with a wide smooth warm greige micro-cement blank upper fascia illuminated by concealed architectural cove lighting, tall arched warm-bronze glass windows showing backlit oval mirrors and styling chairs, ceramic olive planters on a sunlit city sidewalk',
    promptZh:
      '真实潮流侘寂轻奢美发造型沙龙临街门头，暖灰微水泥空白大门头配顶部隐藏洗墙光带、拱形铜框橱窗透出椭圆背光镜台与陶罐橄榄树'
  },
  {
    id: 'street-clinic',
    group: 'beauty-clinic',
    name: '医美护肤与药房诊所',
    category: '医美药房',
    tag: 'CBD 洁净白 · 薄荷绿边',
    description: '现代商务区临街医美护肤/精品药房门头，宽幅洁净奶白铝塑板配薄荷绿金属收边、大理石接待台与通透陈列墙。',
    imageUrl: STREET_BASE + 'street-clinic.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.51,
    boxY: 0.26,
    boxWidth: 0.62,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.72,
    recommendedTime: 'day',
    promptEn:
      'authentic modern Chinese urban CBD aesthetic skincare clinic and boutique pharmacy storefront with wide clean matte pearl-white aluminum composite fascia trimmed in soft mint green, automatic glass doors, white marble reception counter, glowing product shelves, and pedestrians walking along the granite sidewalk',
    promptZh:
      '真实现代商务区临街医美护肤及精品药房门头，宽幅洁净珍珠白铝塑板配薄荷绿金属收边、大理石前台、背光陈列柜与城市街景行人'
  },
  {
    id: 'street-dental',
    group: 'beauty-clinic',
    name: '高端口腔眼科医疗诊所',
    category: '口腔医疗',
    tag: '象牙圆角 · 橡木格栅',
    description: '现代林荫大道高端口腔/眼科/健康管理中心临街门头，暖象牙白圆角铝板大门头配香槟金收边、浅橡木竖格栅与通透弧形石材前台。',
    imageUrl: STREET_BASE + 'street-dental.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.5,
    boxY: 0.258,
    boxWidth: 0.54,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.7,
    recommendedTime: 'day',
    promptEn:
      'authentic modern upscale dental clinic and medical center storefront along a bright tree-lined urban avenue featuring a wide smooth matte warm ivory-white rounded-corner aluminum composite blank fascia with slim champagne metallic trim, warm light oak vertical wood louvers, floor-to-ceiling clear glass revealing a curved white stone reception desk, and clean granite steps',
    promptZh:
      '真实现代林荫大道高端口腔眼科医疗诊所门头，宽幅暖象牙白圆角铝板空门头配香槟金边、浅橡木竖格栅、通透落地玻璃与弧形石材前台'
  },

  // ================= 生活教培（4 套） =================
  {
    id: 'street-pet',
    group: 'lifestyle',
    name: '网红宠物洗护生活馆',
    category: '宠物生活',
    tag: '鼠尾草绿 · 拱窗梧桐',
    description: '梧桐老街治愈系宠物美容/猫咖/花艺生活馆，鼠尾草绿配奶油白圆角铝板空门头、双原木拱形玻璃橱窗透出陈列架与洗护美容区。',
    imageUrl: STREET_BASE + 'street-pet.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.506,
    boxY: 0.268,
    boxWidth: 0.5,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.72,
    recommendedTime: 'day',
    promptEn:
      'authentic trendy modern pet grooming salon and lifestyle boutique storefront on a sunlit tree-lined residential commercial street featuring a wide matte soft sage-green blank fascia framed in warm cream rounded trim, twin oak-framed arched glass windows revealing wooden display shelves and a grooming station, potted greenery, and pedestrians along the sidewalk',
    promptZh:
      '真实梧桐老街网红宠物洗护与生活馆门头，鼠尾草绿配奶油圆角空白招牌、双原木拱形大橱窗、室内货架洗护台与暖阳林荫街景'
  },
  {
    id: 'street-fitness',
    group: 'lifestyle',
    name: '潮流健身房普拉提馆',
    category: '健身普拉提',
    tag: '哑黑铝板 · 线性灯带',
    description: '现代都市潮流健身工作室/普拉提馆/格斗电竞临街门头，大尺度哑光炭黑铝单板配顶部隐藏暖白洗墙灯带、工业风水泥柱与通透器械区。',
    imageUrl: STREET_BASE + 'street-fitness.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.5,
    boxY: 0.258,
    boxWidth: 0.54,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.38,
    recommendedTime: 'night',
    promptEn:
      'authentic stylish modern boutique fitness gym and Pilates studio storefront at blue-hour dusk featuring a monumental matte obsidian-black brushed aluminum blank fascia crowned by a razor-thin warm-white concealed linear LED light strip, dark grey concrete pillars, black steel floor-to-ceiling clear glass revealing strength equipment and Pilates reformers inside, and dark granite steps',
    promptZh:
      '真实现代都市潮流健身房与普拉提馆暮色门头，超大哑光黑铝单板空招牌配顶部暖白线性洗墙灯带、水泥立柱、落地窗透出器械区与普拉提核心床'
  },
  {
    id: 'street-edu',
    group: 'lifestyle',
    name: '现代教培艺术书店空间',
    category: '教培书店',
    tag: '灰蓝铝板 · 原木书墙',
    description: '商业广场现代教育培训/艺术琴行/独立书店门头，宽幅莫兰迪灰蓝铝塑板空招牌配原木包边、整墙暖光书架、立式钢琴与阅读空间。',
    imageUrl: STREET_BASE + 'street-edu.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.49,
    boxY: 0.215,
    boxWidth: 0.56,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.72,
    recommendedTime: 'day',
    promptEn:
      'authentic modern upscale education center, music academy and independent bookstore storefront on a bright urban commercial plaza featuring a wide matte slate-navy blue aluminum composite blank fascia framed in warm natural oak trim, vertical oak wood louvers, floor-to-ceiling clear glass revealing full-height wooden bookshelves, ring pendant lights, study tables and an upright piano',
    promptZh:
      '真实现代商业广场教培中心、艺术琴行与书店门头，宽幅莫兰迪灰蓝铝板空白招牌配原木包边、落地窗透出整墙原木书架、环形吊灯与立式钢琴'
  },
  {
    id: 'street-flower',
    group: 'lifestyle',
    name: '法式浪漫花店婚纱馆',
    category: '花艺婚纱',
    tag: '莫兰迪粉灰 · 复古花桶',
    description: '上海法租界梧桐街区法式精品花店/婚纱礼服/香氛买手馆，莫兰迪干枯玫瑰粉灰古典雕线空门头配三盏复古黄铜鹅颈灯、黑框格子窗与门口鲜花铁桶。',
    imageUrl: STREET_BASE + 'street-flower.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.5,
    boxY: 0.252,
    boxWidth: 0.43,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.68,
    recommendedTime: 'dusk',
    promptEn:
      'authentic romantic French boutique flower shop and bridal atelier storefront on a sunlit tree-lined Shanghai avenue featuring a matte dusty-rose taupe classical molded blank signboard fascia lit by three antique-brass gooseneck sconces, cream limestone pilasters, matte black French-grid display windows revealing fresh roses and bridal gowns inside, zinc flower buckets and olive trees on the sidewalk',
    promptZh:
      '真实法式梧桐街区精品花店与婚纱礼服馆门头，莫兰迪干枯玫瑰粉灰古典雕线空白门头配三盏黄铜鹅颈灯、黑框法式格子窗透出鲜花婚纱与街边鲜花桶'
  },

  // ================= 酒吧夜街（3 套） =================
  {
    id: 'street-bar',
    group: 'nightlife',
    name: '夜经济工业风酒吧街景',
    category: '酒吧夜店',
    tag: '深炭黑铝板 · 红砖夜街',
    description: '蓝调夜色红砖街区、无缝深炭黑拉丝金属大门头、长虹玻璃透出迷幻紫琥珀酒墙与微湿石板街面。',
    imageUrl: STREET_BASE + 'street-bar.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.5,
    boxY: 0.27,
    boxWidth: 0.58,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.35,
    recommendedTime: 'night',
    promptEn:
      'authentic urban nightlife brick alley cocktail bar storefront at blue-hour twilight with wide seamless matte charcoal metal blank fascia, dark steel fluted glass windows revealing moody amber and purple backlit liquor shelves, vintage alley streetlamps, and damp reflective stone pavement',
    promptZh:
      '真实夜经济红砖商业巷工业风酒吧门头，深炭黑金属大板招牌面、长虹玻璃透出琥珀紫光调酒台、复古街灯与微湿石板路面'
  },
  {
    id: 'street-bistro',
    group: 'nightlife',
    name: '老城砖巷精酿小酒馆',
    category: '精酿外摆',
    tag: '青砖钢架 · 铁艺高脚外摆',
    description: '工业风青砖钢梁老厂房改造街区，宽幅哑黑铁板空招牌、长虹玻璃配室外高脚铁艺围栏与巷口复古壁灯。',
    imageUrl: STREET_BASE + 'street-bistro.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.5,
    boxY: 0.265,
    boxWidth: 0.58,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.38,
    recommendedTime: 'night',
    promptEn:
      'authentic urban brick-alley craft beer bistro and lounge bar storefront with dark weathered steel beams, wide matte black metal blank fascia, twin fluted glass windows, heavy black steel double doors, outdoor high-top bistro stools behind slim black steel railings, and warm alleyway sconces at blue hour',
    promptZh:
      '真实老城青砖工业风精酿小酒馆外摆街景，深灰哑光铁板空白门头、青砖钢架、双长虹玻璃窗与铁艺围栏高脚外摆座'
  },
  {
    id: 'street-esports',
    group: 'nightlife',
    name: '赛博电竞台球夜街会所',
    category: '电竞台球',
    tag: '哑黑金属 · 冰蓝光带',
    description: '蓝调夜色潮流商业街未来感电竞馆/台球俱乐部/KTV 会所门头，宽幅深炭黑拉丝金属空白大门头配上下赛博冰蓝线性灯带、落地窗透出电竞对战区与台球桌。',
    imageUrl: STREET_BASE + 'street-esports.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.502,
    boxY: 0.278,
    boxWidth: 0.58,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.32,
    recommendedTime: 'night',
    promptEn:
      'authentic futuristic cyberpunk-minimalist esports arena and luxury billiards KTV lounge storefront on an urban nightlife street at blue hour featuring a wide flat matte obsidian-charcoal brushed metal blank fascia framed top and bottom by razor-thin ice-blue cyan linear LED light strips, dark floor-to-ceiling glass curtain walls revealing cyan gaming stations and purple-lit billiard tables, and damp reflective stone steps',
    promptZh:
      '真实蓝调夜色潮流赛博电竞馆与台球会所门头，超宽深炭黑金属空白大门头配上下赛博冰蓝线性灯带、黑框落地玻璃透出电竞区台球桌与微湿石板台阶'
  },

  // ================= 汽车展厅（2 套） =================
  {
    id: 'street-tech',
    group: 'auto-tech',
    name: '新能源汽车数码展厅',
    category: '科技汽车',
    tag: 'CBD 银铝幕墙 · 软膜光顶',
    description: '一线 CBD 新能源汽车/数码旗舰体验店，超高宽幅拉丝银灰阳极氧化铝空门头、无框落地玻璃透出大面积发光软膜顶、展车与体验长桌。',
    imageUrl: STREET_BASE + 'street-tech.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.5,
    boxY: 0.32,
    boxWidth: 0.56,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.72,
    recommendedTime: 'day',
    promptEn:
      'authentic futuristic minimalist flagship EV car and consumer tech showroom in a modern Chinese CBD granite plaza with a monumental blank satin brushed silver-grey anodized aluminum fascia, frameless floor-to-ceiling glass curtain wall revealing a glowing stretched luminous ceiling, oak experience tables, and a sleek silver electric sedan inside',
    promptZh:
      '真实一线 CBD 新能源汽车与数码科技旗舰展厅，通长拉丝银灰阳极氧化铝空白大门头、无框超白幕墙透出大面积发光软膜天花、木质体验长桌与银色新能源展车'
  },
  {
    id: 'street-auto',
    group: 'auto-tech',
    name: '汽车美容贴膜双工位',
    category: '汽修汽美',
    tag: '枪灰烤漆横梁 · 蜂窝洗车灯',
    description: '现代高端汽车贴膜/精洗美容沿街双工位门店，深枪灰横纹烤漆金属大招牌、双敞开透明玻璃卷帘门与六边形蜂窝 LED 顶灯内景。',
    imageUrl: STREET_BASE + 'street-auto.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.525,
    boxY: 0.215,
    boxWidth: 0.62,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.72,
    recommendedTime: 'day',
    promptEn:
      'authentic modern premium two-bay automotive detailing and PPF wrapping studio storefront on a clean urban road featuring a wide matte dark gunmetal-grey ribbed aluminum blank fascia, halfway-raised transparent glass sectional garage doors revealing hexagonal honeycomb LED ceiling lighting, clean grey epoxy floors, and detailing cabinets',
    promptZh:
      '真实现代高端双工位汽车美容贴膜洗车店门头，宽幅深枪灰烤漆金属板空招牌、半开透明玻璃卷帘门透出六边形蜂窝洗车灯与灰色环氧地坪'
  },

  // ================= 酒店/园区/沿街底商（8 套） =================
  {
    id: 'street-hotel',
    group: 'street-landmark',
    name: '精品酒店民宿主入口',
    category: '酒店大堂',
    tag: '黑岩挑檐雨棚 · 旋转大门',
    description: '高端都市设计酒店临街门楼雨棚，大气深炭黑天然花岗岩空白雨棚楣板配古铜收边、旋转玻璃门、暖光水晶吊灯大堂与暮色礼宾街景。',
    imageUrl: STREET_BASE + 'street-hotel.jpg',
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
      'authentic luxury urban boutique hotel main entrance porte-cochere facade at golden dusk featuring a prominent blank honed dark charcoal granite canopy fascia with bronze trim, bronze-framed revolving glass entrance door revealing a warm crystal chandelier marble lobby, manicured uplighted planters, granite steps, and luxury black sedan',
    promptZh:
      '真实都市高端精品酒店主入口门楼，深炭黑天然岩板悬挑雨棚空白招牌配古铜线条、铜框旋转玻璃门透出水晶吊灯暖光大堂与暮色礼宾街景'
  },
  {
    id: 'street-office',
    group: 'street-landmark',
    name: '甲级写字楼园区入口',
    category: '写字楼园区',
    tag: 'CBD 石材裙楼 · 玻璃雨棚',
    description: '现代甲级写字楼/总部科创园区主入口裙楼立面，挑高暖灰干挂莱姆石空白冠名墙、钢爪玻璃雨棚、双旋转大门与广场罗汉松台阶。',
    imageUrl: STREET_BASE + 'street-office.jpg',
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
      'authentic modern Chinese CBD Grade-A corporate office tower and tech park headquarters podium main entrance featuring a monumental blank warm-grey limestone architectural fascia panel above a cantilevered clear glass canopy, twin glass revolving doors revealing a warm marble lobby, wide granite steps, and landscaped plaza',
    promptZh:
      '真实现代甲级写字楼/企业总部园区主入口裙楼，挑高暖灰石材空白冠名墙、悬挑玻璃雨棚、双旋转玻璃门与宽阔花岗岩广场台阶'
  },
  {
    id: 'street-mart',
    group: 'street-landmark',
    name: '中国社区沿街底商实景',
    category: '社区底商',
    tag: '真实沿街商铺 · 烟火气',
    description: '高度还原国内真实沿街临街底商：二层住宅空调百叶、宽幅深灰铝塑板空招牌、推拉玻璃门、花岗岩台阶与盲道人行砖。',
    imageUrl: STREET_BASE + 'street-mart.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.535,
    boxY: 0.275,
    boxWidth: 0.56,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.74,
    recommendedTime: 'day',
    promptEn:
      'authentic everyday modern Chinese ground-floor commercial streetfront retail shop beneath residential apartment floors with AC louvers, wide dark-grey aluminum composite blank signboard fascia, silver sliding glass doors, granite entrance steps, sidewalk tactile paving tiles, and street trees',
    promptZh:
      '高度真实的中国城市社区沿街临街底商实拍门头，二层住宅外立面与空调格栅、宽幅深灰铝塑板空门头、银框玻璃推拉门、花岗岩台阶与人行道盲道砖'
  },
  {
    id: 'street-blank-shop',
    group: 'street-landmark',
    name: '毛坯招商沿街空铺实景',
    category: '空铺招商',
    tag: '实景空铺提案 · 街边单车',
    description: '超接地气的新交付临街标准空铺（带轨道射灯白墙内景、街边梧桐树、电动车与共享单车），最适合开业前门头方案汇报。',
    imageUrl: STREET_BASE + 'street-blank-shop.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.525,
    boxY: 0.365,
    boxWidth: 0.54,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.72,
    recommendedTime: 'day',
    promptEn:
      'authentic everyday Chinese residential street ground-floor empty newly-renovated retail shopfront with dark grey aluminum panel blank signboard fascia, clean white-walled glass interior with track spotlights, granite threshold steps, parked silver electric scooter, shared bicycles, and plane tree on the sidewalk',
    promptZh:
      '超真实国内临街标准招商空铺实景，深灰铝塑板空门头、全透明白墙轨道灯内景、街边梧桐树、电动车与共享单车'
  },
  {
    id: 'street-supermarket',
    group: 'street-landmark',
    name: '三开间宽幅商超连锁门头',
    category: '商超连锁',
    tag: '超宽三开间 · 连锁大门头',
    description: '超宽三开间沿街大底商（适合连锁超市、银行网点、母婴店、烟酒茶行与大型连锁品牌），整幅通长深灰铝板空门头。',
    imageUrl: STREET_BASE + 'street-supermarket.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.515,
    boxY: 0.275,
    boxWidth: 0.68,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.74,
    recommendedTime: 'day',
    promptEn:
      'authentic wide three-bay Chinese ground-floor commercial retail storefront suitable for supermarket or chain flagship with an extra-wide continuous dark grey aluminum composite blank signboard fascia, central double glass doors flanked by large display windows, granite entrance steps, and tiled urban sidewalk',
    promptZh:
      '真实国内三开间超宽幅临街大底商实拍门头，通长深灰铝塑板空白大门头、宽阔玻璃双门与两侧大橱窗、花岗岩台阶与人行道'
  },
  {
    id: 'street-realestate',
    group: 'street-landmark',
    name: '房产金融临街商务底商',
    category: '房产金融',
    tag: '海军蓝板 · 临街双间',
    description: '城市主干道标准临街双开间商务门头（适配房产中介、金融理财、财税律所、连锁服务），深海军蓝无缝铝板配银边、发光空白橱窗挂架与洽谈办公内景。',
    imageUrl: STREET_BASE + 'street-realestate.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.5,
    boxY: 0.316,
    boxWidth: 0.56,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.74,
    recommendedTime: 'day',
    promptEn:
      'authentic modern two-bay Chinese urban avenue real estate brokerage and financial advisory retail storefront featuring a wide continuous matte deep corporate navy-blue aluminum composite blank fascia with slim silver top and bottom edge trim, central silver double glass doors flanked by symmetrical clear glass windows with blank illuminated acrylic display frames, bright white consultation desks inside, and wide grey granite steps',
    promptZh:
      '真实国内城市林荫主干道房产中介与金融商务临街双开间门头，深海军蓝无缝铝板空招牌配银色收边、透明玻璃双门与对称发光挂屏橱窗、白色办公洽谈内景'
  },
  {
    id: 'street-corner-finance',
    group: 'street-landmark',
    name: '十字街角独栋深蓝底商',
    category: '街角旗舰',
    tag: '钻石拐角 · 四挂屏橱窗',
    description: '正对城市十字路口的黄金钻石拐角独栋商铺（适合银行支行、大型房产/保险机构、政务便民中心与连锁拐角旗舰店），整幅深蓝铝板门头配四幅空白发光挂屏。',
    imageUrl: STREET_BASE + 'street-corner-finance.jpg',
    aspectRatio: 16 / 9,
    boxX: 0.502,
    boxY: 0.299,
    boxWidth: 0.56,
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    nightDarken: 0.74,
    recommendedTime: 'day',
    promptEn:
      'authentic prime urban corner commercial flagship retail storefront facing a sunlit tree-lined avenue intersection featuring a wide continuous matte deep navy-blue aluminum composite blank fascia with silver trim, central dark-framed glass double doors flanked by expansive glass windows with four illuminated blank frosted display frames, bright modern consultation office interior, and wide granite corner steps',
    promptZh:
      '真实城市林荫十字路口黄金拐角独栋深蓝底商门头，宽幅深海军蓝铝板空招牌、四幅空白发光橱窗挂架、明亮现代办公内景与双侧绿荫大道街景'
  },
  {
    id: 'street-industrial-park',
    group: 'street-landmark',
    name: '现代科创产业园大门楼',
    category: '企业园区',
    tag: '跨街门楼 · 深灰铝梁',
    description: '现代高新科创产业园/大型企业工厂总部主入口跨街门楼，清水混凝土配银灰铝板双柱、超大深灰阳极氧化铝空白冠名横梁、门卫道闸与研发大楼背景。',
    imageUrl: STREET_BASE + 'street-industrial-park.jpg',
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
      'authentic grand modern Chinese high-tech industrial park and corporate manufacturing headquarters main entrance gatehouse arch on a clear sunny day featuring a monumental flat matte dark slate-grey anodized aluminum blank spanning fascia beam, architectural concrete and brushed silver aluminum piers, integrated glass guardhouse, automated stainless-steel barrier arms, landscaped boulevard, and modern glass R&D buildings behind',
    promptZh:
      '真实现代高新科创产业园及企业总部主入口跨街大门门楼，超大平整深灰铝单板空白冠名横梁、清水混凝土银铝立柱、玻璃门卫道闸与晴空现代研发厂区'
  }
]

export function getStreetScenePresetById(id?: string): StreetScenePreset | undefined {
  if (!id) return undefined
  return STREET_SCENE_PRESETS.find((item) => item.id === id)
}
