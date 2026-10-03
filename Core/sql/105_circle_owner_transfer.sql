-- Circle Owner 转移并发兜底：每个 Circle 只能存在一个有效 Owner 成员。
create unique index if not exists ux_circle_member_active_owner
    on circle_member (circle_id)
    where status = 'active' and role_code = 'owner';
