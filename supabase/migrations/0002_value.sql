-- Laboratorio value: diario, operaciones ficticias, revisiones de tesis y reglas.
-- Un documento por elemento; el esquema de cada uno está en src/lib/value/types.ts.
create table value_docs (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table value_docs enable row level security;
create policy "own rows" on value_docs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
