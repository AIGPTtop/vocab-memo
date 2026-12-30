/**
 * Offline fallback etymology roots, curated confusable word groups,
 * string similarity (Levenshtein), and optional demo vocabulary list.
 */

export const COMMON_PREFIXES = [
  ['un-', '不，非，相反'], ['in-', '不，向内'], ['im-', '不，向内'], ['il-', '不，非'],
  ['ir-', '不，非'], ['dis-', '不，分开，去掉'], ['non-', '非，无'], ['mis-', '错误，坏'],
  ['re-', '再，重新，回'], ['pre-', '在…之前'], ['pro-', '向前，赞成'], ['post-', '在…之后'],
  ['sub-', '在…下面，次级'], ['super-', '超，在…上面'], ['trans-', '跨越，转移'], ['inter-', '在…之间'],
  ['intra-', '在…内部'], ['ex-', '向外，前任'], ['de-', '向下，去除，否定'], ['en-', '使…，进入'],
  ['em-', '使…，进入'], ['co-', '共同，一起'], ['com-', '共同，一起'], ['con-', '共同，一起'],
  ['cor-', '共同，加强'], ['col-', '共同，一起'], ['anti-', '反，对抗'], ['auto-', '自己，自动'],
  ['bi-', '二，双'], ['multi-', '多'], ['over-', '过度，在…上'], ['under-', '不足，在…下'],
  ['out-', '超过，向外'], ['fore-', '在前面，预先'], ['semi-', '半'], ['micro-', '微小'],
  ['macro-', '宏观，大'], ['tele-', '远距离'], ['syn-', '共同，同时'], ['sym-', '共同，同时'],
  ['extra-', '超出，额外'], ['counter-', '相反，对抗'], ['bi-', '双'], ['tri-', '三'],
];

export const COMMON_ROOTS = [
  ['spect', '看'], ['spic', '看'], ['vid', '看'], ['vis', '看'], ['opt', '看/选择'],
  ['aud', '听'], ['dic', '说'], ['dict', '说'], ['loc', '说/地方'], ['log', '言辞，学科'],
  ['scrib', '写'], ['script', '写'], ['graph', '写，画'], ['gram', '写，字母'],
  ['port', '拿，运'], ['fer', '带来，承载'], ['duc', '引导'], ['duct', '引导'],
  ['mit', '送，发'], ['miss', '送，发'], ['ject', '投，扔'], ['tract', '拉，抽'],
  ['press', '压'], ['pend', '悬挂，花费'], ['pens', '悬挂，称量'], ['pos', '放，置'],
  ['pon', '放，置'], ['sta', '站立'], ['stat', '站立，状态'], ['sist', '站立，坚持'],
  ['spond', '承诺，回答'], ['respond', '回应'], ['vert', '转'], ['vers', '转'],
  ['volv', '卷，转'], ['volut', '卷，转'], ['rupt', '破，断'], ['fract', '碎，断'],
  ['form', '形状，形成'], ['struct', '建造'], ['cre', '创造，生长'], ['fact', '做'],
  ['fect', '做'], ['fic', '做'], ['cap', '抓，拿，头'], ['cept', '抓，拿'],
  ['ceive', '抓，拿'], ['ten', '持，握'], ['tain', '持，握'], ['tend', '伸展，趋向'],
  ['tens', '伸展'], ['cede', '走，让步'], ['ceed', '走'], ['cess', '走，去'],
  ['grad', '步，级'], ['gress', '步，走'], ['mov', '移动'], ['mot', '动'],
  ['mob', '动'], ['cur', '跑，关心'], ['cours', '跑，过程'], ['pel', '推，驱'],
  ['puls', '推'], ['sent', '感觉'], ['sens', '感觉'], ['path', '情感，病'],
  ['phil', '爱'], ['bio', '生命'], ['viv', '活'], ['vit', '生命'],
  ['chron', '时间'], ['temp', '时间'], ['ann', '年'], ['cred', '相信'],
  ['fid', '信任'], ['ver', '真实'], ['jud', '判断'], ['jur', '法律'],
  ['leg', '法律/读'], ['lect', '选择，读'], ['gen', '出生，产生'], ['nat', '出生'],
  ['fin', '结束，界限'], ['term', '界限，术语'], ['lim', '限制'], ['equ', '相等'],
  ['simil', '相似'], ['alter', '改变，其他'], ['nov', '新'], ['val', '价值，强壮'],
  ['flu', '流动'], ['clar', '清楚'], ['luc', '光'], ['lum', '光'],
  ['sil', '跳，跃'], ['adapt', '适应'], ['exist', '存在'], ['warn', '警告'],
  ['will', '意愿'], ['find', '发现'], ['train', '训练'], ['engin', '引擎，设计'],
  ['hemer', '一天（希腊）'], ['ephem', '短暂的'], ['morph', '形态'], ['nom', '法则，名称'],
  ['rect', '直，正'], ['reg', '统治，规则'], ['sign', '标记'], ['soc', '社会，同伴'],
  ['sol', '单独/太阳'], ['spec', '看，种类'], ['spir', '呼吸，精神'], ['test', '测试，证明'],
];

export const COMMON_SUFFIXES = [
  ['-tion', 'n. 动作、状态或结果'], ['-sion', 'n. 动作或状态'], ['-ation', 'n. 行为、过程'],
  ['-ment', 'n. 行为、结果或机构'], ['-ness', 'n. 性质或状态'], ['-ity', 'n. 性质或状态'],
  ['-ance', 'n. 性质或行为'], ['-ence', 'n. 性质或行为'], ['-ship', 'n. 关系、身份'],
  ['-hood', 'n. 时期、状态'], ['-ism', 'n. 主义、学说'], ['-ist', 'n. 从事…的人'],
  ['-er', 'n. 人或物'], ['-or', 'n. 人或物'], ['-ee', 'n. 受动者'],
  ['-able', 'adj. 可…的'], ['-ible', 'adj. 可…的'], ['-al', 'adj. …的 / n. 行为'],
  ['-ial', 'adj. …的'], ['-ful', 'adj. 充满…的'], ['-less', 'adj. 无…的'],
  ['-ous', 'adj. 具有…性质的'], ['-ive', 'adj. 有…倾向的'], ['-ic', 'adj. …的'],
  ['-ical', 'adj. …的'], ['-ary', 'adj. …的 / n. 场所'], ['-ory', 'adj. …的 / n. 场所'],
  ['-ant', 'adj. …的 / n. 人或物'], ['-ent', 'adj. …的 / n. 人或物'], ['-ing', 'adj./n. 正在…的；行为'],
  ['-ed', 'adj. …的（被动或状态）'], ['-ly', 'adv. …地'], ['-ize', 'v. 使…化'],
  ['-ise', 'v. 使…化'], ['-ify', 'v. 使成为'], ['-ate', 'v. 使… / adj. …的'],
  ['-en', 'v. 使变得'], ['-ward', 'adv./adj. 向…'], ['-logy', 'n. …学'],
];

/**
 * Curated confusable word groups for high-quality offline fallback distractors.
 * Each entry: { word, pos, zh, reason }
 */
export const CONFUSABLE_GROUPS = [
  [
    { word: 'adapt', pos: 'v.', zh: '适应；改编，改写' },
    { word: 'adopt', pos: 'v.', zh: '采纳；收养，领养' },
    { word: 'adept', pos: 'adj.', zh: '熟练的，内行的' },
    { word: 'adjust', pos: 'v.', zh: '调整，校准；适应' },
  ],
  [
    { word: 'affect', pos: 'v.', zh: '影响；打动；假装' },
    { word: 'effect', pos: 'n.', zh: '效果，影响；结果' },
    { word: 'effort', pos: 'n.', zh: '努力，尝试，精力' },
    { word: 'afford', pos: 'v.', zh: '负担得起；提供' },
  ],
  [
    { word: 'compliment', pos: 'n./v.', zh: '称赞，恭维，致敬' },
    { word: 'complement', pos: 'n./v.', zh: '补充，补足，配对' },
    { word: 'implement', pos: 'v./n.', zh: '实施，执行；工具' },
    { word: 'supplement', pos: 'n./v.', zh: '增补，附录，补充剂' },
  ],
  [
    { word: 'principal', pos: 'adj./n.', zh: '主要的；校长；本金' },
    { word: 'principle', pos: 'n.', zh: '原则，原理，准则' },
    { word: 'discipline', pos: 'n.', zh: '纪律，学科，训练' },
    { word: 'participate', pos: 'v.', zh: '参与，参加' },
  ],
  [
    { word: 'corresponding', pos: 'adj.', zh: '符合的，相应的' },
    { word: 'consecutive', pos: 'adj.', zh: '连续的，连贯的' },
    { word: 'contemporary', pos: 'adj.', zh: '当代的，同时代的' },
    { word: 'controversial', pos: 'adj.', zh: '有争议的，引起争论的' },
  ],
  [
    { word: 'correspond', pos: 'v.', zh: '符合，对应；通信' },
    { word: 'respond', pos: 'v.', zh: '回应，答复，响应' },
    { word: 'corporate', pos: 'adj.', zh: '公司的，法人的，共同的' },
    { word: 'cooperate', pos: 'v.', zh: '合作，协作，配合' },
  ],
  [
    { word: 'stationery', pos: 'n.', zh: '文具，信纸信封' },
    { word: 'stationary', pos: 'adj.', zh: '静止的，固定的' },
    { word: 'customary', pos: 'adj.', zh: '习惯的，惯例的' },
    { word: 'temporary', pos: 'adj.', zh: '暂时的，临时的' },
  ],
  [
    { word: 'emigrate', pos: 'v.', zh: '移出，迁居国外' },
    { word: 'immigrate', pos: 'v.', zh: '移入，迁入他国' },
    { word: 'migrate', pos: 'v.', zh: '迁徙，移居，迁移' },
    { word: 'integrate', pos: 'v.', zh: '整合，融入，一体化' },
  ],
  [
    { word: 'desert', pos: 'n./v.', zh: '沙漠；遗弃，舍弃' },
    { word: 'dessert', pos: 'n.', zh: '甜点，饭后甜食' },
    { word: 'deserve', pos: 'v.', zh: '应得，值得' },
    { word: 'preserve', pos: 'v.', zh: '保护，保存，维护' },
  ],
  [
    { word: 'expect', pos: 'v.', zh: '期待，预料，指望' },
    { word: 'except', pos: 'prep.', zh: '除…之外' },
    { word: 'accept', pos: 'v.', zh: '接受，认可，同意' },
    { word: 'aspect', pos: 'n.', zh: '方面，层面；外貌' },
  ],
  [
    { word: 'economic', pos: 'adj.', zh: '经济的，经济学的' },
    { word: 'economical', pos: 'adj.', zh: '节约的，经济的，实惠的' },
    { word: 'academic', pos: 'adj.', zh: '学术的，学院的' },
    { word: 'dynamic', pos: 'adj.', zh: '动态的，有活力的' },
  ],
  [
    { word: 'historic', pos: 'adj.', zh: '有历史意义的，重要的' },
    { word: 'historical', pos: 'adj.', zh: '历史的，史学的' },
    { word: 'hysterical', pos: 'adj.', zh: '歇斯底里的，情绪失控的' },
    { word: 'theoretical', pos: 'adj.', zh: '理论上的，假设的' },
  ],
  [
    { word: 'sensible', pos: 'adj.', zh: '明智的，合情理的' },
    { word: 'sensitive', pos: 'adj.', zh: '敏感的，易受影响的' },
    { word: 'sensory', pos: 'adj.', zh: '感觉的，感官的' },
    { word: 'sentimental', pos: 'adj.', zh: '多愁善感的，情感的' },
  ],
  [
    { word: 'respectable', pos: 'adj.', zh: '体面的，值得尊敬的' },
    { word: 'respective', pos: 'adj.', zh: '各自的，分别的' },
    { word: 'respectful', pos: 'adj.', zh: '恭敬的，有礼貌的' },
    { word: 'responsible', pos: 'adj.', zh: '负责任的，可靠的' },
  ],
  [
    { word: 'assume', pos: 'v.', zh: '假定，设想；承担' },
    { word: 'consume', pos: 'v.', zh: '消耗，消费，吃喝' },
    { word: 'resume', pos: 'v./n.', zh: '重新开始；简历' },
    { word: 'presume', pos: 'v.', zh: '推定，假定；擅自' },
  ],
  [
    { word: 'confirm', pos: 'v.', zh: '确认，证实，批准' },
    { word: 'conform', pos: 'v.', zh: '遵守，顺从，一致' },
    { word: 'inform', pos: 'v.', zh: '通知，告知，通报' },
    { word: 'reform', pos: 'v./n.', zh: '改革，改善，改造' },
  ],
  [
    { word: 'expand', pos: 'v.', zh: '扩大，扩张，展开' },
    { word: 'expend', pos: 'v.', zh: '花费，耗费，消耗' },
    { word: 'extend', pos: 'v.', zh: '延长，延伸，提供' },
    { word: 'exceed', pos: 'v.', zh: '超过，超出，胜过' },
  ],
  [
    { word: 'finding', pos: 'n.', zh: '研究结果，发现；判决' },
    { word: 'funding', pos: 'n.', zh: '资金，经费，拨款' },
    { word: 'binding', pos: 'adj./n.', zh: '有约束力的；装订' },
    { word: 'grinding', pos: 'adj./n.', zh: '磨人的，刺耳的；研磨' },
  ],
  [
    { word: 'training', pos: 'n.', zh: '培训，训练；锻炼' },
    { word: 'draining', pos: 'adj.', zh: '耗费精力的；排水的' },
    { word: 'straining', pos: 'n./adj.', zh: '紧绷的；拉伤，过滤' },
    { word: 'trailing', pos: 'adj.', zh: '拖在后面的，落后的' },
  ],
  [
    { word: 'willing', pos: 'adj.', zh: '乐意的，自愿的，热心的' },
    { word: 'wailing', pos: 'adj.', zh: '哀号的，痛哭的' },
    { word: 'winning', pos: 'adj.', zh: '获胜的，迷人的' },
    { word: 'chilling', pos: 'adj.', zh: '令人寒心的，冰冷的' },
  ],
  [
    { word: 'existing', pos: 'adj.', zh: '目前的，现存的，现行的' },
    { word: 'exciting', pos: 'adj.', zh: '令人兴奋的，激动的' },
    { word: 'exhausting', pos: 'adj.', zh: '令人筋疲力尽的' },
    { word: 'exacting', pos: 'adj.', zh: '要求严格的，苛刻的' },
  ],
  [
    { word: 'missing', pos: 'adj.', zh: '找不到的；失踪的，缺失的' },
    { word: 'misleading', pos: 'adj.', zh: '误导性的，引人误解的' },
    { word: 'passing', pos: 'adj.', zh: '短暂的，路过的；及格的' },
    { word: 'pressing', pos: 'adj.', zh: '紧迫的，迫切的，紧急的' },
  ],
  [
    { word: 'engineering', pos: 'n.', zh: '工程，工程设计，工程学' },
    { word: 'pioneering', pos: 'adj.', zh: '开创性的，先驱的' },
    { word: 'endeavoring', pos: 'n.', zh: '努力，尝试，尽力' },
    { word: 'enduring', pos: 'adj.', zh: '持久的，耐久的' },
  ],
  [
    { word: 'warning', pos: 'n./adj.', zh: '预警，提醒，警告；告诫的' },
    { word: 'warming', pos: 'n./adj.', zh: '变暖，加热；温暖的' },
    { word: 'wearing', pos: 'adj.', zh: '令人疲惫的，磨损的' },
    { word: 'warring', pos: 'adj.', zh: '交战的，敌对的' },
  ],
  [
    { word: 'ephemeral', pos: 'adj.', zh: '短暂的，转瞬即逝的' },
    { word: 'eternal', pos: 'adj.', zh: '永恒的，永久的，不朽的' },
    { word: 'external', pos: 'adj.', zh: '外部的，外在的，对外的' },
    { word: 'ethereal', pos: 'adj.', zh: '空灵的，超凡的，轻盈的' },
  ],
  [
    { word: 'resilient', pos: 'adj.', zh: '有韧性的，能迅速恢复的' },
    { word: 'reluctant', pos: 'adj.', zh: '不情愿的，勉强的' },
    { word: 'redundant', pos: 'adj.', zh: '多余的，冗余的，被解雇的' },
    { word: 'resident', pos: 'n./adj.', zh: '居民，住户；常驻的' },
  ],
  [
    { word: 'consistent', pos: 'adj.', zh: '一致的，始终如一的' },
    { word: 'persistent', pos: 'adj.', zh: '坚持不懈的，持续的' },
    { word: 'insistent', pos: 'adj.', zh: '坚持的，执意的，固执的' },
    { word: 'resistant', pos: 'adj.', zh: '抵抗的，耐…的，反抗的' },
  ],
  [
    { word: 'preserve', pos: 'v.', zh: '保护，保存，维持' },
    { word: 'reserve', pos: 'v./n.', zh: '预订，保留；保护区' },
    { word: 'observe', pos: 'v.', zh: '观察，注意到；遵守' },
    { word: 'conserve', pos: 'v.', zh: '节约，保护，守恒' },
  ],
  [
    { word: 'perspective', pos: 'n.', zh: '观点，视角；透视法' },
    { word: 'prospective', pos: 'adj.', zh: '预期的，未来的，潜在的' },
    { word: 'retrospective', pos: 'adj.', zh: '回顾的，追溯的' },
    { word: 'respectful', pos: 'adj.', zh: '恭敬的，尊重人的' },
  ],
  [
    { word: 'distinct', pos: 'adj.', zh: '明显的，截然不同的' },
    { word: 'extinct', pos: 'adj.', zh: '灭绝的，绝迹的，熄灭的' },
    { word: 'instinct', pos: 'n.', zh: '本能，直觉，天性' },
    { word: 'district', pos: 'n.', zh: '地区，行政区，区域' },
  ],
  [
    { word: 'altitude', pos: 'n.', zh: '海拔，高度，高处' },
    { word: 'attitude', pos: 'n.', zh: '态度，看法，姿态' },
    { word: 'aptitude', pos: 'n.', zh: '天赋，才能，倾向' },
    { word: 'latitude', pos: 'n.', zh: '纬度；回旋余地，自由' },
  ],
  [
    { word: 'ensure', pos: 'v.', zh: '确保，保证，担保' },
    { word: 'insure', pos: 'v.', zh: '给…投保，确保安全' },
    { word: 'assure', pos: 'v.', zh: '向…保证，使确信' },
    { word: 'endure', pos: 'v.', zh: '忍受，经受；持续' },
  ],
  [
    { word: 'intense', pos: 'adj.', zh: '强烈的，剧烈的，紧张的' },
    { word: 'intensive', pos: 'adj.', zh: '集中的，密集的，强化的' },
    { word: 'extensive', pos: 'adj.', zh: '广泛的，广阔的，大量的' },
    { word: 'expensive', pos: 'adj.', zh: '昂贵的，花钱多的' },
  ],
  [
    { word: 'wander', pos: 'v.', zh: '漫步，徘徊，走神' },
    { word: 'wonder', pos: 'v./n.', zh: '想知道，惊叹；奇迹' },
    { word: 'ponder', pos: 'v.', zh: '沉思，仔细考虑，琢磨' },
    { word: 'render', pos: 'v.', zh: '使成为，提供，渲染' },
  ],
  [
    { word: 'literal', pos: 'adj.', zh: '字面的，逐字的，平实的' },
    { word: 'literary', pos: 'adj.', zh: '文学的，书面的' },
    { word: 'literate', pos: 'adj.', zh: '识字的，有文化修养的' },
    { word: 'liberal', pos: 'adj.', zh: '开明的，自由的，慷慨的' },
  ],
  [
    { word: 'precede', pos: 'v.', zh: '在…之前，先于' },
    { word: 'proceed', pos: 'v.', zh: '继续进行，前行，着手' },
    { word: 'recede', pos: 'v.', zh: '退去，减弱，后退' },
    { word: 'concede', pos: 'v.', zh: '承认，让步，屈服' },
  ],
  [
    { word: 'eligible', pos: 'adj.', zh: '符合条件的，有资格的' },
    { word: 'legible', pos: 'adj.', zh: '清晰易读的，工整的' },
    { word: 'negligible', pos: 'adj.', zh: '微不足道的，可忽略的' },
    { word: 'tangible', pos: 'adj.', zh: '有形的，切实的，明确的' },
  ],
  [
    { word: 'imply', pos: 'v.', zh: '暗示，暗指，意味着' },
    { word: 'infer', pos: 'v.', zh: '推断，推论，猜想' },
    { word: 'apply', pos: 'v.', zh: '申请，应用，涂抹' },
    { word: 'comply', pos: 'v.', zh: '遵守，顺从，遵照' },
  ],
  [
    { word: 'devise', pos: 'v.', zh: '设计，想出，发明' },
    { word: 'advise', pos: 'v.', zh: '建议，劝告，忠告' },
    { word: 'revise', pos: 'v.', zh: '修订，修改，复习' },
    { word: 'despise', pos: 'v.', zh: '鄙视，轻视，嫌弃' },
  ],
  [
    { word: 'counsel', pos: 'n./v.', zh: '建议，忠告；律师' },
    { word: 'council', pos: 'n.', zh: '委员会，理事会，议会' },
    { word: 'cancel', pos: 'v.', zh: '取消，废除，抵消' },
    { word: 'console', pos: 'v./n.', zh: '安慰，慰藉；控制台' },
  ],
  [
    { word: 'access', pos: 'n./v.', zh: '进入，通道，使用权' },
    { word: 'excess', pos: 'n./adj.', zh: '过量，超过；额外的' },
    { word: 'assess', pos: 'v.', zh: '评估，评价，估价' },
    { word: 'process', pos: 'n./v.', zh: '过程，流程；处理' },
  ],
  [
    { word: 'cite', pos: 'v.', zh: '引用，举出，传唤' },
    { word: 'site', pos: 'n.', zh: '地点，网站，遗址' },
    { word: 'sight', pos: 'n.', zh: '视力，视野，景象' },
    { word: 'slight', pos: 'adj.', zh: '轻微的，微小的，纤细的' },
  ],
  [
    { word: 'compose', pos: 'v.', zh: '组成，构成；作曲，写作' },
    { word: 'impose', pos: 'v.', zh: '强加，征收，实施' },
    { word: 'oppose', pos: 'v.', zh: '反对，对抗，抵制' },
    { word: 'expose', pos: 'v.', zh: '暴露，揭露，使接触' },
  ],
  [
    { word: 'decline', pos: 'v./n.', zh: '下降，衰退；婉拒' },
    { word: 'incline', pos: 'v./n.', zh: '倾向于，倾斜；斜坡' },
    { word: 'outline', pos: 'n./v.', zh: '大纲，轮廓；概述' },
    { word: 'deadline', pos: 'n.', zh: '截止日期，最后期限' },
  ],
  [
    { word: 'deduce', pos: 'v.', zh: '演绎，推断，推论' },
    { word: 'induce', pos: 'v.', zh: '诱导，引起，促使' },
    { word: 'reduce', pos: 'v.', zh: '减少，降低，缩减' },
    { word: 'produce', pos: 'v./n.', zh: '生产，产生；农产品' },
  ],
  [
    { word: 'abundant', pos: 'adj.', zh: '丰富的，充裕的，大量的' },
    { word: 'redundant', pos: 'adj.', zh: '多余的，冗余的，繁琐的' },
    { word: 'reluctant', pos: 'adj.', zh: '不情愿的，勉强的' },
    { word: 'dominant', pos: 'adj.', zh: '占主导地位的，强势的' },
  ],
  [
    { word: 'diverse', pos: 'adj.', zh: '多样的，不同的，多元的' },
    { word: 'adverse', pos: 'adj.', zh: '不利的，有害的，相反的' },
    { word: 'reverse', pos: 'v./adj.', zh: '扭转，颠倒；相反的' },
    { word: 'converse', pos: 'v./adj.', zh: '交谈，对话；相反的' },
  ],
  [
    { word: 'vulnerable', pos: 'adj.', zh: '脆弱的，易受伤害的' },
    { word: 'valuable', pos: 'adj.', zh: '宝贵的，有价值的' },
    { word: 'variable', pos: 'adj./n.', zh: '多变的；变量' },
    { word: 'viable', pos: 'adj.', zh: '可行的，能存活的' },
  ],
];

// Fallback generic pool when no group or similar word exists
export const GENERIC_DISTRACTORS_BY_POS = {
  adj: [
    { zh: 'adj. 连续的，连贯的', confusedWith: 'consecutive', reason: '常见高频形容词干扰项' },
    { zh: 'adj. 显著的，突出的', confusedWith: 'prominent', reason: '常见高频形容词干扰项' },
    { zh: 'adj. 暂时的，临时的', confusedWith: 'temporary', reason: '常见高频形容词干扰项' },
    { zh: 'adj. 模糊的，含糊的', confusedWith: 'ambiguous', reason: '常见高频形容词干扰项' },
    { zh: 'adj. 充足的，丰富的', confusedWith: 'ample', reason: '常见高频形容词干扰项' },
    { zh: 'adj. 谨慎的，小心的', confusedWith: 'cautious', reason: '常见高频形容词干扰项' },
  ],
  n: [
    { zh: 'n. 倾向，趋势，偏好', confusedWith: 'tendency', reason: '常见高频名词干扰项' },
    { zh: 'n. 资金，经费，拨款', confusedWith: 'funding', reason: '常见高频名词干扰项' },
    { zh: 'n. 冲突，矛盾，争端', confusedWith: 'conflict', reason: '常见高频名词干扰项' },
    { zh: 'n. 策略，战略，方针', confusedWith: 'strategy', reason: '常见高频名词干扰项' },
    { zh: 'n. 前提，假设，依据', confusedWith: 'premise', reason: '常见高频名词干扰项' },
    { zh: 'n. 限制，约束，规定', confusedWith: 'constraint', reason: '常见高频名词干扰项' },
  ],
  v: [
    { zh: 'v. 促进，推动，晋升', confusedWith: 'promote', reason: '常见高频动词干扰项' },
    { zh: 'v. 维持，保持，维修', confusedWith: 'maintain', reason: '常见高频动词干扰项' },
    { zh: 'v. 评估，评价，估量', confusedWith: 'evaluate', reason: '常见高频动词干扰项' },
    { zh: 'v. 放弃，抛弃，终止', confusedWith: 'abandon', reason: '常见高频动词干扰项' },
    { zh: 'v. 限制，约束，限定', confusedWith: 'restrict', reason: '常见高频动词干扰项' },
    { zh: 'v. 缓解，减轻，缓和', confusedWith: 'alleviate', reason: '常见高频动词干扰项' },
  ],
  adv: [
    { zh: 'adv. 显著地，大幅度地', confusedWith: 'significantly', reason: '常见高频副词干扰项' },
    { zh: 'adv. 最终，终于，归根结底', confusedWith: 'ultimately', reason: '常见高频副词干扰项' },
    { zh: 'adv. 恰当地，适当地', confusedWith: 'appropriately', reason: '常见高频副词干扰项' },
    { zh: 'adv. 相对地，比较而言', confusedWith: 'relatively', reason: '常见高频副词干扰项' },
  ],
};

export function levenshtein(a, b) {
  const s = String(a || '').toLowerCase();
  const t = String(b || '').toLowerCase();
  if (s === t) return 0;
  if (!s.length) return t.length;
  if (!t.length) return s.length;

  const prev = new Array(t.length + 1);
  const curr = new Array(t.length + 1);
  for (let j = 0; j <= t.length; j += 1) prev[j] = j;

  for (let i = 1; i <= s.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= t.length; j += 1) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= t.length; j += 1) prev[j] = curr[j];
  }
  return prev[t.length];
}

export function analyzeWordRoots(word) {
  const lower = String(word || '').toLowerCase().trim();
  const parts = [];
  let matchedPrefix = '';
  let matchedSuffix = '';

  for (const [pref, meaning] of COMMON_PREFIXES) {
    const clean = pref.replace('-', '');
    if (lower.startsWith(clean) && lower.length - clean.length >= 3) {
      if (clean.length > matchedPrefix.length) {
        matchedPrefix = clean;
        parts[0] = `${pref}（${meaning}）`;
      }
    }
  }

  for (const [suf, meaning] of COMMON_SUFFIXES) {
    const clean = suf.replace('-', '');
    if (lower.endsWith(clean) && lower.length - clean.length >= 3) {
      if (clean.length > matchedSuffix.length) {
        matchedSuffix = clean;
        parts[2] = `${suf}（${meaning}）`;
      }
    }
  }

  const core = lower.slice(matchedPrefix.length, matchedSuffix ? lower.length - matchedSuffix.length : undefined);
  for (const [root, meaning] of COMMON_ROOTS) {
    if (lower.includes(root) && root.length >= 3) {
      parts[1] = `${root}（${meaning}）`;
      break;
    }
  }

  const filtered = parts.filter(Boolean);
  if (filtered.length > 0) {
    return filtered.join(' + ');
  }
  return core.length >= 3 ? `词干 ${core}（离线未匹配到词根，可在设置中开启 AI 解析获取深度拆解）` : '可在编辑框补充词根与记忆法';
}

export function normalizePosKey(pos) {
  const p = String(pos || '').toLowerCase();
  if (p.includes('adj')) return 'adj';
  if (p.includes('adv')) return 'adv';
  if (p.includes('v')) return 'v';
  if (p.includes('n')) return 'n';
  return 'adj';
}

export function generateFallbackDistractors(word, posHint = '', correctMeaning = '', existingWords = []) {
  const lower = String(word || '').toLowerCase().trim();
  const cleanCorrect = String(correctMeaning || '').replace(/\s+/g, '');
  const results = [];
  const usedZh = new Set([cleanCorrect]);

  const pushCandidate = (zh, confusedWith, reason) => {
    const normalized = String(zh || '').trim();
    const key = normalized.replace(/\s+/g, '');
    if (!normalized || usedZh.has(key)) return false;
    usedZh.add(key);
    results.push({ zh: normalized, confusedWith: confusedWith || '', reason: reason || '' });
    return true;
  };

  // 1. Curated confusable groups
  for (const group of CONFUSABLE_GROUPS) {
    if (group.some((item) => item.word.toLowerCase() === lower)) {
      for (const item of group) {
        if (item.word.toLowerCase() !== lower) {
          pushCandidate(
            `${item.pos} ${item.zh}`,
            item.word,
            `与 ${lower} 拼写/构词相近，易混淆`,
          );
          if (results.length >= 3) return results;
        }
      }
    }
  }

  // 2. Nearest spelling neighbors from user's own dictionary
  if (Array.isArray(existingWords) && existingWords.length > 0) {
    const scored = existingWords
      .filter((w) => w && !w.deleted && w.word && w.word.toLowerCase() !== lower && w.shortMeaning)
      .map((w) => ({
        w,
        dist: levenshtein(lower, w.word.toLowerCase()),
        sameStart: w.word.toLowerCase()[0] === lower[0] ? -0.5 : 0,
      }))
      .sort((a, b) => a.dist + a.sameStart - (b.dist + b.sameStart));

    for (const item of scored) {
      pushCandidate(
        item.w.shortMeaning,
        item.w.word,
        `来自你的词典，与 ${lower} 形近（编辑距离 ${item.dist}）`,
      );
      if (results.length >= 3) return results;
    }
  }

  // 3. Nearest spelling neighbors across all curated confusable entries
  const flatCurated = CONFUSABLE_GROUPS.flat()
    .filter((item) => item.word.toLowerCase() !== lower)
    .map((item) => ({
      item,
      dist: levenshtein(lower, item.word.toLowerCase()),
      sameStart: item.word.toLowerCase()[0] === lower[0] ? -0.8 : 0,
    }))
    .sort((a, b) => a.dist + a.sameStart - (b.dist + b.sameStart));

  for (const { item, dist } of flatCurated) {
    if (dist <= Math.max(4, Math.floor(lower.length * 0.55))) {
      pushCandidate(`${item.pos} ${item.zh}`, item.word, `形近易混词（${item.word}）`);
      if (results.length >= 3) return results;
    }
  }

  // 4. Generic pool matching POS
  const posKey = normalizePosKey(posHint || correctMeaning);
  const pool = GENERIC_DISTRACTORS_BY_POS[posKey] || GENERIC_DISTRACTORS_BY_POS.adj;
  for (const item of pool) {
    pushCandidate(item.zh, item.confusedWith, item.reason);
    if (results.length >= 3) return results;
  }

  // Final safety fill
  for (const groupPool of Object.values(GENERIC_DISTRACTORS_BY_POS)) {
    for (const item of groupPool) {
      pushCandidate(item.zh, item.confusedWith, item.reason);
      if (results.length >= 3) return results;
    }
  }

  return results.slice(0, 3);
}

/**
 * Curated demo vocabulary list (mirrors the reference screenshot words + confusable words).
 */
export function buildDemoWords(todayStr) {
  const prevDate = shiftDate(todayStr, -1);
  const base = [
    {
      word: 'corresponding',
      phoneticUS: '/ˌkɔːrəˈspɑːndɪŋ/',
      phoneticUK: '/ˌkɒrəˈspɒndɪŋ/',
      meanings: [{ pos: 'adj.', zh: '符合的，相应的，对应的' }],
      shortMeaning: 'adj. 符合的，相应的',
      etymology: {
        roots: 'cor-（共同）+ respond（回应）+ -ing（形容词后缀）',
        mnemonic: '双方共同(cor-)作出回应(respond) → 彼此对应、相应的。',
        notes: '常搭配 corresponding to / with。',
      },
      examples: [
        { en: 'Please write down your answers in the corresponding boxes.', zh: '请在相应的方框中填写你的答案。' },
      ],
      distractors: [
        { zh: 'adj. 连续的，连贯的', confusedWith: 'consecutive', reason: '同样以 con-/cor- 开头且长度相近，阅读中易混。' },
        { zh: 'adj. 当代的，同时代的', confusedWith: 'contemporary', reason: '均含“共同(co-/con-)”前缀，词形接近。' },
        { zh: 'adj. 负责任的，可靠的', confusedWith: 'responsible', reason: '共享词根 spond（回应/承诺），极易看错意思。' },
      ],
      learnedDates: [todayStr],
    },
    {
      word: 'finding',
      phoneticUS: '/ˈfaɪndɪŋ/',
      phoneticUK: '/ˈfaɪndɪŋ/',
      meanings: [{ pos: 'n.', zh: '研究结果，发现；判决' }],
      shortMeaning: 'n. 研究结果，发现；判决',
      etymology: {
        roots: 'find（发现）+ -ing（名词后缀）',
        mnemonic: '经过调查“找到(find)”的东西 → 研究发现、调查结果。',
        notes: '表示“调查/研究结果”时常用复数 findings。',
      },
      examples: [
        { en: 'The key findings of the survey were published yesterday.', zh: '该调查的主要结果已于昨天公布。' },
      ],
      distractors: [
        { zh: 'n. 资金，经费，拨款', confusedWith: 'funding', reason: '仅中间一个元音 i/u 不同（finding vs funding）。' },
        { zh: 'n. 装订，束缚，捆绑', confusedWith: 'binding', reason: '仅首字母 f/b 不同，易发生视觉错读。' },
        { zh: 'n. 研磨，磨削，苦差事', confusedWith: 'grinding', reason: '词尾均为 -inding，拼写相似度极高。' },
      ],
      learnedDates: [todayStr],
    },
    {
      word: 'training',
      phoneticUS: '/ˈtreɪnɪŋ/',
      phoneticUK: '/ˈtreɪnɪŋ/',
      meanings: [{ pos: 'n.', zh: '培训，训练；体育训练，锻炼' }],
      shortMeaning: 'n. 培训，训练；体育训练，锻炼',
      etymology: {
        roots: 'train（拉，引导，训练）+ -ing（名词后缀）',
        mnemonic: '把人像列车(train)一样一步步引入正轨 → 培训、训练。',
        notes: '常用搭配：on-the-job training（在职培训）。',
      },
      examples: [
        { en: 'All new staff receive two weeks of safety training.', zh: '所有新员工都要接受两周的安全培训。' },
      ],
      distractors: [
        { zh: 'adj. 耗费精力的，使人疲惫的', confusedWith: 'draining', reason: '仅首字母 t/d 不同（training vs draining）。' },
        { zh: 'adj. 拖在后面的，落后的', confusedWith: 'trailing', reason: '仅末尾辅音 n/l 不同，快速阅读极易混淆。' },
        { zh: 'n. 紧张，压力，拉伤', confusedWith: 'strain', reason: '多一个 s 的同源近形词，含义偏向“拉紧/劳损”。' },
      ],
      learnedDates: [todayStr],
    },
    {
      word: 'willing',
      phoneticUS: '/ˈwɪlɪŋ/',
      phoneticUK: '/ˈwɪlɪŋ/',
      meanings: [{ pos: 'adj.', zh: '乐意的；自愿的，热心的' }],
      shortMeaning: 'adj. 乐意的；自愿的，热心的',
      etymology: {
        roots: 'will（意愿，决心）+ -ing（形容词后缀）',
        mnemonic: '心里有“意愿(will)”去做 → 乐意的，自愿的。',
        notes: '常用结构：be willing to do sth.。',
      },
      examples: [
        { en: 'She is always willing to help her classmates.', zh: '她总是乐于帮助同学。' },
      ],
      distractors: [
        { zh: 'adj. 获胜的，迷人的', confusedWith: 'winning', reason: '双写辅音 ll/nn 视觉相近，首尾一致。' },
        { zh: 'adj. 令人寒心的，冰冷的', confusedWith: 'chilling', reason: '同样以 -illing 结尾，容易混淆。' },
        { zh: 'adj. 哀号的，痛哭的', confusedWith: 'wailing', reason: '仅元音拼写 i/ai 不同（willing vs wailing）。' },
      ],
      learnedDates: [todayStr],
    },
    {
      word: 'existing',
      phoneticUS: '/ɪɡˈzɪstɪŋ/',
      phoneticUK: '/ɪɡˈzɪstɪŋ/',
      meanings: [{ pos: 'adj.', zh: '目前的，现存的，现行的' }],
      shortMeaning: 'adj. 目前的，现存的，现行的',
      etymology: {
        roots: 'ex-（向外）+ sist（站立）+ -ing（形容词后缀）',
        mnemonic: '站立(sist)在世间显现出来(ex-) → 存在的、现存的。',
        notes: '常置于名词前作定语：existing laws（现行法律）。',
      },
      examples: [
        { en: 'We need to improve the existing workflow first.', zh: '我们需要先改进现有的工作流程。' },
      ],
      distractors: [
        { zh: 'adj. 令人兴奋的，激动的', confusedWith: 'exciting', reason: 'ex- 开头且长度、尾缀几乎相同（existing vs exciting）。' },
        { zh: 'adj. 令人筋疲力尽的', confusedWith: 'exhausting', reason: '均以 ex- 开头、-sting 结尾，长得很像。' },
        { zh: 'adj. 要求严格的，苛刻的', confusedWith: 'exacting', reason: '形近高频形容词，均含 ex-...-ting 结构。' },
      ],
      learnedDates: [todayStr],
    },
    {
      word: 'missing',
      phoneticUS: '/ˈmɪsɪŋ/',
      phoneticUK: '/ˈmɪsɪŋ/',
      meanings: [{ pos: 'adj.', zh: '（东西）找不到的；（人）失踪的' }],
      shortMeaning: 'adj. （东西）找不到的；（人）失踪的',
      etymology: {
        roots: 'miss（遗失，错过）+ -ing（形容词后缀）',
        mnemonic: '“错过/遗失(miss)”了的状态 → 找不到的，失踪的。',
        notes: 'go missing 表示“失踪，下落不明”。',
      },
      examples: [
        { en: 'Two pages are missing from this printed booklet.', zh: '这本打印的小册子缺了两页。' },
      ],
      distractors: [
        { zh: 'adj. 误导性的，引人误解的', confusedWith: 'misleading', reason: '均以 mis- 开头、-ing 结尾，含义不同。' },
        { zh: 'adj. 短暂的，路过的', confusedWith: 'passing', reason: '仅首字母差异，词形结构几乎相同。' },
        { zh: 'adj. 紧迫的，迫切的', confusedWith: 'pressing', reason: '双 s 加 -ing 的高频形容词，易看花眼。' },
      ],
      learnedDates: [todayStr],
    },
    {
      word: 'engineering',
      phoneticUS: '/ˌendʒɪˈnɪrɪŋ/',
      phoneticUK: '/ˌendʒɪˈnɪərɪŋ/',
      meanings: [{ pos: 'n.', zh: '工程，工程设计' }],
      shortMeaning: 'n. 工程，工程设计',
      etymology: {
        roots: 'en-（进入）+ gen（产生，巧思）+ -eer（人）+ -ing（学科）',
        mnemonic: 'engine（引擎）+ -er（工程师）+ -ing → 工程学，工程设计。',
        notes: 'software engineering（软件工程）。',
      },
      examples: [
        { en: 'She studied civil engineering at university.', zh: '她在大学学习土木工程。' },
      ],
      distractors: [
        { zh: 'adj. 开创性的，先驱的', confusedWith: 'pioneering', reason: '同以 -eering 结尾，词长与节奏相近。' },
        { zh: 'adj. 持久的，耐久的', confusedWith: 'enduring', reason: '均以 en- 开头、-ring 结尾，易混淆。' },
        { zh: 'n. 引擎，发动机，机车', confusedWith: 'engine', reason: '同源名词，但 engineering 指学科/工程设计。' },
      ],
      learnedDates: [prevDate],
    },
    {
      word: 'warning',
      phoneticUS: '/ˈwɔːrnɪŋ/',
      phoneticUK: '/ˈwɔːnɪŋ/',
      meanings: [
        { pos: 'n.', zh: '预警，提醒；警告，告诫' },
        { pos: 'adj.', zh: '警告的，告诫的' },
      ],
      shortMeaning: 'n. 预警，提醒；警告，告诫\nadj. 警告的，告诫的',
      etymology: {
        roots: 'warn（警告，提前告知）+ -ing（名词/形容词后缀）',
        mnemonic: '发出“警告(warn)”的信号 → 预警，提醒。',
        notes: 'warning sign（警示标志）。',
      },
      examples: [
        { en: 'The weather app issued a heavy rain warning.', zh: '天气应用发布了暴雨预警。' },
      ],
      distractors: [
        { zh: 'n. 变暖，加热\nadj. 温暖的', confusedWith: 'warming', reason: '仅一字母之差（warning vs warming）！' },
        { zh: 'adj. 交战的，敌对的', confusedWith: 'warring', reason: '仅中间 n/r 不同，拼写极为接近。' },
        { zh: 'adj. 令人疲惫的，磨损的', confusedWith: 'wearing', reason: '首尾字母相同，容易误读词义。' },
      ],
      learnedDates: [prevDate],
    },
    {
      word: 'adapt',
      phoneticUS: '/əˈdæpt/',
      phoneticUK: '/əˈdæpt/',
      meanings: [{ pos: 'v.', zh: '适应；改编，改写' }],
      shortMeaning: 'v. 适应；改编，改写',
      etymology: {
        roots: 'ad-（去，向）+ apt（适合的）',
        mnemonic: '中间有 a（apt 合适）→ 使自己变合适 → 适应、改编。',
        notes: '辨析：adapt（适应/改编），adopt（收养/采纳），adept（熟练的）。',
      },
      examples: [
        { en: 'It takes time to adapt to a new study routine.', zh: '适应新的学习节奏需要时间。' },
      ],
      distractors: [
        { zh: 'v. 采纳；收养，领养', confusedWith: 'adopt', reason: '超级易混！仅中间字母 a/o 之差（adopt 有 o = option 采纳）。' },
        { zh: 'adj. 熟练的，内行的', confusedWith: 'adept', reason: '仅中间字母 a/e 之差（adept 有 e = expert 专家）。' },
        { zh: 'v. 调整，校准；微调', confusedWith: 'adjust', reason: '近义形近词，adjust 侧重“微调具体参数或物体”。' },
      ],
      learnedDates: [prevDate],
    },
    {
      word: 'ephemeral',
      phoneticUS: '/ɪˈfemərəl/',
      phoneticUK: '/ɪˈfemərəl/',
      meanings: [{ pos: 'adj.', zh: '短暂的，转瞬即逝的' }],
      shortMeaning: 'adj. 短暂的，转瞬即逝的',
      etymology: {
        roots: 'epi-（在…上）+ hemera（一天，希腊词根）+ -al（…的）',
        mnemonic: '只存活“一天(hemera)”的朝生暮死 → 短暂的，转瞬即逝的。',
        notes: '反义词：eternal（永恒的）。',
      },
      examples: [
        { en: 'Fame on social media is often ephemeral.', zh: '社交媒体上的名声往往转瞬即逝。' },
      ],
      distractors: [
        { zh: 'adj. 永恒的，永久的', confusedWith: 'eternal', reason: '反义陷阱！首尾均为 e-...-eral/-ernal。' },
        { zh: 'adj. 外部的，外在的', confusedWith: 'external', reason: '同样以 e- 开头、-al 结尾的高频形容词。' },
        { zh: 'adj. 空灵的，轻盈的', confusedWith: 'ethereal', reason: '与 ephemeral 拼写、发音都非常相近（e-p/t-he-real）。' },
      ],
      learnedDates: [prevDate],
    },
  ];

  const now = new Date().toISOString();
  return base.map((item) => ({
    id: `w_${item.word.toLowerCase()}`,
    word: item.word,
    phoneticUS: item.phoneticUS,
    phoneticUK: item.phoneticUK,
    audioUS: '',
    audioUK: '',
    meanings: item.meanings,
    shortMeaning: item.shortMeaning,
    etymology: item.etymology,
    examples: item.examples,
    distractors: item.distractors,
    learnedDates: item.learnedDates,
    firstLearnedDate: item.learnedDates[0],
    stats: {
      reviewCount: 0,
      correctCount: 0,
      wrongCount: 0,
      spellWrongCount: 0,
      choiceWrongCount: 0,
      streak: 0,
      lastReviewedAt: null,
    },
    createdAt: now,
    updatedAt: now,
    deleted: false,
  }));
}

function shiftDate(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}
