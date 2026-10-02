-- Chat 消息变化序号：发送和撤回都推进，用于断线后补偿旧消息状态变化。
alter table chat_session
    add column next_change_sequence bigint not null default 0;

alter table chat_message
    add column change_sequence bigint not null default 0;

update chat_message
   set change_sequence = sequence
 where sequence > 0;

update chat_session session
   set next_change_sequence = coalesce((
       select max(message.change_sequence)
         from chat_message message
        where message.session_id = session.id
   ), 0);

create unique index uk_chat_message_session_change_sequence
    on chat_message(session_id, change_sequence)
    where change_sequence > 0;

create index ix_chat_message_session_change_sequence
    on chat_message(session_id, change_sequence);
