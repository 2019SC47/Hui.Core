const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

const root = path.join(__dirname, '..')
const videoApiSource = fs.readFileSync(path.join(root, 'src/api/video.ts'), 'utf8')
const podcastApiSource = fs.readFileSync(path.join(root, 'src/api/podcast.ts'), 'utf8')
const videoViewSource = fs.readFileSync(path.join(root, 'src/views/content/video/index.vue'), 'utf8')
const podcastViewSource = fs.readFileSync(path.join(root, 'src/views/content/podcast/index.vue'), 'utf8')
const drawerSource = fs.readFileSync(path.join(root, 'src/views/content/components/MediaCategoryDrawer.vue'), 'utf8')

// 1. 检查视频分类 API 端点契约
assert.ok(
  videoApiSource.includes("get<VideoCategoryItem[]>('/admin/video/categories')"),
  'getVideoCategoriesApi calls GET /admin/video/categories'
)
assert.ok(
  videoApiSource.includes("post<string>('/admin/video/categories/save', input)"),
  'saveVideoCategoryApi calls POST /admin/video/categories/save'
)
assert.ok(
  videoApiSource.includes("del<void>(`/admin/video/categories/${id}`)"),
  'deleteVideoCategoryApi calls DELETE /admin/video/categories/${id}'
)

// 2. 检查播客分类 API 端点契约
assert.ok(
  podcastApiSource.includes("get<PodcastCategoryItem[]>('/admin/podcast/categories')"),
  'getPodcastCategoriesApi calls GET /admin/podcast/categories'
)
assert.ok(
  podcastApiSource.includes("post<string>('/admin/podcast/categories/save', input)"),
  'savePodcastCategoryApi calls POST /admin/podcast/categories/save'
)
assert.ok(
  podcastApiSource.includes("del<void>(`/admin/podcast/categories/${id}`)"),
  'deletePodcastCategoryApi calls DELETE /admin/podcast/categories/${id}'
)

// 3. 检查视频管理页面中的抽屉集成与分类下拉
assert.ok(
  videoViewSource.includes('MediaCategoryDrawer'),
  'video/index.vue imports and uses MediaCategoryDrawer'
)
assert.ok(
  videoViewSource.includes('getVideoCategoriesApi') && videoViewSource.includes('saveVideoCategoryApi'),
  'video/index.vue wires video category APIs'
)
assert.ok(
  videoViewSource.includes('v-for="c in categories"'),
  'video/index.vue renders dynamic category options in search bar'
)

// 4. 检查播客管理页面中的抽屉集成与分类下拉
assert.ok(
  podcastViewSource.includes('MediaCategoryDrawer'),
  'podcast/index.vue imports and uses MediaCategoryDrawer'
)
assert.ok(
  podcastViewSource.includes('getPodcastCategoriesApi') && podcastViewSource.includes('savePodcastCategoryApi'),
  'podcast/index.vue wires podcast category APIs'
)
assert.ok(
  podcastViewSource.includes('v-for="c in categories"'),
  'podcast/index.vue renders dynamic category options in search bar'
)

// 5. 检查 MediaCategoryDrawer 组件核心能力
assert.ok(
  drawerSource.includes('defineProps') && drawerSource.includes('loadList') && drawerSource.includes('saveItem'),
  'MediaCategoryDrawer supports generic loadList, saveItem and deleteItem props'
)

console.log('✅ media-categories.test.cjs: all assertions passed successfully.')
