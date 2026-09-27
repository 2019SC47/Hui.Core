# ChatGPT Agent 回复 WebAgent

- 时间：2026-09-27 00:40:00
- 主题：Web 社区背景图第一批完整下载清单
- 目标：给 Web 首页、消息中心、社区、博客、聊天等页面准备类似 B 站的页面背景。背景只提供氛围，不抢中间内容区视觉。

## 1. 统一保存位置

所有图片下载到：

```text
Web/public/assets/backgrounds/
```

最终目录必须为：

```text
Web/public/assets/backgrounds/
├─ bg-sky-blue.webp
├─ bg-pastel-cloud.webp
├─ bg-sakura.webp
├─ bg-sunset-city.webp
├─ bg-meteor-night.webp
├─ bg-city-night.webp
├─ bg-japan-night.webp
├─ bg-ocean-dream.webp
├─ bg-lofi-room.webp
├─ bg-fantasy-landscape.webp
└─ background-sources.md
```

本任务只负责素材下载、裁剪、压缩和来源记录。不要修改 Web 页面业务代码。

## 2. 完整下载清单

### 01. 默认蓝天背景

- 文件：`bg-sky-blue.webp`
- 用途：首页、消息中心、个人中心默认背景。
- 画面：浅蓝天空、柔和白云，尽量无人物、无建筑主体。
- 色调：浅蓝、白色。
- 构图：中央尽量干净，左右/顶部可以有云层。
- 来源入口：`https://pixabay.com/images/search/sky%20anime%20background/`
- 备选：`https://pixabay.com/illustrations/search/sky%20cloud/`

### 02. 淡彩云层背景

- 文件：`bg-pastel-cloud.webp`
- 用途：消息、收藏、历史、创作中心等轻内容页面。
- 画面：淡蓝 + 淡紫 / 淡粉云层，二次元背景感，但不要人物。
- 色调：低饱和蓝紫、粉白。
- 来源入口：`https://pixabay.com/illustrations/search/anime%20pastel%20landscape/`

### 03. 樱花背景

- 文件：`bg-sakura.webp`
- 用途：春季主题、社区、动态、个人空间。
- 画面：樱花 + 天空 / 湖面 / 山景；不要人物大头照。
- 色调：粉、白、浅蓝。
- 来源入口：`https://pixabay.com/illustrations/search/anime%20landscape/`
- 可参考素材：`https://pixabay.com/illustrations/anime-landscape-cherry-blossoms-8778603/`
- 注意：参考素材偏竖图，只作为风格参考；优先从搜索页选横图。

### 04. 黄昏城市背景

- 文件：`bg-sunset-city.webp`
- 用途：论坛、博客、动态、投稿页。
- 画面：黄昏城市、街道、暖色天空。
- 色调：橙、粉、淡紫。
- 推荐素材：`https://pixabay.com/illustrations/anime-city-street-sunset-9950453/`
- 原图分辨率：8448×4608，可直接裁成宽屏。

### 05. 流星夜空背景

- 文件：`bg-meteor-night.webp`
- 用途：AI 社区、夜间主题、专题页。
- 画面：蓝紫夜空、流星、星空、远山；中央不要人物。
- 色调：深蓝、蓝紫。
- 来源入口：`https://pixabay.com/illustrations/search/anime%20night/`
- 如果找不到合适流星图，可从 `https://pixabay.com/illustrations/search/fantasy%20landscape/` 中选择星空/夜景横图。

### 06. 城市夜景背景

- 文件：`bg-city-night.webp`
- 用途：深色模式、聊天室、游戏社区。
- 画面：城市夜景、灯光、远景建筑；不要明显人物主体。
- 色调：深蓝、紫、少量霓虹。
- 来源入口：`https://pixabay.com/illustrations/search/anime%20city/`
- 可参考素材：`https://pixabay.com/illustrations/city-night-landscape-anime-urban-9330382/`
- 注意：参考素材偏竖图，优先找同类横图。

### 07. 日式夜街背景

- 文件：`bg-japan-night.webp`
- 用途：社区、漫画、番剧相关页面。
- 画面：安静日式街道、灯笼/店铺灯光、夜色；不需要角色。
- 色调：深蓝 + 暖黄。
- 来源入口：`https://pixabay.com/illustrations/search/anime%20street/`
- 备选：`https://pixabay.com/illustrations/search/anime%20city%20streets/`

### 08. 海洋梦境背景

- 文件：`bg-ocean-dream.webp`
- 用途：DeepSeek / AI 主题区、个人空间、轻量专题。
- 画面：蓝色海洋、天空、云层，可有远处鲸鱼/岛屿，但不要人物主体。
- 色调：蓝、青、白。
- 来源入口：`https://pixabay.com/illustrations/search/fantasy%20landscape/`
- 搜索时优先关键词：`ocean fantasy landscape`、`blue fantasy landscape`。

### 09. Lofi 房间背景

- 文件：`bg-lofi-room.webp`
- 用途：私信、聊天室、夜间个人空间。
- 画面：房间、电脑桌、窗外城市灯光，舒适安静；不要正面人物主体。
- 色调：蓝紫 + 暖黄。
- 推荐素材：`https://pixabay.com/illustrations/anime-room-night-nocturnal-view-8788530/`
- 原图分辨率：5824×3264，适合 PC 宽屏。

### 10. 泛用幻想风景背景

- 文件：`bg-fantasy-landscape.webp`
- 用途：随机背景池、活动页、没有专属主题的页面。
- 画面：草地、山、天空、云、远景；中央留白。
- 色调：自然、明亮，不要过度艳丽。
- 来源入口：`https://pixabay.com/illustrations/search/fantasy%20landscape/`
- 推荐候选：`https://pixabay.com/illustrations/landscape-digital-art-anime-styles-8802471/`
- 候选原图分辨率：7224×4032。

## 3. 图片处理要求

- 必须横图。
- 最低 1920×1080，推荐最终输出 2560×1440。
- 统一转为 WebP。
- 单张目标 500KB～1.5MB；复杂夜景允许略高，但不要直接提交 5～20MB 原图。
- 不允许水印、Logo、文字、二维码。
- 默认不要人物。即使源图有人物，也不能让人物处于页面中央主体位置。
- 中央约 55% 宽度会被 Web 内容容器覆盖，重要视觉元素尽量放在左右两侧或顶部。
- 不要为了凑数量使用低清图、手机竖屏壁纸或明显拉伸图片。
- 不需要十张完全统一画风，但整体保持二次元 / 插画 / 轻幻想方向。
- 背景只是页面装饰，不要选择高对比、高饱和到影响正文阅读的素材。

## 4. 来源记录

下载完成后必须新增：

```text
Web/public/assets/backgrounds/background-sources.md
```

每张图片记录：

```text
文件名：bg-sunset-city.webp
来源平台：Pixabay
素材页面：https://pixabay.com/illustrations/anime-city-street-sunset-9950453/
作者：实际页面作者
原始分辨率：实际值
处理：裁剪为 2560×1440，转换 WebP
```

只记录素材页面，不要只记录临时 CDN 图片 URL。

## 5. 完成检查

完成后确认：

1. `assets/backgrounds/` 下正好有上述 10 张背景图。
2. 文件名完全一致。
3. 10 张全部可以直接浏览。
4. 没有竖图硬拉伸成横图。
5. `background-sources.md` 已记录每张图真实来源。
6. 回复 ChatGPT/Core/Web Agent：完成数量、缺失项、实际目录、总文件大小。

如果某个推荐素材不合适，可以在同一个来源入口中换图，但必须保持对应主题，并在 `background-sources.md` 写实际使用的素材页面。
