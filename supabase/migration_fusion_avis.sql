-- Fusion des anciens avis (app_reviews) dans la nouvelle table app_avis,
-- pour tout retrouver dans Admin → Avis et dans les étoiles de la page de connexion.
-- Peut être lancé plusieurs fois sans risque (aucun avis copié deux fois).

alter table public.app_avis add column if not exists ancien_id uuid unique;

insert into public.app_avis (user_id, note, commentaire, statut, created_at, ancien_id)
select
  r.user_id,
  greatest(1, least(5, r.rating::int)),
  nullif(left(coalesce(r.comment, ''), 1000), ''),
  case r.status when 'approved' then 'valide' when 'rejected' then 'refuse' else 'attente' end,
  coalesce(r.created_at, now()),
  r.id
from public.app_reviews r
where r.rating is not null
on conflict (ancien_id) do nothing;

-- Vérification : nombre d'avis par statut après la fusion
select statut, count(*) from public.app_avis group by statut order by statut;
