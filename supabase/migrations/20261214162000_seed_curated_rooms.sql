-- Seed the 4 curated Same Page themes and 3 sharded group rooms
-- so they immediately appear in and are manageable from /admin.
-- Idempotent: safe to run multiple times without creating duplicates.

insert into public.room_themes (slug, name, kind, user_limit, is_active, description, tagline, icon, accent_color, accent_soft)
values
  (
    'velvet-blind-date',
    'Velvet Blind Date',
    'blind_date_1to1',
    2,
    true,
    'Our flagship 9:00 PM IST room. Zero photos up front, conversation first, and mutual-only reveal when the timer hits zero.',
    'Seven anonymous minutes behind a frosted glass veil.',
    '◐',
    '#ff7fc4',
    '#727fff'
  ),
  (
    'midnight-music',
    'Midnight Vinyl',
    'group',
    16,
    true,
    'A moody indigo listening room built for music lovers. Auto-sharded into lightweight rooms so everyone chats without lag.',
    'Trade songs, late-drive soundtracks, and album stories.',
    '♪',
    '#727fff',
    '#9d8cff'
  ),
  (
    'rainy-chai-club',
    'Rainy Chai Club',
    'group',
    20,
    true,
    'Warm amber lighting, zero rush, and thoughtful prompts inspired by monsoon evenings. Balanced across multiple room instances.',
    'Window-seat energy for stories, comfort food, and calm banter.',
    '♨',
    '#f5b864',
    '#c98562'
  ),
  (
    'creative-sparks',
    'Creative Sparks',
    'group',
    18,
    true,
    'Share half-finished ideas, film obsessions, and bold what-ifs inside a luminous prism studio split into snappy shards.',
    'For builders, artists, writers, and restless late-night minds.',
    '△',
    '#7be6d8',
    '#727fff'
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

-- Ensure the 3 curated group rooms exist with sensible default sharded quantities.
insert into public.group_rooms (theme_id, name, slug, user_limit, room_quantity, is_active)
select t.id, r.name, r.slug, r.user_limit, r.room_quantity, true
from (
  values
    ('midnight-music', 'Midnight Vinyl', 'midnight-music', 16, 10),
    ('rainy-chai-club', 'Rainy Chai Club', 'rainy-chai-club', 20, 8),
    ('creative-sparks', 'Creative Sparks', 'creative-sparks', 18, 8)
) as r(theme_slug, name, slug, user_limit, room_quantity)
join public.room_themes t on t.slug = r.theme_slug
on conflict (slug) do nothing;
