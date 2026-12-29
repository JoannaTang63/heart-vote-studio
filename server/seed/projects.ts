import type { ProjectSeed, Role } from '../../shared/types';

export const PROJECT_SEEDS: ProjectSeed[] = [
  {
    id: 1,
    code: 'cloud-nap',
    title: '云朵午睡舱',
    tagline: '给大脑一片松软的云，二十分钟满电回来',
    description: '设置两间安静午休舱，配备遮光帘、白噪音与折叠躺椅，午饭后可以合法放空一小会儿。',
    iconKey: 'cloud-bed',
    themeKey: 'sky',
    sortOrder: 1,
  },
  {
    id: 2,
    code: 'friday-cinema',
    title: '周五灵感放映厅',
    tagline: '短片、纪录片与奇怪的好点子一起上映',
    description: '每月两次在茶水间投屏播放精选短片，结尾留十五分钟自由脑暴，不打卡、不考核。',
    iconKey: 'film',
    themeKey: 'rose',
    sortOrder: 2,
  },
  {
    id: 3,
    code: 'paw-day',
    title: '毛孩子友好日',
    tagline: '毛茸茸同事来访，摸一摸再改需求',
    description: '划定独立萌宠活动角与清洁动线，每月开放一次宠物陪伴日，怕毛同事也有无宠安静区。',
    iconKey: 'paw',
    themeKey: 'apricot',
    sortOrder: 3,
  },
  {
    id: 4,
    code: 'lunch-buddy',
    title: '盲盒午餐搭子',
    tagline: '随机拆开一个新饭友，认识隔壁部门的 TA',
    description: '自愿报名的跨部门午餐配对，系统每周随机两人或三人成组，用一顿饭交换新鲜事。',
    iconKey: 'lunchbox',
    themeKey: 'butter',
    sortOrder: 4,
  },
  {
    id: 5,
    code: 'skill-bazaar',
    title: '技能交换集市',
    tagline: '你会拍照，我会做咖啡，大家互相开课',
    description: '建立内部兴趣课程清单，用一小时技能分享兑换他人的拿手绝活，公司提供小教室。',
    iconKey: 'palette',
    themeKey: 'peach',
    sortOrder: 5,
  },
  {
    id: 6,
    code: 'forest-walk',
    title: '森林办公一小时',
    tagline: '带着耳机去树荫下，把灵感走回来',
    description: '每周三下午开放一小时户外漫步办公，可选语音会或纯散步思考，回来贴一张灵感便签。',
    iconKey: 'leaf',
    themeKey: 'sage',
    sortOrder: 6,
  },
  {
    id: 7,
    code: 'squishy-station',
    title: '解压捏捏补给站',
    tagline: '软乎乎的角落，接住所有紧绷时刻',
    description: '补充解压捏捏玩具、拼图、花草茶与低糖零食，设置可以短暂独处十分钟的情绪充电角。',
    iconKey: 'bear',
    themeKey: 'lavender',
    sortOrder: 7,
  },
  {
    id: 8,
    code: 'onboarding-quest',
    title: '新员工闯关地图',
    tagline: '入职不再迷路，集齐印章认识新朋友',
    description: '把入职第一月做成轻松闯关地图，认识伙伴、找到茶水间、完成一次分享都能点亮徽章。',
    iconKey: 'map',
    themeKey: 'mint',
    sortOrder: 8,
  },
  {
    id: 9,
    code: 'quiet-cocoon',
    title: '无声专注舱',
    tagline: '亮一盏小灯，就是请勿打扰的暗号',
    description: '划定免打扰深度工作时段与静音工位，门边挂可翻面的状态牌，减少被频繁打断的碎片时间。',
    iconKey: 'headphones',
    themeKey: 'sky',
    sortOrder: 9,
  },
  {
    id: 10,
    code: 'wish-fund',
    title: '年度心愿基金',
    tagline: '把大家最想要的小小心愿存进玻璃罐',
    description: '每季度从员工提案里挑出一项共同小心愿集中实现，比如露营日、桌游角或一台好咖啡机。',
    iconKey: 'star-jar',
    themeKey: 'butter',
    sortOrder: 10,
  },
];

export interface SeedUser {
  username: string;
  name: string;
  department: string;
  role: Role;
  passwordEnv: 'BOSS_INITIAL_PASSWORD' | 'EMPLOYEE_INITIAL_PASSWORD';
  defaultPassword: string;
}

export const SEED_USERS: SeedUser[] = [
  { username: 'boss', name: '周予安', department: '经营管理部', role: 'BOSS', passwordEnv: 'BOSS_INITIAL_PASSWORD', defaultPassword: 'Boss@2026' },
  { username: 'employee01', name: '林小满', department: '产品部', role: 'EMPLOYEE', passwordEnv: 'EMPLOYEE_INITIAL_PASSWORD', defaultPassword: 'Vote@2026' },
  { username: 'employee02', name: '陈星野', department: '研发部', role: 'EMPLOYEE', passwordEnv: 'EMPLOYEE_INITIAL_PASSWORD', defaultPassword: 'Vote@2026' },
  { username: 'employee03', name: '苏桃桃', department: '设计部', role: 'EMPLOYEE', passwordEnv: 'EMPLOYEE_INITIAL_PASSWORD', defaultPassword: 'Vote@2026' },
  { username: 'employee04', name: '周知夏', department: '市场部', role: 'EMPLOYEE', passwordEnv: 'EMPLOYEE_INITIAL_PASSWORD', defaultPassword: 'Vote@2026' },
  { username: 'employee05', name: '许清风', department: '研发部', role: 'EMPLOYEE', passwordEnv: 'EMPLOYEE_INITIAL_PASSWORD', defaultPassword: 'Vote@2026' },
  { username: 'employee06', name: '唐米粒', department: '人事部', role: 'EMPLOYEE', passwordEnv: 'EMPLOYEE_INITIAL_PASSWORD', defaultPassword: 'Vote@2026' },
  { username: 'employee07', name: '沈星河', department: '运营部', role: 'EMPLOYEE', passwordEnv: 'EMPLOYEE_INITIAL_PASSWORD', defaultPassword: 'Vote@2026' },
  { username: 'employee08', name: '江晚舟', department: '财务部', role: 'EMPLOYEE', passwordEnv: 'EMPLOYEE_INITIAL_PASSWORD', defaultPassword: 'Vote@2026' },
  { username: 'employee09', name: '陆景行', department: '研发部', role: 'EMPLOYEE', passwordEnv: 'EMPLOYEE_INITIAL_PASSWORD', defaultPassword: 'Vote@2026' },
  { username: 'employee10', name: '顾南乔', department: '客服部', role: 'EMPLOYEE', passwordEnv: 'EMPLOYEE_INITIAL_PASSWORD', defaultPassword: 'Vote@2026' },
  { username: 'employee11', name: '白露白', department: '行政部', role: 'EMPLOYEE', passwordEnv: 'EMPLOYEE_INITIAL_PASSWORD', defaultPassword: 'Vote@2026' },
  { username: 'employee12', name: '程小鹿', department: '品牌部', role: 'EMPLOYEE', passwordEnv: 'EMPLOYEE_INITIAL_PASSWORD', defaultPassword: 'Vote@2026' },
];
