import type { PublicCaseCard } from '../types/game'

export const stories: PublicCaseCard[] = [
  {
    caseId: 'case-last-letter',
    title: '最后的来信',
    difficulty: 'easy',
    isGuide: true,
    tags: ['日常悬疑', '人物关系'],
    estimatedMinutes: 5,
    tone: '温和悬疑',
    surface:
      '男人连续七天往已经搬空的公寓信箱里塞信。第八天信箱空了，他反而松了一口气。为什么？',
  },
  {
    caseId: 'case-hiccup-gun',
    title: '碎掉的杯子',
    difficulty: 'easy',
    tags: ['家庭场景', '人物情感'],
    estimatedMinutes: 4,
    tone: '温和悬疑',
    surface:
      '小女孩不小心把手里的杯子打碎在地上。妈妈看到后，不仅没有生气，反而抱着女儿哭了。为什么？',
  },
  {
    caseId: 'case-friday-ride',
    title: '两副碗筷',
    difficulty: 'easy',
    tags: ['家庭场景', '人物关系'],
    estimatedMinutes: 4,
    tone: '温和悬疑',
    surface:
      '一个单亲父亲下班回家，看到餐桌上已经摆好两副碗筷，立刻松了一口气。为什么？',
  },
  {
    caseId: 'case-vanished-passenger',
    title: '十楼之后的楼梯',
    difficulty: 'easy',
    tags: ['住宅场景', '日常悬疑'],
    estimatedMinutes: 5,
    tone: '生活谜题',
    surface:
      '一个女人住在二十楼。每天回家时，她通常只坐电梯到十楼，然后走楼梯上去；但下雨天，她却会直接坐到二十楼。为什么？',
  },
  {
    caseId: 'case-elevator-rain',
    title: '没有脚印的雪人',
    difficulty: 'medium',
    tags: ['户外场景', '异常发现'],
    estimatedMinutes: 7,
    tone: '冷静悬疑',
    surface:
      '一夜大雪后，独居女人早晨拉开窗帘，发现后院里多了一个雪人。她没有觉得浪漫，反而马上报警。为什么？',
  },
  {
    caseId: 'case-hotel-bankrupt',
    title: '洗衣机上的猫',
    difficulty: 'medium',
    tags: ['居家场景', '深夜见闻'],
    estimatedMinutes: 7,
    tone: '生活悬疑',
    surface:
      '独居女人半夜回家，发现自家的猫正蜷在洗衣机上睡得很香。她没有去摸猫，而是立刻退出房门报警。为什么？',
  },
  {
    caseId: 'case-empty-stage',
    title: '钢琴上的求救',
    difficulty: 'medium',
    tags: ['室内场景', '深夜见闻'],
    estimatedMinutes: 8,
    tone: '紧张悬疑',
    surface:
      '深夜，女人听见隔壁学钢琴的小男孩一直重复一段很怪的节奏：短短短，长长长，短短短。她立刻报警。为什么？',
  },
  {
    caseId: 'case-albatross-dinner',
    title: '自己的葬礼',
    difficulty: 'hard',
    tags: ['公共场景', '日常悬疑'],
    estimatedMinutes: 8,
    tone: '冷调悬疑',
    surface:
      '一个男人站在自己葬礼的最后一排，看完整场仪式后，终于松了一口气。为什么？',
  },
  {
    caseId: 'case-builder-egg',
    title: '渔夫的最后一网',
    difficulty: 'hard',
    tags: ['海上场景', '人物关系'],
    estimatedMinutes: 8,
    tone: '冷调悬疑',
    surface:
      '一个渔夫捞上来一条鱼，看了一眼就放回了海里。然后他收起渔具，再也没有出过海。为什么？',
  },
  {
    caseId: 'case-slow-clock',
    title: '普通的明信片',
    difficulty: 'hard',
    tags: ['通信场景', '日常悬疑'],
    estimatedMinutes: 8,
    tone: '冷静悬疑',
    surface:
      '一个女人收到一张正在国外出差的丈夫寄来的明信片。上面只写着一句：“天气不错，放心。”她只扫了一眼这张明信片，就立刻报警。为什么？',
  },
]

export const GUIDE_CASE_ID = 'case-last-letter'

export const playableStories = stories.filter((story) => !story.isGuide)

export function getStoryByCaseId(caseId: string) {
  return stories.find((story) => story.caseId === caseId) ?? null
}

