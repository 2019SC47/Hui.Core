-- 非 AI 人物会员活跃度、签到和最近登录。

update sys_user u
   set last_login_at = timestamptz '2026-09-26 18:00:00+08'
                       - (abs(hashtext(c.account || '.login')) % 45) * interval '1 hour',
       updated_at = timestamptz '2026-09-26 19:35:00+08'
  from seed_character_user c
 where u.id = c.user_id;

-- 每人 8～45 条签到，制造低活跃 / 中活跃 / 高频用户差异。
with plans as (
    select c.*,
           8 + abs(hashtext(c.account || '.checkin')) % 38 checkin_count
      from seed_character_user c
), rows as (
    select p.*,
           gs.slot,
           date '2026-09-25' - (gs.slot - 1) checkin_date
      from plans p
     cross join lateral generate_series(1, p.checkin_count) gs(slot)
)
insert into member_checkin
    (id, user_id, checkin_date, continuous_days, experience_gained, points_gained, created_at)
select md5('aster.seed.member.checkin.' || account || '.' || checkin_date::text)::uuid,
       rows.user_id,
       rows.checkin_date,
       least(rows.slot, 30),
       5,
       case when profile.level = 'super' then 20 else 10 end,
       rows.checkin_date::timestamp + time '08:00' + (rows.sort_no % 60) * interval '1 minute'
  from rows
  join member_profile profile on profile.user_id = rows.user_id
on conflict (user_id, checkin_date) do nothing;

update member_profile p
   set total_checkin_count = stats.total_count,
       continuous_checkin_days = stats.continuous_days,
       last_checkin_date = stats.last_checkin_date,
       super_expires_at = case
           when p.level = 'super' then timestamptz '2027-06-30 23:59:59+08'
           else null
       end,
       updated_at = timestamptz '2026-09-26 19:35:00+08'
  from (
      select c.user_id,
             count(*)::int total_count,
             least(count(*), 30)::int continuous_days,
             max(mc.checkin_date) last_checkin_date
        from seed_character_user c
        join member_checkin mc on mc.user_id = c.user_id
       group by c.user_id
  ) stats
 where p.user_id = stats.user_id;

-- 按真实签到结果补积分流水；重复执行保持固定 ID。
insert into member_account_flow
    (id, user_id, asset_type, change_amount, balance_after, biz_type, biz_id, remark, created_at)
select md5('aster.seed.member.checkin.flow.' || mc.id::text)::uuid,
       mc.user_id,
       'points',
       mc.points_gained,
       mc.points_gained,
       'checkin',
       mc.id,
       '社区种子签到积分',
       mc.created_at
  from member_checkin mc
  join seed_character_user c on c.user_id = mc.user_id
 where not exists (
     select 1 from member_account_flow f
      where f.id = md5('aster.seed.member.checkin.flow.' || mc.id::text)::uuid
 );

