-- Starter sources for the Opportunities Feed. Run AFTER 0003_opportunity_feed.sql. Safe to re-run.
--
-- Only We Work Remotely is active: it publishes its RSS feed for reuse with attribution.
-- The others are PAUSED until their owners say yes in writing. When they do, update `basis` with the date and
-- who replied, then press "Resume" (or set status = 'probation') in Admin → Opportunities → Sources.

insert into public.opportunity_sources
  (id, name, domain, homepage, method, basis, status, categories, check_every_hours, feed_url, default_type, default_regions)
values
  ('src-wwr-design', 'We Work Remotely — Design', 'weworkremotely.com', 'https://weworkremotely.com', 'feed',
   'Official public RSS feed. WWR: "Anyone can use the feed, all we ask is that you attribute the links back to We Work Remotely" (weworkremotely.com/remote-job-rss-feed, checked Nov 2026). Every listing links to its WWR page.',
   'trusted', '{work}', 24, 'https://weworkremotely.com/categories/remote-design-jobs.rss', 'job', '{global}'),

  ('src-opportunity-desk', 'Opportunity Desk', 'opportunitydesk.org', 'https://opportunitydesk.org', 'feed',
   'Public RSS feed; written permission requested (no reuse terms published). Keep paused until they reply.',
   'paused', '{grants_funding,creator_programmes,learning}', 24, 'https://opportunitydesk.org/feed/', 'grant', '{global}'),

  ('src-opportunities-for-youth', 'Opportunities for Youth', 'opportunitiesforyouth.org', 'https://opportunitiesforyouth.org', 'feed',
   'Public RSS feed; written permission requested (no reuse terms published). Keep paused until they reply.',
   'paused', '{grants_funding,learning}', 24, 'https://www.opportunitiesforyouth.org/feed/', 'scholarship', '{global}'),

  ('src-scholars4dev', 'Scholars4Dev', 'scholars4dev.com', 'https://www.scholars4dev.com', 'feed',
   'Public RSS feed; written permission requested (no reuse terms published). Keep paused until they reply.',
   'paused', '{grants_funding,learning}', 24, 'https://www.scholars4dev.com/feed/', 'scholarship', '{global}')
on conflict (id) do nothing;
