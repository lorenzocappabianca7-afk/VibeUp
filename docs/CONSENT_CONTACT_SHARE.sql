-- Consenso alla condivisione dei contatti dopo la conferma della festa.
-- Idempotente. Applicare sul database di prova. Non cancella dati.

do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select con.conname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    where nsp.nspname = 'public'
      and rel.relname = 'consent_log'
      and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%kind%'
  loop
    execute format('alter table public.consent_log drop constraint %I', constraint_name);
  end loop;
end $$;

alter table public.consent_log
  add constraint consent_log_kind_check
  check (kind in ('privacy', 'rules', 'marketing', 'real_interest', 'contact_share'));
