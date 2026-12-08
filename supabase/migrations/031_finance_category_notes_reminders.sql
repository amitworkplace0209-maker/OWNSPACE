-- Per-category notes and reminders use the existing reminder delivery flow.
alter table public.finance_categories add column if not exists notes text not null default '';
alter table public.reminders add column if not exists finance_category_id uuid references public.finance_categories (id) on delete set null;
create index if not exists reminders_finance_category_due_idx on public.reminders (user_id, finance_category_id, remind_at) where status = 'pending';
