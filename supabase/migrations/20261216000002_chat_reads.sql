-- Unread tracking for inbox chats: one row per user per thread ("booking:<id>" or "support").
create table if not exists chat_reads (
  user_id uuid not null references profiles(id) on delete cascade,
  thread text not null,
  read_at timestamptz not null default now(),
  primary key (user_id, thread)
);
alter table chat_reads enable row level security;
