-- Chat 会话内单调消息序号与只前进已读位置。
alter table chat_session
    add column next_sequence bigint not null default 0;

alter table chat_session_member
    add column last_read_sequence bigint not null default 0;

alter table chat_message
    add column sequence bigint not null default 0;

with ranked as (
    select id,
           row_number() over(partition by session_id order by created_at, id)::bigint as sequence
      from chat_message
)
update chat_message message
   set sequence = ranked.sequence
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

create unique index uk_chat_message_session_sequence
    on chat_message(session_id, sequence)
    where sequence > 0;

create index ix_chat_message_session_sequence
    on chat_message(session_id, sequence);
