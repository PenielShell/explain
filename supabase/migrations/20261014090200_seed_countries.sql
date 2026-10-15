-- Country reference data.
--
-- This lives in a migration rather than in supabase/seed.sql on purpose:
-- seed.sql only runs on a local `supabase db reset`, so a hosted database would
-- otherwise come up with an empty `countries` table and reject every letter on
-- its foreign key.
--
-- Germany is the only launched country. The other 26 EU members are seeded
-- inactive, so bringing one live is `update public.countries set is_active =
-- true where code = 'AT';` with no migration and no deploy.

insert into public.countries (code, name_en, name_local, default_locale, is_eu, is_active) values
  ('DE', 'Germany',        'Deutschland',  'de', true,  true),

  ('AT', 'Austria',        'Österreich',   'de', true,  false),
  ('BE', 'Belgium',        'België',       'nl', true,  false),
  ('BG', 'Bulgaria',       'България',     'bg', true,  false),
  ('HR', 'Croatia',        'Hrvatska',     'hr', true,  false),
  ('CY', 'Cyprus',         'Κύπρος',       'el', true,  false),
  ('CZ', 'Czechia',        'Česko',        'cs', true,  false),
  ('DK', 'Denmark',        'Danmark',      'da', true,  false),
  ('EE', 'Estonia',        'Eesti',        'et', true,  false),
  ('FI', 'Finland',        'Suomi',        'fi', true,  false),
  ('FR', 'France',         'France',       'fr', true,  false),
  ('GR', 'Greece',         'Ελλάδα',       'el', true,  false),
  ('HU', 'Hungary',        'Magyarország', 'hu', true,  false),
  ('IE', 'Ireland',        'Ireland',      'en', true,  false),
  ('IT', 'Italy',          'Italia',       'it', true,  false),
  ('LV', 'Latvia',         'Latvija',      'lv', true,  false),
  ('LT', 'Lithuania',      'Lietuva',      'lt', true,  false),
  ('LU', 'Luxembourg',     'Luxembourg',   'fr', true,  false),
  ('MT', 'Malta',          'Malta',        'mt', true,  false),
  ('NL', 'Netherlands',    'Nederland',    'nl', true,  false),
  ('PL', 'Poland',         'Polska',       'pl', true,  false),
  ('PT', 'Portugal',       'Portugal',     'pt', true,  false),
  ('RO', 'Romania',        'România',      'ro', true,  false),
  ('SK', 'Slovakia',       'Slovensko',    'sk', true,  false),
  ('SI', 'Slovenia',       'Slovenija',    'sl', true,  false),
  ('ES', 'Spain',          'España',       'es', true,  false),
  ('SE', 'Sweden',         'Sverige',      'sv', true,  false),

  -- Not a country: an ISO 3166-1 exceptional reservation, used so EU-wide
  -- material (a regulation, a directive) can be tagged in `sources`. It is
  -- never a valid country for a letter, which is why it stays inactive.
  ('EU', 'European Union', 'European Union', 'en', true, false)
on conflict (code) do nothing;
