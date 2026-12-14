-- Seed 4 additional curated rooms (2 × 1-on-1 themes, 2 × sharded group rooms)
-- bringing Same Page to 8 total themed rooms (3 × 1-on-1 + 5 × group).

insert into public.room_themes (slug, name, kind, user_limit, is_active, description, tagline, icon, accent_color, accent_soft)
values
  (
    'stargazer-lounge',
    'Stargazer Lounge',
    'blind_date_1to1',
    2,
    true,
    'A curved glass rooftop observatory for unhurried one-on-one conversation under midnight starlight. Zero noise, zero pressure.',
    'Slow astronomy, late-night questions, and calm silence.',
    '✦',
    '#6fa8ff',
    '#a78bfa'
  ),
  (
    'honest-questions',
    'Honest Questions',
    'blind_date_1to1',
    2,
    true,
    'Two sculptural armchairs, warm coral lighting, and a deck of honest prompts designed to create instant closeness in minutes.',
    'No small talk. Start directly with one real question.',
    '◈',
    '#ff8a7a',
    '#ff7fc4'
  ),
  (
    'night-film-club',
    'Night Film Club',
    'group',
    18,
    true,
    'A boutique midnight screening lounge for movie lovers. Share underrated recs, hot takes, and the films that stayed with you.',
    'Debate ending scenes, comfort rewatches, and cinema obsessives.',
    '◉',
    '#f4a261',
    '#e07a9a'
  ),
  (
    'city-night-owls',
    'City Night Owls',
    'group',
    20,
    true,
    'High-rise electric cyan skyline views with calm, witty banter for everyone who comes alive once the city finally slows down.',
    'For 2 AM thinkers, quiet drives, and strangers still awake.',
    '☾',
    '#5eead4',
    '#6366f1'
  )
on conflict (slug) do update set
  name = excluded.name,
  kind = excluded.kind,
  user_limit = excluded.user_limit,
  tagline = excluded.tagline,
  description = excluded.description,
  icon = excluded.icon,
  accent_color = excluded.accent_color,
  accent_soft = excluded.accent_soft;

insert into public.group_rooms (theme_id, name, slug, user_limit, room_quantity, is_active)
select t.id, r.name, r.slug, r.user_limit, r.room_quantity, true
from (
  values
    ('night-film-club', 'Night Film Club', 'night-film-club', 18, 10),
    ('city-night-owls', 'City Night Owls', 'city-night-owls', 20, 12)
) as r(theme_slug, name, slug, user_limit, room_quantity)
join public.room_themes t on t.slug = r.theme_slug
on conflict (slug) do nothing;
