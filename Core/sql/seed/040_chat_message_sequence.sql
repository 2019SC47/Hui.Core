-- Chat Seed 在 078 之后执行，旧 Seed INSERT 未显式提供 sequence 时从现有最大序号后续排。
with base as (
    select session_id, coalesce(max(sequence) filter (where sequence > 0), 0) as base_sequence
      from chat_message
     group by session_id
), ranked as (
    select message.id,
           base.base_sequence + row_number() over(
               partition by message.session_id
               order by message.created_at, message.id
           )::bigint as next_sequence
      from chat_message message
      join base on base.session_id = message.session_id
     where message.sequence = 0
)
update chat_message message
   set sequence = ranked.next_sequence
  from ranked
 where message.id = ranked.id;

update chat_session session
   set next_sequence = coalesce((
       select max(message.sequence)
         from chat_message message
        where message.session_id = session.id
   ), 0);

update chat_session_member member
   set last_read_sequence = coalesce((
       select message.sequence
         from chat_message message
        where message.id = member.last_read_message_id
          and message.session_id = member.session_id
   ), 0);
