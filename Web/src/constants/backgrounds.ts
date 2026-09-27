export interface BackgroundOption {
  id: string;
  name: string;
  category: 'anime' | 'minimal';
  file: string;
  description?: string;
}

export const BACKGROUND_LIST: BackgroundOption[] = [
  {
    id: 'bg-anime-water-city',
    name: '水之都',
    category: 'anime',
    file: '/assets/backgrounds/bg-anime-water-city.png',
    description: '水光潋滟的二次元幻想水之都（4K超清原画）',
  },
];

export const DEFAULT_BACKGROUND = '/assets/backgrounds/bg-anime-water-city.png';
