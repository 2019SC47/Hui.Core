import { defineStore } from 'pinia';
import { ref } from 'vue';
import { listUsersByIds, USER_BATCH_SIZE, type PublicUser } from '@/api/user';
import type { InlinedAuthorFields } from '@/api/types';
import { toFileUrl } from '@/utils/format';
import { registerSessionCacheReset } from '@/utils/token';

/**
 * 作者 / 评论人昵称头像缓存。
 * 列表与详情内联了作者资料时用 seedAuthors 直接入缓存，
 * 只有评论 / 回复 / 通知这类只给 userId 的场景才走 ensure 批量查询。
 */
export const useUsersStore = defineStore('users', () => {
  const profiles = ref<Record<string, PublicUser>>({});

  // Core 只返回存在且启用的用户，缺失 ID 无法靠 profiles 判断是否查过，单独记录。
  const requested = new Set<string>();

  /**
   * 服务端把作者昵称与头像内联进了列表 / 详情，写进缓存后组件照旧按 userId 取名，
   * 这一页就不必再发一次 `/users/batch`。
   * 内联字段没有账号名，保留批量接口给过的值，避免把 account 洗成空串。
   */
  function seedAuthors(items: readonly InlinedAuthorFields[]): void {
    items.forEach((item) => {
      const id = item.authorId ?? item.userId;
      if (!id || (!item.authorName && !item.authorAvatar)) {
        return;
      }

      const previous = profiles.value[id];

      profiles.value[id] = {
        id,
        account: previous?.account || '',
        nickname: item.authorName || previous?.nickname,
        avatar: item.authorAvatar || previous?.avatar,
      };
      requested.add(id);
    });
  }

  function ensure(userIds: Array<string | undefined>): void {
    const pending: string[] = [];
    userIds.forEach((id) => {
      if (id && !requested.has(id)) {
        requested.add(id);
        pending.push(id);
      }
    });

    if (!pending.length) {
      return;
    }

    for (let start = 0; start < pending.length; start += USER_BATCH_SIZE) {
      const chunk = pending.slice(start, start + USER_BATCH_SIZE);
      listUsersByIds(chunk)
        .then((list) => {
          list.forEach((item) => {
            profiles.value[item.id] = item;
          });
        })
        .catch(() => {
          // 失败后允许下一次进入页面重试，昵称缺失只影响展示，不阻塞列表。
          chunk.forEach((id) => requested.delete(id));
        });
    }
  }

  function nameOf(userId?: string): string {
    const profile = userId ? profiles.value[userId] : undefined;

    return profile?.nickname || profile?.account || '未知用户';
  }

  /** 无头像时返回空串，由 user-avatar 用首字占位。 */
  function avatarOf(userId?: string): string {
    return toFileUrl(userId ? profiles.value[userId]?.avatar : '');
  }

  /** 当前登录用户的资料由 /api/v1/profile 提供，写入缓存后不必再发批量查询。 */
  function merge(user: PublicUser): void {
    profiles.value[user.id] = user;
    requested.add(user.id);
  }

  /** requested 留着会让下一个账号认为这些 ID 已查过，既不重查也继续显示上一个账号的昵称。 */
  function reset(): void {
    profiles.value = {};
    requested.clear();
  }

  return { profiles, seedAuthors, ensure, merge, nameOf, avatarOf, reset };
});

registerSessionCacheReset(() => useUsersStore().reset());
