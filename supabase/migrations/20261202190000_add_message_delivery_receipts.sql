-- Track when a private message first appears in the recipient's inbox.
alter table public.messages
  add column if not exists delivered_at timestamptz;

create index if not exists messages_conversation_delivery_idx
  on public.messages (conversation_id, delivered_at)
  where delivered_at is null;
