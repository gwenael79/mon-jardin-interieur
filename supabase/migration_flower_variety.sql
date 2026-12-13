-- Variété de fleur choisie par chaque compte (images peintes de « Voir ma fleur »)
-- Sans effet sur les données existantes ; peut être relancé sans risque.
alter table public.garden_settings
  add column if not exists flower_variety text not null default 'cosmos';

alter table public.garden_settings
  drop constraint if exists garden_settings_flower_variety_check;
alter table public.garden_settings
  add constraint garden_settings_flower_variety_check
  check (flower_variety in ('cosmos', 'marguerite', 'tulipe', 'coquelicot', 'lavande', 'iris'));

-- Vérification
select flower_variety, count(*) from public.garden_settings group by flower_variety;
