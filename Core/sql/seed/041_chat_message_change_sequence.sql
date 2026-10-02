-- 现有 Chat Seed 未显式提供 change_sequence 时，从会话当前最大变化序号后继续编号。
with base as (
    select session_id,
           coalesce(max(change_sequence) filter (where change_sequence > 0), 0) as base_change_sequence
      from chat_message
     group by session_id
), ranked as (
    select message.id,
           base.base_change_sequence + row_number() over(
               partition by message.session_id
               order by message.sequence, message.created_at, message.id
           )::bigint as next_change_sequence
      from chat_message message
      join base on base.session_id = message.session_id
     where message.change_sequence = 0
)
update chat_message message
   set change_sequence = ranked.next_change_sequence
  from ranked
 where message.id = ranked.id;

update chat_session session
   set next_change_sequence = coalesce((
       select max(message.change_sequence)
         from chat_message message
        where message.session_id = session.id
   ), 0);
