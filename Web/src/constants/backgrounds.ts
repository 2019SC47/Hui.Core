export interface BackgroundOption {
  id: string;
  name: string;
  category: 'anime' | 'minimal';
  file: string;
  description?: string;
  loginPosition?: 'left' | 'center' | 'right';
  loginLayout?: 'single' | 'double';
}

export const BACKGROUND_LIST: BackgroundOption[] = [
  {
    id: 'bg-user-01',
    name: '风中剑影',
    category: 'anime',
    file: '/assets/backgrounds/bg-user-01.jpg',
    loginPosition: 'left',
    loginLayout: 'single',
    description: '用户提供的第一张背景图，原图保存',
  },
  {
    id: 'bg-user-02',
    name: '暮色骑士',
    category: 'anime',
    file: '/assets/backgrounds/bg-user-02.png',
    loginPosition: 'right',
    loginLayout: 'single',
    description: '用户提供的第二张背景图，原图保存',
  },
  {
    id: 'bg-user-03',
    name: '晴空云海',
    category: 'anime',
    file: '/assets/backgrounds/bg-user-03.png',
    loginPosition: 'center',
    loginLayout: 'single',
    description: '用户提供的第三张背景图，原图保存',
  },
];

export const DEFAULT_BACKGROUND = '/assets/backgrounds/bg-user-01.jpg';
