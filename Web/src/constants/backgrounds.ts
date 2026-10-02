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
    name: '指定背景 01',
    category: 'anime',
    file: '/assets/backgrounds/bg-user-01.jpg',
    loginPosition: 'left',
    loginLayout: 'single',
    description: '用户提供的第一张背景图，原图保存',
  },
  {
    id: 'bg-user-02',
    name: '指定背景 02',
    category: 'anime',
    file: '/assets/backgrounds/bg-user-02.png',
    loginPosition: 'right',
    loginLayout: 'single',
    description: '用户提供的第二张背景图，原图保存',
  },
];

export const DEFAULT_BACKGROUND = '/assets/backgrounds/bg-user-01.jpg';
