<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ChatLineSquare, EditPen, Search } from '@element-plus/icons-vue';

import { getBoardTree, getTopics } from '@/api/modules/forum';
import StateEmpty from '@/components/StateEmpty.vue';
import StateError from '@/components/StateError.vue';
import StateLoading from '@/components/StateLoading.vue';
import UserBadge from '@/components/UserBadge.vue';
import type { ForumBoardDto, ForumBoardTreeDto, ForumTopicDto } from '@/types/forum';
import { formatCount, formatRelativeTime } from '@/utils/format';

/** 论坛首页：左侧板块树 + 右侧主题列表，对齐 Core /v1/forum/boards/tree 与 /v1/forum/topics */

const PAGE_SIZE = 20;

const router = useRouter();

const boardTree = ref<ForumBoardTreeDto[]>([]);
const selectedBoardId = ref('');
const topics = ref<ForumTopicDto[]>([]);
const total = ref(0);
const pageIndex = ref(1);
const keywordInput = ref('');
const keyword = ref('');
const loading = ref(false);
const loadingMore = ref(false);
const failed = ref(false);

const flatBoards = computed<ForumBoardDto[]>(() => {
  const list: ForumBoardDto[] = [];
  const walk = (nodes: ForumBoardTreeDto[]) => {
    for (const node of nodes) {
      list.push(node);
      walk(node.children);
    }
  };
  walk(boardTree.value);
  return list;
});

const currentBoard = computed(() => flatBoards.value.find((b) => b.id === selectedBoardId.value));
const boardNameMap = computed(() => new Map(flatBoards.value.map((b) => [b.id, b.name])));
const hasMore = () => topics.value.length < total.value;

async function loadBoards() {
  try {
    boardTree.value = await getBoardTree();
  } catch {
    boardTree.value = [];
  }
}

async function loadTopics(reset = false) {
  if (reset) {
    pageIndex.value = 1;
    loading.value = true;
  } else {
    loadingMore.value = true;
  }
  failed.value = false;
  try {
    const page = await getTopics({
      pageIndex: pageIndex.value,
      pageSize: PAGE_SIZE,
      boardId: selectedBoardId.value || undefined,
      keyword: keyword.value || undefined,
    });
    topics.value = pageIndex.value === 1 ? page.items : [...topics.value, ...page.items];
    total.value = page.totalCount;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
    loadingMore.value = false;
  }
}

function search() {
  keyword.value = keywordInput.value.trim();
  void loadTopics(true);
}

function selectBoard(id: string) {
  selectedBoardId.value = id;
}

function loadMore() {
  pageIndex.value += 1;
  void loadTopics();
}

function openTopic(id: string) {
  void router.push({ name: 'forum-topic', params: { id } });
}

function createTopic() {
  void router.push({
    name: 'forum-edit',
    query: selectedBoardId.value ? { boardId: selectedBoardId.value } : undefined,
  });
}

watch(selectedBoardId, () => {
  keywordInput.value = '';
  keyword.value = '';
  void loadTopics(true);
});

onMounted(() => {
  void loadBoards();
  void loadTopics(true);
});
</script>
