-- Details that make each finance entry useful as a dated, category-specific ledger.
alter table public.finance_transactions
  add column if not exists counterparty text,
  add column if not exists reason text,
  add column if not exists return_expected boolean not null default false,
  add column if not exists return_due_date date,
  add column if not exists returned_amount numeric(14, 2) not null default 0;

alter table public.finance_transactions
  add constraint finance_transactions_returned_amount_nonnegative
  check (returned_amount >= 0);
