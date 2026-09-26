alter table chat_message
    add column if not exists duration_seconds integer null;
