-- Mon Jardin Intérieur : avis sur l'appli (fenêtre de soutien mensuel → « Non, merci, et j'offre un avis »).
-- Chacun dépose un avis et relit les siens ; seuls les administrateurs les lisent tous.
-- Les avis arrivent « en attente » ; l'administrateur les valide ou les refuse dans Admin → Avis.
-- Peut être lancé plusieurs fois sans risque.

create table if not exists public.app_avis (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade default auth.uid(),
  note int not null check (note between 1 and 5),
  commentaire text not null default '' check (char_length(commentaire) <= 1000),
  ambiance text,
  created_at timestamptz not null default now()
);
-- Validation par l'administrateur : seuls les avis validés comptent dans les étoiles publiques
alter table public.app_avis add column if not exists statut text not null default 'attente'
  check (statut in ('attente', 'valide', 'refuse'));
alter table public.app_avis enable row level security;

drop policy if exists app_avis_insert on public.app_avis;
drop policy if exists app_avis_select on public.app_avis;
drop policy if exists app_avis_delete on public.app_avis;
drop policy if exists app_avis_update on public.app_avis;

create policy app_avis_insert on public.app_avis for insert to authenticated
  with check (user_id = auth.uid() and statut = 'attente');

create policy app_avis_select on public.app_avis for select to authenticated
  using (user_id = auth.uid() or auth.uid() in (
    'aca666ad-c7f9-4a33-81bd-8ea2bd89b0e7', 'fbcfb88f-0280-40ab-98d3-bcf750c5764d',
    'b6d0d66c-7b3c-4dec-be98-dbae3bef54e7', '504b3dfd-c23c-425c-9ce2-7f6cd7ba0679'));

create policy app_avis_update on public.app_avis for update to authenticated
  using (auth.uid() in (
    'aca666ad-c7f9-4a33-81bd-8ea2bd89b0e7', 'fbcfb88f-0280-40ab-98d3-bcf750c5764d',
    'b6d0d66c-7b3c-4dec-be98-dbae3bef54e7', '504b3dfd-c23c-425c-9ce2-7f6cd7ba0679'));

create policy app_avis_delete on public.app_avis for delete to authenticated
  using (auth.uid() in (
    'aca666ad-c7f9-4a33-81bd-8ea2bd89b0e7', 'fbcfb88f-0280-40ab-98d3-bcf750c5764d',
    'b6d0d66c-7b3c-4dec-be98-dbae3bef54e7', '504b3dfd-c23c-425c-9ce2-7f6cd7ba0679'));

revoke all on public.app_avis from anon;
grant select, insert, update, delete on public.app_avis to authenticated;

-- Vérification : la table existe et est vide au départ
select count(*) as avis from public.app_avis;

-- Note moyenne et nombre d'avis VALIDÉS (sans les commentaires), affichés sur la page de connexion :
-- lisibles aussi sans être connecté.
create or replace function public.app_avis_stats() returns table (n int, moyenne numeric)
language sql stable security definer set search_path = public as $$
  select count(*)::int, coalesce(round(avg(note)::numeric, 2), 0) from public.app_avis where statut = 'valide';
$$;
revoke all on function public.app_avis_stats() from public;
grant execute on function public.app_avis_stats() to anon, authenticated;

select * from public.app_avis_stats();
