-- Run before deploying the company exclusion feature.
alter table public.companies
  add column if not exists is_excluded boolean not null default false;
