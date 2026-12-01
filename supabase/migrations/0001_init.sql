-- Esquema inicial de cartera-app.
-- Cada fila pertenece a un usuario (user_id) y RLS impide ver datos ajenos.

create type asset_kind as enum ('stock', 'etf', 'fund');
create type asset_block as enum ('core', 'stocks');        -- núcleo largo plazo vs acciones
create type price_source as enum ('yahoo', 'manual');
create type tx_kind as enum ('buy', 'sell');

create table assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  ticker text not null,                 -- nombre corto que ves en la app (NVDA, VUAA…)
  name text not null,
  isin text,
  kind asset_kind not null,
  block asset_block not null,
  currency text not null default 'EUR', -- moneda en la que cotiza
  price_source price_source not null default 'yahoo',
  price_symbol text,                    -- símbolo en Yahoo Finance (NVDA, VUAA.DE…)
  created_at timestamptz not null default now(),
  unique (user_id, ticker)
);

create table transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  asset_id uuid not null references assets on delete cascade,
  date date not null,
  kind tx_kind not null,
  shares numeric not null check (shares > 0),
  price_eur numeric not null check (price_eur >= 0), -- precio por participación pagado, en EUR
  fee_eur numeric not null default 0,
  broker text,
  created_at timestamptz not null default now()
);

-- Precios metidos a mano (p. ej. el valor liquidativo de Magallanes).
create table manual_prices (
  asset_id uuid not null references assets on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null,
  price numeric not null check (price > 0),
  primary key (asset_id, date)
);

create table theses (
  asset_id uuid primary key references assets on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  why text not null default '',          -- por qué la tengo
  breakers text not null default '',     -- qué rompería la tesis
  sell_signals text not null default '', -- señales de venta
  review_date date,
  updated_at timestamptz not null default now()
);

create table thesis_notes (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references assets on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null default current_date,
  body text not null
);

create table settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  cash_eur numeric not null default 0,
  min_cash_eur numeric not null default 3000,
  concentration_pct numeric not null default 15
);

do $$
declare t text;
begin
  foreach t in array array['assets','transactions','manual_prices','theses','thesis_notes','settings'] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy "own rows" on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
