import foolImg from '../assets/tarot/愚者塔罗牌-克莱恩-动画版.png'
import magicianImg from '../assets/tarot/魔术师塔罗牌-佛尔思-成品.png'
import highPriestessImg from '../assets/tarot/女祭司塔罗牌-塞西莉亚-v2.png'
import empressImg from '../assets/tarot/皇后塔罗牌.png'
import emperorImg from '../assets/tarot/皇帝塔罗牌.png'
import hierophantImg from '../assets/tarot/教皇塔罗牌-埃德加.png'
import loversImg from '../assets/tarot/恋人塔罗牌.png'
import chariotImg from '../assets/tarot/战车塔罗牌-罗兰.png'
import strengthImg from '../assets/tarot/力量塔罗牌.png'
import hermitImg from '../assets/tarot/隐者塔罗牌-嘉德丽雅.png'
import wheelImg from '../assets/tarot/命运之轮塔罗牌.png'
import justiceImg from '../assets/tarot/正义塔罗牌-奥黛丽-动画版.png'
import hangedImg from '../assets/tarot/倒吊人塔罗牌-阿尔杰-动画版.png'
import deathImg from '../assets/tarot/死神塔罗牌.png'
import temperanceImg from '../assets/tarot/节制塔罗牌-伊莱亚斯-v2.png'
import devilImg from '../assets/tarot/恶魔塔罗牌.png'
import towerImg from '../assets/tarot/塔塔罗牌.png'
import starImg from '../assets/tarot/星星塔罗牌-伦纳德.png'
import moonImg from '../assets/tarot/月亮塔罗牌-埃姆林.png'
import sunImg from '../assets/tarot/太阳塔罗牌-戴里克-动画版.png'
import judgementImg from '../assets/tarot/审判塔罗牌-休.png'
import worldImg from '../assets/tarot/世界塔罗牌-格尔曼.png'

export const tarotList = [
  { num: 0, roman: '0', name: '愚者', en: 'The Fool', symbol: '起点 · 未知 · 旅程', keywords: '悬崖旅人、白玫瑰、小狗、行囊、晨曦', img: foolImg,
    desc: '你是旅途本身。别人在寻找答案，而你在寻找问题。不必急着变强，先学会往前走——愚者的伟大，在于敢在不知道终点时仍然出发。' },
  { num: 1, roman: 'I', name: '魔术师', en: 'The Magician', symbol: '创造 · 意志 · 转化', keywords: '持杖术士、无限符号、四元素器皿、长桌', img: magicianImg,
    desc: '你的双手能把想法变成现实。桌上摆着所有工具，缺的只是你伸手去拿。相信"我可以"，世界就会为你让路。' },
  { num: 2, roman: 'II', name: '女祭司', en: 'The High Priestess', symbol: '直觉 · 智慧 · 隐秘', keywords: '蒙面女祭司、双柱、月相冠冕、卷轴、帷幕', img: highPriestessImg,
    desc: '你听见别人听不见的声音。答案不在喧闹处，而在你安静时浮现的那一念。学会相信自己，你的直觉比逻辑更早知道答案。' },
  { num: 3, roman: 'III', name: '皇后', en: 'The Empress', symbol: '丰饶 · 滋养 · 生长', keywords: '丰饶女神、麦田、石榴裙、王座、金星符号', img: empressImg,
    desc: '你有让万物生长的能力。无论知识还是情感，被你认真对待的东西都会开花。慢一点，把根扎深，你会长得比谁都快。' },
  { num: 4, roman: 'IV', name: '皇帝', en: 'The Emperor', symbol: '秩序 · 权威 · 结构', keywords: '铁甲君王、石王座、公羊角、权杖与宝球', img: emperorImg,
    desc: '你天生适合建立规则。别人乱成一团时，你能搭出框架。先管好自己，你的秩序就能撑起一片天。' },
  { num: 5, roman: 'V', name: '教皇', en: 'The Hierophant', symbol: '传承 · 教导 · 信仰', keywords: '三重冠祭司、双钥、法典、信徒', img: hierophantImg,
    desc: '你是知识与道理的传递者。你讲给别人听的时候，自己也才真正学会。多教一次，就多懂一分。' },
  { num: 6, roman: 'VI', name: '恋人', en: 'The Lovers', symbol: '抉择 · 联结 · 真心', keywords: '伊甸园、天使、双目相望、苹果树、蛇', img: loversImg,
    desc: '人生的关键在于选择和联结。选对方向，比跑得快更重要；找到同路的人，比一个人冲得更远。' },
  { num: 7, roman: 'VII', name: '战车', en: 'The Chariot', symbol: '意志 · 控制 · 胜利', keywords: '披甲战车手、双马、星冠、凯旋', img: chariotImg,
    desc: '你有把两股相反力量拉向同一方向的意志。别被情绪牵着走，握紧缰绳，你就所向披靡。' },
  { num: 8, roman: 'VIII', name: '力量', en: 'Strength', symbol: '勇气 · 克制 · 温柔之力', keywords: '少女抚狮、无限符号、鲜花冠', img: strengthImg,
    desc: '真正的力量不是碾压，而是温柔地驯服。你越是能在冲动时停下来，就越是不可战胜。' },
  { num: 9, roman: 'IX', name: '隐者', en: 'The Hermit', symbol: '独处 · 内省 · 明灯', keywords: '提灯老者、雪山、手杖、孤星', img: hermitImg,
    desc: '你需要在安静里长大。别怕暂时的孤独，那盏灯照亮的，正是你自己要走的路。' },
  { num: 10, roman: 'X', name: '命运之轮', en: 'Wheel of Fortune', symbol: '循环 · 转机 · 机遇', keywords: '命运巨轮、四圣兽、云中长者、星盘', img: wheelImg,
    desc: '起落是常态，别在低谷时认命。轮子在转，你只要在手边抓住下一次转动。' },
  { num: 11, roman: 'XI', name: '正义', en: 'Justice', symbol: '公正 · 平衡 · 真相', keywords: '持剑持秤者、天平、利剑、紫袍', img: justiceImg,
    desc: '你心里有一杆秤。做事要问心无愧，答应的事就做到。公正待人，也公正待己。' },
  { num: 12, roman: 'XII', name: '倒吊人', en: 'The Hanged Man', symbol: '牺牲 · 换视角 · 等待', keywords: '倒悬之人、光环、十字木架、平静面容', img: hangedImg,
    desc: '有时候停下来、换个角度看，反而更快。暂时的让步不是失败，是更高明的选择。' },
  { num: 13, roman: 'XIII', name: '死神', en: 'Death', symbol: '结束 · 转化 · 蜕变', keywords: '黑甲骑士、白玫瑰旗、落日、镰刀', img: deathImg,
    desc: '每一次结束都是新生的开始。别害怕告别旧的自己，蜕一层皮，你会变得更强。' },
  { num: 14, roman: 'XIV', name: '节制', en: 'Temperance', symbol: '平衡 · 调和 · 耐心', keywords: '双杯天使、水流、一脚入水一脚踏地', img: temperanceImg,
    desc: '你擅长在极端之间找到平衡。慢工出细活，把两件事调和好，比一味求快更长久。' },
  { num: 15, roman: 'XV', name: '恶魔', en: 'The Devil', symbol: '束缚 · 欲望 · 觉察', keywords: '角恶魔、锁链、松垮的囚徒、火把', img: devilImg,
    desc: '困住你的往往是看不见的锁链。看清它，你就已经挣脱了一半。欲望不可怕，被它奴役才可怕。' },
  { num: 16, roman: 'XVI', name: '塔', en: 'The Tower', symbol: '崩塌 · 觉醒 · 重建', keywords: '闪电击塔、坠落之人、火焰、坠落的王冠', img: towerImg,
    desc: '崩塌不总是坏事。旧的高塔倒了，你才能看清真正的地基。别怕重来，废墟上能建更高的楼。' },
  { num: 17, roman: 'XVII', name: '星星', en: 'The Star', symbol: '希望 · 疗愈 · 指引', keywords: '倒水女子、八芒星、水池、朱鹭', img: starImg,
    desc: '你是黑暗里的那点光。哪怕只剩一点希望，也要相信它。抬头看，星星一直在。' },
  { num: 18, roman: 'XVIII', name: '月亮', en: 'The Moon', symbol: '迷雾 · 潜意识 · 不确定', keywords: '双犬望月、水中之路、双塔、龙虾', img: moonImg,
    desc: '迷茫的时候不要怕。雾里看不清路，就先走好脚下这一步，雾会散。' },
  { num: 19, roman: 'XIX', name: '太阳', en: 'The Sun', symbol: '成功 · 喜悦 · 活力', keywords: '孩童骑白马、向日葵、明亮太阳、红旗', img: sunImg,
    desc: '你天生带着光。坦荡、热情、敢笑，就是你最强的武器。把阳光分给别人，你会更亮。' },
  { num: 20, roman: 'XX', name: '审判', en: 'Judgement', symbol: '召唤 · 觉醒 · 重生', keywords: '天使号角、复苏之人、十字旗、云开', img: judgementImg,
    desc: '你心里有一个声音在叫你。听见了就别装睡，站起来回应它，那才是你真正的开始。' },
  { num: 21, roman: 'XXI', name: '世界', en: 'The World', symbol: '完成 · 圆满 · 新起点', keywords: '舞者花环、四要素符号、地球、圆满', img: worldImg,
    desc: '你终会走到终点，然后发现终点也是新的起点。享受这一段旅程的完整，然后整装再出发。' }
]
