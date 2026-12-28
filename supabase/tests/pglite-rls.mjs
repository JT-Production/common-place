import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
// Run: npm i --no-save @electric-sql/pglite && node supabase/tests/pglite-rls.mjs
const M = new URL("../migrations/", import.meta.url).pathname;
const db = new PGlite();
const stub = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
grant usage on schema public to anon, authenticated, service_role;
create schema auth; grant usage on schema auth to anon, authenticated;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}', created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated;
create schema storage; grant usage on schema storage to anon, authenticated;
create table storage.buckets (id text primary key, name text, public bool, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
alter table storage.objects enable row level security; grant select, insert, update, delete on storage.objects to authenticated;
create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name, '/') $$;
create publication supabase_realtime;
`;
await db.exec(stub);
for (const f of [
  "0001_profiles.sql",
  "0002_phase0.sql",
  "0003_opportunity_feed.sql",
  "0004_social.sql",
  "0005_raises.sql",
]) {
  try {
    await db.exec(fs.readFileSync(M + f, "utf8"));
    console.log("OK  ", f);
  } catch (e) {
    console.log("FAIL", f, e.message);
    process.exit(1);
  }
}
// re-run safety
for (const f of ["0002_phase0.sql", "0003_opportunity_feed.sql", "0004_social.sql", "0005_raises.sql"]) {
  try {
    await db.exec(fs.readFileSync(M + f, "utf8"));
    console.log("RERUN OK", f);
  } catch (e) {
    console.log("RERUN FAIL", f, e.message);
    process.exit(1);
  }
}
// starter sources seed (twice: must be idempotent)
for (let i = 0; i < 2; i++) {
  try {
    await db.exec(fs.readFileSync(new URL("../seed/0001_sources.sql", import.meta.url), "utf8"));
    console.log("SEED OK", i + 1);
  } catch (e) {
    console.log("SEED FAIL", e.message);
    process.exit(1);
  }
}
console.log(
  "seeded sources:",
  (await db.query("select id, status from public.opportunity_sources order by id")).rows
    .map((r) => `${r.id}=${r.status}`)
    .join(", "),
);
const A = "11111111-1111-1111-1111-111111111111",
  B = "22222222-2222-2222-2222-222222222222",
  ADM = "33333333-3333-3333-3333-333333333333";
await db.exec(`insert into auth.users (id,email,raw_user_meta_data) values
 ('${A}','a@x.com','{"name":"Ada"}'),('${B}','b@x.com','{"full_name":"Bola G","picture":"https://p/x.jpg"}'),('${ADM}','adm@x.com','{"name":"Admin"}');
 update public.profiles set username='ada' where id='${A}'; update public.profiles set username='bola' where id='${B}';
 update public.profiles set role='admin' where id='${ADM}';`);
console.log((await db.query(`select name, avatar_url, role from public.profiles order by name`)).rows);

async function as(uid, sql, label) {
  const role = uid === "anon" ? "anon" : "authenticated";
  try {
    const r = await db.transaction(async (tx) => {
      await tx.exec(
        `set local role ${role}; select set_config('request.jwt.claim.sub', '${uid === "anon" ? "" : uid}', true);`,
      );
      return await tx.query(sql);
    });
    console.log(
      "  ok  ",
      label,
      JSON.stringify(r.rows).slice(0, label.includes("metrics") || label.includes("audit log") ? 2000 : 160),
    );
    return r.rows;
  } catch (e) {
    console.log("  DENY", label, "→", e.message.slice(0, 110));
    return null;
  }
}
const T = (s) => (process.argv.includes("--quiet") ? null : console.log("\n# " + s));

T("Phase 1 feed");
await as(
  A,
  `insert into opportunity_sources (name,domain,homepage,method,basis) values ('X','x.org','https://x.org','manual','Written permission from X') returning id`,
  "member creates source (expect DENY)",
);
const src = await as(
  ADM,
  `insert into opportunity_sources (id,name,domain,homepage,method,basis,status) values ('src-test','GrantHub','granthub.org','https://granthub.org','manual','Written permission from GrantHub','trusted') returning id`,
  "admin creates source",
);
const l = await as(
  ADM,
  `insert into external_listings (source_id,url,title,organisation,summary,type,closes_at) values ('src-test','https://granthub.org/a','Creative Fund 2027','GrantHub','Up to 1m','grant','2027-01-31') returning id, slug, review`,
  "admin adds listing (pending)",
);
const lid = l[0].id;
await as("anon", `select count(*) from external_listings`, "anon sees pending? (expect 0)");
await as(
  A,
  `update external_listings set review='approved' where id='${lid}' returning id`,
  "member approves (expect no rows)",
);
await as(
  ADM,
  `update external_listings set review='approved', review_reason=null, reviewed_at=now() where id='${lid}' returning review`,
  "admin approves",
);
await as("anon", `select title, slug from external_listings`, "anon sees approved");
await as(
  ADM,
  `update opportunity_sources set status='paused' where id='src-test' returning status`,
  "admin pauses source",
);
await as("anon", `select count(*) from external_listings`, "anon after pause (expect 0)");
await as(ADM, `update opportunity_sources set status='trusted' where id='src-test' returning status`, "admin resumes");
await as(
  A,
  `insert into saved_opportunities (opportunity_id) values ('${lid}'), ('op4') returning opportunity_id`,
  "member saves",
);
await as(B, `select * from saved_opportunities`, "other user reads saves (expect [])");
await as(
  A,
  `insert into listing_reports (listing_id, reason, details) values ('${lid}','expired','Closed already') returning status`,
  "member reports",
);
await as(
  "anon",
  `insert into listing_reports (listing_id, reason) values ('${lid}','other')`,
  "anon reports (expect DENY)",
);
await as(B, `select count(*) from listing_reports`, "other user reads reports (expect 0)");
await as(
  "anon",
  `insert into opportunity_events (type, opportunity_id, external, anon_id) values ('visit',null,false,'anon-1'),('view','${lid}',true,'anon-1')`,
  "anon logs events",
);
await as(
  A,
  `insert into opportunity_events (type, user_id) values ('visit','${B}')`,
  "member logs as someone else (expect DENY)",
);
await as(
  A,
  `insert into opportunity_events (type, opportunity_id) values ('visit',null),('save','${lid}'),('outbound','${lid}')`,
  "member logs events",
);
await as("anon", `select count(*) from opportunity_events`, "anon reads events (expect DENY)");
await as(A, `select * from feed_metrics(4)`, "member metrics (expect DENY)");
await as(ADM, `select * from feed_metrics(4)`, "admin metrics");
await as(
  ADM,
  `update listing_reports set status='actioned', resolved_at=now() returning status`,
  "admin resolves report",
);
await as(
  ADM,
  `update external_listings set removed_at=now(), removed_reason='Scam' where id='${lid}' returning removed_at is not null as removed`,
  "admin removes",
);
await as(ADM, `select action, target_type, reason from audit_logs order by id`, "audit log");
await as(A, `select count(*) from audit_logs`, "member reads audit (expect 0)");
await db.exec(`update external_listings set removed_at=null, closes_at='2020-01-01' where id='${lid}'`);
console.log("  expire_listings():", (await db.query(`select public.expire_listings() n`)).rows[0]);

T("Phase 2 social");
await as(A, `insert into follows (followee_id) values ('${B}') returning *`, "Ada follows Bola");
await as(A, `insert into follows (followee_id) values ('${A}')`, "self-follow (expect DENY)");
await as(
  A,
  `insert into follows (follower_id, followee_id) values ('${B}','${A}')`,
  "follow as someone else (expect DENY)",
);
const post = await as(
  B,
  `insert into posts (body, category_slug, tags) values ('Hello #world','music','{world}') returning id`,
  "Bola posts",
);
const pid = post[0].id;
await as(A, `insert into posts (author_id, body) values ('${B}','fake')`, "post as someone else (expect DENY)");
await as(A, `insert into posts (body, like_count) values ('x', 999)`, "set like_count (expect DENY)");
await as(A, `insert into post_likes (post_id) values ('${pid}')`, "Ada likes");
await as(A, `insert into post_reposts (post_id) values ('${pid}')`, "Ada reposts");
const c = await as(
  A,
  `insert into post_comments (post_id, body) values ('${pid}','Nice!') returning id`,
  "Ada comments",
);
await as(B, `insert into comment_likes (comment_id) values ('${c[0].id}')`, "Bola likes comment");
await as(A, `insert into bookmarks (post_id) values ('${pid}')`, "Ada bookmarks");
await as(B, `select count(*) from bookmarks`, "Bola reads bookmarks (expect 0)");
await as("anon", `select like_count, comment_count, repost_count from posts`, "counters");
await as(
  "anon",
  `select username, follower_count, following_count, post_count from profiles where username is not null order by username`,
  "profile counters",
);
await as(B, `select kind, title, href from notifications order by created_at`, "Bola's notifications");
await as(A, `select count(*) from notifications`, "Ada's notifications (expect 0, self/none)");
await as(A, `update notifications set read_at=now() returning id`, "Ada marks Bola's read (expect [])");
await as(B, `update notifications set read_at=now() returning kind`, "Bola marks read");
await as(B, `update notifications set title='x'`, "Bola edits title (expect DENY)");
await as(A, `delete from posts where id='${pid}' returning id`, "Ada deletes Bola's post (expect [])");
await as(A, `delete from post_likes where post_id='${pid}'`, "Ada unlikes");
await as("anon", `select like_count from posts`, "like_count after unlike");
await as(
  A,
  `insert into content_reports (target_type,target_id,reason) values ('post','${pid}','Spam') returning status`,
  "Ada reports post",
);
await db.exec(`update public.profiles set status='suspended' where id='${A}'`);
await as(A, `insert into posts (body) values ('I am suspended')`, "suspended user posts (expect DENY)");
await db.exec(`update public.profiles set status='active' where id='${A}'`);
await as(B, `delete from posts where id='${pid}' returning id`, "Bola deletes own post");
await as("anon", `select username, post_count from profiles where username='bola'`, "post_count after delete");
await as(A, `select public.delete_my_account()`, "Ada deletes account");
await as(
  "anon",
  `select username, follower_count from profiles where username='bola'`,
  "Bola followers after Ada deleted",
);
await as(A, `insert into storage.objects (bucket_id, name) values ('post-media','${A}/a.jpg')`, "upload own folder");
await as(
  A,
  `insert into storage.objects (bucket_id, name) values ('post-media','${B}/a.jpg')`,
  "upload other's folder (expect DENY)",
);

/* ───────────── Phase 3: Raises (asserted) ───────────── */
T("Phase 3 raises");
let failures = 0;
async function expect(uid, sql, label, want = "ok") {
  const rows = await as(uid, sql, label);
  const pass = want === "deny" ? rows === null : want === "ok" ? rows !== null : rows !== null && want(rows);
  if (!pass) {
    failures++;
    console.log("  ✗ FAILED:", label);
  }
  return rows;
}
const C = "44444444-4444-4444-4444-444444444444";
await db.exec(`insert into auth.users (id,email,raw_user_meta_data) values ('${C}','c@x.com','{"name":"Chi"}');
  update public.profiles set username='chi' where id='${C}';`);
const future = (d) => `current_date + ${d}`;

const [draft] = await expect(
  C,
  `insert into raises (title, category_slug, goal_minor, deadline) values ('Camera for my documentary', 'film', 120000, ${future(10)}) returning id, slug, status, creator_id`,
  "Chi starts a draft",
);
const rid = draft.id;
await expect(C, `select slug from raises where id='${rid}'`, "slug derived from title", (r) =>
  r[0].slug.startsWith("camera-for-my-documentary-"),
);
await expect(
  C,
  `insert into raises (title, status) values ('Sneaky live raise', 'active')`,
  "insert with status=active (expect DENY)",
  "deny",
);
await expect(C, `update raises set status='active' where id='${rid}'`, "creator self-publishes (expect DENY)", "deny");
await expect(C, `update raises set raised_minor=999999 where id='${rid}'`, "creator fakes total (expect DENY)", "deny");
await expect(
  C,
  `insert into raises (title, currency) values ('Euro raise attempt', 'EUR')`,
  "non-USD currency (expect DENY)",
  "deny",
);
await expect("anon", `select id from raises where id='${rid}'`, "anon can't see draft", (r) => r.length === 0);
await expect(B, `select id from raises where id='${rid}'`, "Bola can't see Chi's draft", (r) => r.length === 0);
await expect(
  B,
  `update raises set title='hijacked title here' where id='${rid}' returning id`,
  "Bola edits Chi's draft (expect [])",
  (r) => r.length === 0,
);
await expect(C, `select public.submit_raise('${rid}')`, "submit incomplete (expect DENY)", "deny");
await expect(
  C,
  `update raises set excerpt='A short documentary about Lagos street musicians.', story=repeat('The story of the film and why it matters. ', 5), need_summary='One Sony FX30 body with a kit lens', location='Lagos' where id='${rid}' returning id`,
  "Chi fills in the draft",
);
await expect(
  C,
  `insert into raise_media (raise_id, path) values ('${rid}', '${C}/${rid}/cover.webp')`,
  "Chi adds media",
);
await expect(
  C,
  `insert into raise_breakdown (raise_id, label, amount_minor) values ('${rid}', 'Sony FX30', 120000)`,
  "Chi adds breakdown",
);
await expect(
  C,
  `insert into raise_evidence (raise_id, kind, name, path) values ('${rid}', 'quote', 'quote.pdf', '${C}/${rid}/quote.pdf')`,
  "Chi adds evidence",
);
await expect(
  B,
  `insert into raise_media (raise_id, path) values ('${rid}', 'x.jpg')`,
  "Bola adds media to Chi's raise (expect DENY)",
  "deny",
);
await expect(C, `select status from public.submit_raise('${rid}')`, "Chi submits", (r) => r[0].status === "pending");
await expect(
  C,
  `insert into raise_media (raise_id, path) values ('${rid}', 'late.jpg')`,
  "media after submit (expect DENY)",
  "deny",
);
await expect(
  C,
  `update raises set goal_minor=500000 where id='${rid}'`,
  "goal change after submit (expect DENY)",
  "deny",
);
await expect("anon", `select id from raises where id='${rid}'`, "anon can't see pending", (r) => r.length === 0);
await expect(
  ADM,
  `select status from raises where id='${rid}'`,
  "admin sees pending",
  (r) => r[0]?.status === "pending",
);
await expect(
  ADM,
  `select name from raise_evidence where raise_id='${rid}'`,
  "admin reads evidence",
  (r) => r.length === 1,
);
await expect(B, `select public.review_raise('${rid}', true)`, "member approves (expect DENY)", "deny");
await expect(
  ADM,
  `select public.review_raise('${rid}', false, 'short')`,
  "reject without real reason (expect DENY)",
  "deny",
);
await expect(
  ADM,
  `select status, reject_reason from public.review_raise('${rid}', false, 'Please add a photo of the quote.')`,
  "admin rejects with reason",
  (r) => r[0].status === "rejected",
);
await expect(C, `select title, href, type, kind from notifications`, "Chi notified of rejection", (r) =>
  r.some((n) => n.title.includes("Changes needed")),
);
await expect(
  C,
  `insert into raise_evidence (raise_id, kind, name) values ('${rid}', 'image', 'quote-photo.jpg')`,
  "Chi fixes rejected raise",
);
await expect(C, `select status from public.submit_raise('${rid}')`, "Chi resubmits", (r) => r[0].status === "pending");
await expect(
  ADM,
  `select status from public.review_raise('${rid}', true)`,
  "admin approves",
  (r) => r[0].status === "active",
);
await expect(
  "anon",
  `select title, raised_minor, contributor_count from raises where id='${rid}'`,
  "anon sees live raise",
  (r) => r.length === 1 && Number(r[0].raised_minor) === 0,
);
await expect("anon", `select path from raise_media where raise_id='${rid}'`, "anon sees media", (r) => r.length === 1);
await expect(
  "anon",
  `select label from raise_breakdown where raise_id='${rid}'`,
  "anon sees breakdown",
  (r) => r.length === 1,
);
await expect(
  "anon",
  `select name from raise_evidence where raise_id='${rid}'`,
  "anon can't read evidence",
  (r) => r.length === 0,
);
await expect(
  B,
  `select name from raise_evidence where raise_id='${rid}'`,
  "Bola can't read evidence",
  (r) => r.length === 0,
);
await expect(
  C,
  `update raises set story=story || ' Thanks!' where id='${rid}' returning id`,
  "creator polishes story on live raise",
  (r) => r.length === 1,
);
await expect(
  C,
  `update raises set title='Completely different title' where id='${rid}'`,
  "title change on live raise (expect DENY)",
  "deny",
);
await expect(
  C,
  `delete from raises where id='${rid}' returning id`,
  "delete live raise (expect [])",
  (r) => r.length === 0,
);
await expect(
  ADM,
  `select action, reason from audit_logs where target_type='raise' order by id`,
  "audit trail",
  (r) => r.map((x) => x.action).join(",") === "raise.submit,raise.reject,raise.submit,raise.approve",
);

// Saves + updates notify supporters
await expect(B, `insert into raise_saves (raise_id) values ('${rid}')`, "Bola saves the raise");
await expect(
  B,
  `insert into raise_updates (raise_id, title, body) values ('${rid}', 'Hi', 'Not my raise at all')`,
  "Bola posts update on Chi's raise (expect DENY)",
  "deny",
);
await expect(
  C,
  `insert into raise_updates (raise_id, title, body) values ('${rid}', 'Shoot day one', 'We filmed three performers today.') returning id`,
  "Chi posts update",
);
await expect(
  B,
  `select title, type from notifications where type='update'`,
  "Bola notified of update",
  (r) => r.length === 1,
);
await expect(
  "anon",
  `select title from raise_updates where raise_id='${rid}'`,
  "anon reads updates",
  (r) => r.length === 1,
);

// Contributions: browser can't write; totals derive from succeeded only
await expect(
  B,
  `insert into contributions (raise_id, user_id, amount_minor, status) values ('${rid}', '${B}', 5000, 'succeeded')`,
  "browser inserts contribution (expect DENY)",
  "deny",
);
await db.exec(`insert into public.contributions (raise_id, user_id, amount_minor, status, psp_ref) values
  ('${rid}', '${B}', 5000, 'succeeded', 'p1'), ('${rid}', '${B}', 2500, 'succeeded', 'p2'),
  ('${rid}', '${ADM}', 9000, 'pending', 'p3'), ('${rid}', null, 1000, 'succeeded', 'p4');`);
await expect(
  "anon",
  `select raised_minor, contributor_count from raises where id='${rid}'`,
  "totals from succeeded only",
  (r) => Number(r[0].raised_minor) === 8500 && r[0].contributor_count === 2,
);
await db.exec(`update public.contributions set status='refunded' where psp_ref='p2'`);
await expect(
  "anon",
  `select raised_minor from raises where id='${rid}'`,
  "refund lowers total",
  (r) => Number(r[0].raised_minor) === 6000,
);
await expect(B, `select count(*)::int n from contributions`, "Bola sees only his own", (r) => r[0].n === 2);
await expect(
  C,
  `select count(*)::int n from contributions`,
  "creator sees succeeded on own raise",
  (r) => r[0].n === 2,
);
await expect(
  "anon",
  `select user_id, raises_backed from public.supporter_leaderboard()`,
  "leaderboard (named, succeeded)",
  (r) => r.length === 1 && r[0].user_id === B,
);

// Extensions
const dl = (await db.query(`select deadline from public.raises where id='${rid}'`)).rows[0].deadline;
await expect(
  B,
  `select public.request_raise_extension('${rid}', current_date + 12, 'Not mine but trying anyway')`,
  "Bola requests extension (expect DENY)",
  "deny",
);
await expect(
  C,
  `select public.request_raise_extension('${rid}', current_date + 30, 'Need more time to reach people')`,
  "extension > 7 days (expect DENY)",
  "deny",
);
const [ext] = await expect(
  C,
  `select id, status from public.request_raise_extension('${rid}', current_date + 15, 'A festival feature brought new interest')`,
  "Chi requests +5 days",
  (r) => r[0].status === "pending",
);
await expect(
  C,
  `select public.request_raise_extension('${rid}', current_date + 16, 'One more time please, thanks')`,
  "second request (expect DENY)",
  "deny",
);
await expect(B, `select id from raise_extensions`, "Bola can't see extensions", (r) => r.length === 0);
await expect(
  C,
  `select public.decide_raise_extension('${ext.id}', true)`,
  "creator approves own (expect DENY)",
  "deny",
);
await expect(
  ADM,
  `select status from public.decide_raise_extension('${ext.id}', true, 'Fair reason')`,
  "admin approves extension",
  (r) => r[0].status === "approved",
);
await expect(
  "anon",
  `select deadline, original_deadline from raises where id='${rid}'`,
  "deadline moved",
  (r) => String(r[0].original_deadline) === String(dl) && String(r[0].deadline) !== String(dl),
);
await expect(
  "anon",
  `select status, reason from raise_extensions where raise_id='${rid}'`,
  "anon sees approved extension",
  (r) => r.length === 1 && r[0].status === "approved",
);
// The embed the Raise page uses must work for signed-out visitors (evidence comes back empty).
await expect(
  "anon",
  `select r.id,
     (select count(*) from raise_evidence e where e.raise_id = r.id)::int ev,
     (select count(*) from raise_extensions x where x.raise_id = r.id)::int ext,
     (select count(*) from raise_media m where m.raise_id = r.id)::int media
   from raises r where r.id='${rid}'`,
  "anon page embed (evidence hidden)",
  (r) => r.length === 1 && r[0].ev === 0 && r[0].ext === 1 && r[0].media === 1,
);
await expect(
  B,
  `select title from notifications where title like 'Deadline extended%'`,
  "supporter notified of extension",
  (r) => r.length === 1,
);

// Withdraw, delete drafts, cancel, close
const [d2] = await expect(
  C,
  `insert into raises (title) values ('Second draft raise') returning id`,
  "Chi starts another draft",
);
await expect(C, `delete from raises where id='${d2.id}' returning id`, "Chi deletes own draft", (r) => r.length === 1);
await expect(
  B,
  `select public.cancel_raise('${rid}', 'Reported as misleading content')`,
  "member cancels (expect DENY)",
  "deny",
);
await db.exec(`update public.raises set deadline = current_date - 1 where id='${rid}'`);
await expect(ADM, `select public.close_ended_raises()`, "admin calls close directly (expect DENY)", "deny");
const closed = (await db.query(`select public.close_ended_raises() n`)).rows[0].n;
await expect(
  "anon",
  `select status from raises where id='${rid}'`,
  `close ended (closed ${closed}) → unsuccessful (6000 < 120000)`,
  (r) => r[0].status === "unsuccessful",
);
await expect("anon", `select id from raises where id='${rid}'`, "ended raise still public", (r) => r.length === 1);

// Storage
await expect(
  C,
  `insert into storage.objects (bucket_id, name) values ('raise-media','${C}/${rid}/b.jpg')`,
  "raise-media own folder",
);
await expect(
  C,
  `insert into storage.objects (bucket_id, name) values ('raise-media','${B}/x/b.jpg')`,
  "raise-media other folder (expect DENY)",
  "deny",
);
await expect(
  C,
  `insert into storage.objects (bucket_id, name) values ('raise-evidence','${C}/${rid}/q.pdf')`,
  "evidence own folder",
);
await expect(
  B,
  `select name from storage.objects where bucket_id='raise-evidence'`,
  "Bola can't list Chi's evidence",
  (r) => r.length === 0,
);
await expect(
  ADM,
  `select name from storage.objects where bucket_id='raise-evidence'`,
  "admin reads evidence files",
  (r) => r.length === 1,
);

console.log(failures ? `\n✗ Phase 3: ${failures} assertion(s) failed` : "\n✓ Phase 3: all assertions passed");
if (failures) process.exit(1);
