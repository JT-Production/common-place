import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
// Run: npm i --no-save @electric-sql/pglite && node supabase/tests/pglite-rls.mjs
const M = new URL("../migrations/", import.meta.url).pathname;
const db = new PGlite();
const stub = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
grant usage on schema public to anon, authenticated, service_role;
create schema auth; grant usage on schema auth to anon, authenticated;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}', created_at timestamptz default now(), last_sign_in_at timestamptz);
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
  "0006_admin_support.sql",
  "0007_orgs_verification.sql",
  "0008_stars_sharing.sql",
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
for (const f of [
  "0002_phase0.sql",
  "0003_opportunity_feed.sql",
  "0004_social.sql",
  "0005_raises.sql",
  "0006_admin_support.sql",
  "0007_orgs_verification.sql",
  "0008_stars_sharing.sql",
]) {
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
await as(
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

/* ───────────── 0006: admin console + support (asserted) ───────────── */
T("0006 admin + support");
const before = failures;
const D = "55555555-5555-5555-5555-555555555555"; // Ada deleted her account earlier: use a fresh member
await db.exec(`insert into auth.users (id,email,raw_user_meta_data) values ('${D}','d@x.com','{"name":"Dayo"}');
  update public.profiles set username='dayo' where id='${D}';`);
// Support tickets
const [{ open_support_ticket: tid }] = await expect(
  D,
  `select open_support_ticket('account', 'Cannot change my email', 'I tried to change my email twice and nothing happened.')`,
  "Dayo opens a ticket",
);
await expect(
  D,
  `select open_support_ticket('account', 'Short', 'too short')`,
  "message too short (expect DENY)",
  "deny",
);
await expect(
  "anon",
  `select open_support_ticket('other', 'Hello there', 'Anonymous visitors should not open tickets.')`,
  "anon opens ticket (expect DENY)",
  "deny",
);
await expect(
  D,
  `insert into support_tickets (category, subject) values ('other', 'Direct insert')`,
  "direct insert (expect DENY)",
  "deny",
);
await expect(
  D,
  `select ref, status from support_tickets`,
  "Dayo sees her ticket",
  (r) => r.length === 1 && r[0].ref >= 1001,
);
await expect(B, `select * from support_tickets`, "Bola can't see it", (r) => r.length === 0);
await expect(B, `select reply_support_ticket('${tid}', 'Sneaky reply')`, "Bola replies (expect DENY)", "deny");
await expect(ADM, `select reply_support_ticket('${tid}', 'Thanks, we have fixed it on our side.')`, "admin replies");
await expect(
  D,
  `select status from support_tickets where id='${tid}'`,
  "status awaiting_reply",
  (r) => r[0].status === "awaiting_reply",
);
await expect(
  D,
  `select from_staff from support_messages where ticket_id='${tid}' order by created_at`,
  "Dayo sees 2 messages, 2nd from staff",
  (r) => r.length === 2 && r[1].from_staff === true,
);
await expect(
  D,
  `select kind, title, href from notifications where kind='support'`,
  "Dayo notified of the reply",
  (r) => r.length === 1 && r[0].href === `/support/${tid}`,
);
await expect(D, `select reply_support_ticket('${tid}', 'Works now, thank you!')`, "Dayo replies");
await expect(
  D,
  `select status from support_tickets where id='${tid}'`,
  "status back to open",
  (r) => r[0].status === "open",
);
await expect(ADM, `select set_support_ticket_status('${tid}', 'resolved')`, "admin resolves");
await expect(ADM, `select action from audit_logs where target_type='support_ticket'`, "resolve audited", (r) =>
  r.some((x) => x.action === "support.resolved"),
);
await expect(
  B,
  `select set_support_ticket_status('${tid}', 'open')`,
  "Bola reopens Dayo's ticket (expect DENY)",
  "deny",
);

// Users
await expect(D, `select * from admin_list_users()`, "member lists users (expect DENY)", "deny");
await expect(
  ADM,
  `select email, raises_count from admin_list_users()`,
  "admin lists users with email",
  (r) => r.length >= 4 && r.some((x) => x.email === "d@x.com"),
);
await expect(
  ADM,
  `select name from admin_list_users('${B}')`,
  "admin gets one user",
  (r) => r.length === 1 && r[0].name === "Bola G",
);
await expect(
  D,
  `select admin_set_user_status('${B}', 'suspended', 'Spamming posts')`,
  "member suspends (expect DENY)",
  "deny",
);
await expect(D, `update profiles set status='suspended' where id='${B}'`, "direct status update (expect DENY)", "deny");
await expect(
  ADM,
  `select admin_set_user_status('${ADM}', 'suspended', 'Testing self')`,
  "admin suspends self (expect DENY)",
  "deny",
);
await expect(ADM, `select admin_set_user_status('${B}', 'restricted', 'x')`, "reason too short (expect DENY)", "deny");
await expect(ADM, `select admin_set_user_status('${B}', 'restricted', 'Repeated spam links')`, "admin restricts Bola");
await expect(B, `insert into posts (body) values ('still here?')`, "restricted Bola posts (expect DENY)", "deny");
await expect(
  B,
  `select title from notifications where kind='account'`,
  "Bola notified",
  (r) => r.length === 1 && /restricted/.test(r[0].title),
);
await expect(ADM, `select admin_set_user_status('${B}', 'active', 'Appeal accepted')`, "admin reinstates");
await expect(
  ADM,
  `select action, reason from audit_logs where target_type='user' order by id`,
  "user actions audited",
  (r) => r.map((x) => x.action).join() === "user.restricted,user.reinstated",
);
await expect(ADM, `select admin_set_verification('${D}', true)`, "admin verifies Dayo");
await expect(
  D,
  `select verification from profiles where id='${D}'`,
  "Dayo verified",
  (r) => r[0].verification === "verified",
);
await expect(ADM, `select admin_set_verification('${D}', false)`, "decline without reason (expect DENY)", "deny");

// Reports
const [rep] = await expect(
  B,
  `insert into content_reports (target_type, target_id, reason) values ('raise', '${rid}', 'Misleading') returning id`,
  "Bola reports a Raise",
);
await expect(
  ADM,
  `update content_reports set status='dismissed' where id='${rep.id}'`,
  "direct report update (expect DENY)",
  "deny",
);
await expect(
  D,
  `select admin_update_report('${rep.id}', 'investigating')`,
  "member updates report (expect DENY)",
  "deny",
);
await expect(ADM, `select admin_update_report('${rep.id}', 'investigating')`, "admin investigates");
await expect(ADM, `select admin_update_report('${rep.id}', 'actioned')`, "action without note (expect DENY)", "deny");
await expect(
  ADM,
  `select admin_update_report('${rep.id}', 'actioned', 'Asked creator to fix the story')`,
  "admin actions report",
);
await expect(
  ADM,
  `select status, resolution, resolved_by is not null as by from content_reports where id='${rep.id}'`,
  "report resolved",
  (r) => r[0].status === "actioned" && r[0].by,
);

// Metrics
await expect(D, `select admin_metrics()`, "member metrics (expect DENY)", "deny");
await expect(
  ADM,
  `select admin_metrics(14) as m`,
  "admin metrics",
  (r) => r[0].m.daily.length === 14 && r[0].m.totals.members >= 4 && r[0].m.totals.open_tickets === 0,
);

console.log(
  failures > before ? `\n✗ 0006: ${failures - before} assertion(s) failed` : "\n✓ 0006: all assertions passed",
);
if (failures) process.exit(1);

// ═════════════ 0007: verification, contact, suspended creators, organisations ═════════════
const before7 = failures;
const O = "66666666-6666-6666-6666-666666666666",
  E = "77777777-7777-7777-7777-777777777777";
await db.exec(`insert into auth.users (id,email,raw_user_meta_data) values ('${E}','e@x.com','{"name":"Efe","account_type":"admin"}');
  update public.profiles set username='efe' where id='${E}';`);
T("0007 identity verification");
await expect(
  E,
  `insert into storage.objects (bucket_id, name) values ('identity-docs','${E}/id-1.jpg')`,
  "Efe uploads ID",
);
await expect(
  E,
  `insert into storage.objects (bucket_id, name) values ('identity-docs','${C}/x.jpg')`,
  "upload to another folder (expect DENY)",
  "deny",
);
await expect(
  C,
  `select name from storage.objects where bucket_id='identity-docs'`,
  "Chi can't see Efe's ID",
  (r) => r.length === 0,
);
await expect(
  E,
  `select submit_verification_request('Efe Ade', 'passport', 'Nigeria', '${C}/x.jpg')`,
  "submit someone else's path (expect DENY)",
  "deny",
);
await expect(
  E,
  `select submit_verification_request('Efe Ade', 'passport', 'Nigeria', '${E}/missing.jpg')`,
  "submit missing file (expect DENY)",
  "deny",
);
await expect(
  E,
  `select submit_verification_request('Efe Ade', 'passport', 'Nigeria', '${E}/id-1.jpg')`,
  "Efe submits ID",
);
await expect(
  E,
  `select verification from profiles where id='${E}'`,
  "profile now pending",
  (r) => r[0].verification === "pending",
);
await expect(
  E,
  `select submit_verification_request('Efe Ade', 'passport', 'Nigeria', '${E}/id-1.jpg')`,
  "second pending request (expect DENY)",
  "deny",
);
await expect(
  E,
  `delete from storage.objects where bucket_id='identity-docs' and name='${E}/id-1.jpg' returning name`,
  "can't delete submitted ID",
  (r) => r.length === 0,
);
await expect(C, `select * from verification_requests`, "others see no requests", (r) => r.length === 0);
await expect("anon", `select * from verification_requests`, "anon reads requests (expect DENY)", "deny");
await expect(
  ADM,
  `select legal_name, document_path from verification_requests where status='pending'`,
  "admin sees the request",
  (r) => r.length === 1,
);
await expect(
  ADM,
  `select name from storage.objects where bucket_id='identity-docs'`,
  "admin can open the document",
  (r) => r.length === 1,
);
await expect(ADM, `select admin_set_verification('${E}', false, 'Photo is blurry')`, "admin declines");
await expect(
  E,
  `select status, decision_reason from verification_requests`,
  "request rejected with reason",
  (r) => r[0].status === "rejected" && r[0].decision_reason === "Photo is blurry",
);
await expect(
  E,
  `select verification from profiles where id='${E}'`,
  "profile back to unverified",
  (r) => r[0].verification === "unverified",
);
await db.exec(`insert into storage.objects (bucket_id, name) values ('identity-docs','${E}/id-2.jpg')`);
await expect(
  E,
  `select submit_verification_request('Efe Ade', 'national_id', 'Nigeria', '${E}/id-2.jpg')`,
  "Efe resubmits",
);
await expect(ADM, `select admin_set_verification('${E}', true)`, "admin approves");
await expect(
  E,
  `select status from verification_requests order by created_at desc limit 1`,
  "latest request approved",
  (r) => r[0].status === "approved",
);
await expect(
  E,
  `select verification from profiles where id='${E}'`,
  "Efe verified",
  (r) => r[0].verification === "verified",
);
await expect(
  E,
  `select submit_verification_request('Efe Ade', 'passport', 'Nigeria', '${E}/id-2.jpg')`,
  "already verified (expect DENY)",
  "deny",
);
await expect(
  E,
  `select title from notifications where user_id='${E}' and kind='account' order by created_at`,
  "Efe told both outcomes",
  (r) => r.length >= 2,
);

T("0007 contact form");
const [{ submit_contact_message: ref }] = await expect(
  "anon",
  `select submit_contact_message('Visitor', 'v@example.com', 'press', 'Hello, I write for a magazine and would love to chat.')`,
  "anon sends contact message",
);
if (ref < 5001) {
  failures++;
  console.log("  ✗ FAILED: ref starts at 5001");
}
await expect(
  "anon",
  `select submit_contact_message('Visitor', 'v@example.com', 'press', 'too short')`,
  "short message (expect DENY)",
  "deny",
);
await expect(
  "anon",
  `select submit_contact_message('Visitor', 'not-an-email', 'press', 'Hello, this is long enough to send though.')`,
  "bad email (expect DENY)",
  "deny",
);
await expect(
  "anon",
  `select submit_contact_message('Visitor', 'v@example.com', 'nonsense', 'Hello, this is long enough to send though.')`,
  "bad topic (expect DENY)",
  "deny",
);
await expect(
  "anon",
  `select submit_contact_message('Visitor', 'V@example.com', 'general', 'Second message from the same visitor here.')`,
  "2nd message ok",
);
await expect(
  D,
  `select submit_contact_message('Dayo', 'v@example.com', 'general', 'Third message from the same email address.')`,
  "3rd message (signed in) ok",
);
await expect(
  "anon",
  `select submit_contact_message('Visitor', 'v@example.com', 'general', 'Fourth message within the hour, blocked.')`,
  "4th per email per hour (expect DENY)",
  "deny",
);
await expect("anon", `select * from contact_messages`, "anon reads messages (expect DENY)", "deny");
await expect(D, `select * from contact_messages`, "member reads none", (r) => r.length === 0);
const msgs = await expect(
  ADM,
  `select id, ref, user_id from contact_messages order by ref`,
  "admin reads messages",
  (r) => r.length === 3 && r[2].user_id === D,
);
await expect(
  D,
  `select admin_set_contact_status('${msgs[0].id}', 'resolved')`,
  "member resolves (expect DENY)",
  "deny",
);
await expect(ADM, `select admin_set_contact_status('${msgs[0].id}', 'resolved')`, "admin resolves");

T("0007 suspended creators");
const pub = await as(
  "anon",
  `select count(*)::int n from raises where creator_id='${C}'`,
  "anon sees Chi's public Raises",
);
await expect(
  ADM,
  `select admin_set_user_status('${C}', 'suspended', 'Repeated policy breaches')`,
  "admin suspends Chi",
);
await expect(
  "anon",
  `select count(*)::int n from raises where creator_id='${C}'`,
  "Chi's Raises hidden",
  (r) => r[0].n === 0,
);
await expect(
  C,
  `select count(*)::int n from raises where creator_id='${C}'`,
  "Chi still sees own",
  (r) => r[0].n >= pub[0].n,
);
await expect(
  ADM,
  `select count(*)::int n from raises where creator_id='${C}'`,
  "admin still sees them",
  (r) => r[0].n >= pub[0].n,
);
await expect(ADM, `select admin_set_user_status('${C}', 'active', 'Appeal accepted')`, "admin reinstates Chi");
await expect(
  "anon",
  `select count(*)::int n from raises where creator_id='${C}'`,
  "Chi's Raises back",
  (r) => r[0].n === pub[0].n,
);

T("0007 organisations");
await db.exec(`insert into auth.users (id,email,raw_user_meta_data) values
  ('${O}','grants@lagosarts.org','{"account_type":"institution","org_name":"Lagos Arts Trust","org_kind":"foundation","name":"Ignored"}');`);
await expect(
  ADM,
  `select account_type, onboarded, name from profiles where id in ('${O}','${E}') order by name`,
  "sign-up trigger sets account types",
  (r) =>
    r.find((x) => x.name === "Lagos Arts Trust")?.account_type === "institution" &&
    r.find((x) => x.name === "Efe")?.account_type === "individual",
);
const [org] = await expect(
  "anon",
  `select id, slug, kind, contact_email, verification from organisations where owner_id='${O}'`,
  "org row created",
  (r) =>
    r[0].slug === "lagos-arts-trust" && r[0].kind === "foundation" && r[0].contact_email === "grants@lagosarts.org",
);
await expect(
  O,
  `insert into raises (title, category_slug, goal_minor, deadline) values ('Org raise attempt', 'film', 5000, current_date + 10)`,
  "org creates a Raise (expect DENY)",
  "deny",
);
await expect(O, `select submit_org_verification()`, "verify without details (expect DENY)", "deny");
await expect(
  O,
  `update organisations set verification='verified' where id='${org.id}'`,
  "org self-verifies (expect DENY)",
  "deny",
);
await expect(
  O,
  `update organisations set website='https://lagosarts.org', description='We fund emerging artists across Lagos with small grants.' where id='${org.id}' returning slug`,
  "org fills profile",
);
await expect(
  D,
  `update organisations set name='Hijacked' where id='${org.id}' returning id`,
  "member edits org (no rows)",
  (r) => r.length === 0,
);
await expect(O, `select submit_org_verification()`, "org submits for verification");
await expect(D, `select admin_set_org_verification('${org.id}', true)`, "member verifies org (expect DENY)", "deny");
await expect(
  ADM,
  `select name, login_email, verification from admin_list_organisations()`,
  "admin lists orgs",
  (r) => r[0].verification === "pending" && r[0].login_email === "grants@lagosarts.org",
);

T("0007 opportunities");
const oppSql = (st) =>
  `insert into org_opportunities (org_id, type, title, summary, closes_at, required_documents, status) values ('${org.id}', 'grant', 'Emerging Artist Grant', 'Small grants for emerging Lagos artists.', current_date + 20, '{CV}', '${st}') returning id, slug, status`;
await expect(O, oppSql("open"), "publish before verified (expect DENY)", "deny");
const [opp] = await expect(O, oppSql("draft"), "org saves draft", (r) =>
  r[0].slug.startsWith("emerging-artist-grant-"),
);
await expect("anon", `select id from org_opportunities`, "anon can't see draft", (r) => r.length === 0);
await expect(
  D,
  `insert into org_opportunities (org_id, type, title, summary, closes_at) values ('${org.id}', 'grant', 'Fake opportunity', 'Posted by a member.', current_date + 5)`,
  "member posts for org (expect DENY)",
  "deny",
);
await expect(ADM, `select admin_set_org_verification('${org.id}', true)`, "admin verifies org");
await expect(D, `insert into org_follows (org_id) values ('${org.id}')`, "Dayo follows the org");
await expect(
  O,
  `update org_opportunities set status='open' where id='${opp.id}' returning status, published_at is not null as pub`,
  "org publishes",
  (r) => r[0].pub,
);
await expect(
  D,
  `select title, href from notifications where user_id='${D}' and type='opportunity'`,
  "follower told about new opportunity",
  (r) => r.length === 1 && r[0].href.startsWith("/opportunities/emerging-artist-grant-"),
);
await expect("anon", `select title, applicant_count from org_opportunities`, "anon sees it", (r) => r.length === 1);
await expect(
  O,
  `update org_opportunities set status='unpublished' where id='${opp.id}'`,
  "org sets unpublished (expect DENY)",
  "deny",
);
await expect(
  O,
  `update org_opportunities set applicant_count=99 where id='${opp.id}'`,
  "org fakes count (expect DENY)",
  "deny",
);
await expect(
  O,
  `update organisations set name='Lagos Arts Trust Ltd' where id='${org.id}' returning verification`,
  "renaming a verified org needs re-check",
  (r) => r[0].verification === "pending",
);
await expect("anon", `select id from org_opportunities`, "existing opportunity stays up", (r) => r.length === 1);
await expect(ADM, `select admin_set_org_verification('${org.id}', true)`, "admin re-verifies");

T("0007 applications");
await expect(
  D,
  `insert into storage.objects (bucket_id, name) values ('application-docs','${D}/cv.pdf')`,
  "Dayo uploads CV",
);
await expect(
  D,
  `select apply_to_opportunity('${opp.id}', 'I have shown work at three Lagos galleries.', '[]', null, '[]')`,
  "apply without CV (expect DENY)",
  "deny",
);
await expect(
  D,
  `select apply_to_opportunity('${opp.id}', 'I have shown work at three Lagos galleries.', '[]', null, '[{"label":"CV","path":"${C}/cv.pdf","name":"cv.pdf"}]')`,
  "attach someone else's file (expect DENY)",
  "deny",
);
await expect(
  O,
  `select apply_to_opportunity('${opp.id}', 'An organisation applying to itself here.', '[]', null, '[]')`,
  "org applies (expect DENY)",
  "deny",
);
const [{ apply_to_opportunity: app }] = await expect(
  D,
  `select apply_to_opportunity('${opp.id}', 'I have shown work at three Lagos galleries.', '[{"q":"Budget","a":"$500"}]', 'https://dayo.art', '[{"label":"cv","path":"${D}/cv.pdf","name":"cv.pdf","size":1200,"mime":"application/pdf"}]')`,
  "Dayo applies",
);
await expect(
  D,
  `select apply_to_opportunity('${opp.id}', 'I have shown work at three Lagos galleries.', '[]', null, '[{"label":"CV","path":"${D}/cv.pdf"}]')`,
  "duplicate application (expect DENY)",
  "deny",
);
await expect(
  O,
  `select a.status, d.file_name from opportunity_applications a join application_documents d on d.application_id=a.id`,
  "org sees application + doc",
  (r) => r.length === 1,
);
await expect(
  O,
  `select name from storage.objects where bucket_id='application-docs'`,
  "org can open the CV",
  (r) => r.length === 1,
);
await expect(E, `select * from opportunity_applications`, "other member sees none", (r) => r.length === 0);
await expect(
  E,
  `select name from storage.objects where bucket_id='application-docs'`,
  "other member can't open CV",
  (r) => r.length === 0,
);
await expect(
  D,
  `delete from storage.objects where name='${D}/cv.pdf' returning name`,
  "attached CV can't be deleted",
  (r) => r.length === 0,
);
await expect(O, `select title from notifications where user_id='${O}'`, "org notified", (r) =>
  r.some((n) => n.title.startsWith("New application")),
);
await expect(O, `select decide_application('${app}', 'rejected')`, "decline without note (expect DENY)", "deny");
await expect(E, `select decide_application('${app}', 'accepted', 'Sneaky')`, "member decides (expect DENY)", "deny");
await expect(O, `select decide_application('${app}', 'under_review')`, "under review");
await expect(O, `select decide_application('${app}', 'shortlisted')`, "shortlisted");
await expect(O, `select decide_application('${app}', 'under_review')`, "back to review (expect DENY)", "deny");
await expect(O, `select save_application_note('${app}', 'Strong portfolio')`, "org saves note");
await expect(D, `select * from application_notes`, "applicant can't read notes", (r) => r.length === 0);
await expect(
  O,
  `select decide_application('${app}', 'accepted', 'Congratulations! We will email next steps.')`,
  "accepted",
);
await expect(D, `select withdraw_application('${app}')`, "withdraw after acceptance (expect DENY)", "deny");
await expect(O, `select decide_application('${app}', 'completed')`, "completed");
await expect(
  D,
  `select status from application_events where application_id='${app}' order by id`,
  "timeline",
  (r) => r.map((x) => x.status).join() === "submitted,under_review,shortlisted,accepted,completed",
);
await expect(D, `select status, decision_note from opportunity_applications`, "Dayo sees decision note", (r) =>
  r[0].decision_note.startsWith("Congratulations"),
);
await expect(
  D,
  `select count(*)::int n from notifications where user_id='${D}' and type='application'`,
  "Dayo notified at each step",
  (r) => r[0].n === 4,
);
await db.exec(`insert into storage.objects (bucket_id, name) values ('application-docs','${E}/cv.pdf')`);
const [{ apply_to_opportunity: app2 }] = await expect(
  E,
  `select apply_to_opportunity('${opp.id}', 'Second applicant with a decent pitch.', '[]', null, '[{"label":"CV","path":"${E}/cv.pdf","name":"cv.pdf"}]')`,
  "Efe applies",
);
await expect(E, `select withdraw_application('${app2}')`, "Efe withdraws");
await expect(
  "anon",
  `select applicant_count from org_opportunities where id='${opp.id}'`,
  "count after withdrawal",
  (r) => r[0].applicant_count === 1,
);
await expect(
  ADM,
  `select admin_set_opportunity_published('${opp.id}', false)`,
  "unpublish without reason (expect DENY)",
  "deny",
);
await expect(
  ADM,
  `select admin_set_opportunity_published('${opp.id}', false, 'Misleading eligibility')`,
  "admin unpublishes",
);
await expect("anon", `select id from org_opportunities`, "hidden from public", (r) => r.length === 0);
await expect(
  O,
  `update org_opportunities set status='open' where id='${opp.id}'`,
  "org republishes (expect DENY)",
  "deny",
);
await expect(
  D,
  `select id from opportunity_applications`,
  "applicant still sees own application",
  (r) => r.length === 1,
);
await expect(ADM, `select admin_set_opportunity_published('${opp.id}', true)`, "admin restores");
await expect("anon", `select status from org_opportunities`, "live again", (r) => r[0]?.status === "open");
await expect(ADM, `select admin_set_user_status('${O}', 'suspended', 'Fraud investigation')`, "admin suspends org");
await expect(
  "anon",
  `select (select count(*) from org_opportunities)::int o, (select count(*) from organisations where id='${org.id}')::int g`,
  "suspended org hidden",
  (r) => r[0].o === 0 && r[0].g === 0,
);
await expect(
  ADM,
  `select applications, live_opportunities from admin_list_organisations()`,
  "admin counts",
  (r) => r[0].applications === 2,
);
await expect(D, `select action from audit_logs`, "member reads audit (expect none)", (r) => r.length === 0);

console.log(
  failures > before7 ? `\n✗ 0007: ${failures - before7} assertion(s) failed` : "\n✓ 0007: all assertions passed",
);

// ═════════════ 0008: Star Radar + Shareable Raises ═════════════
const before8 = failures;
const F = "88888888-8888-8888-8888-888888888888",
  G = "99999999-9999-9999-9999-999999999999";
await db.exec(`insert into auth.users (id,email,raw_user_meta_data) values ('${F}','f@x.com','{"name":"Funmi"}'),('${G}','g@x.com','{"name":"Gbenga"}');
  update public.profiles set username='funmi' where id='${F}'; update public.profiles set username='gbenga' where id='${G}';`);
const score = async (u) =>
  (await db.query(`select coalesce((select score from public.star_totals where user_id='${u}'), 0)::int s`)).rows[0].s;
const pts = async (u, act) =>
  (
    await db.query(
      `select coalesce(sum(points), 0)::int s from public.star_events where user_id='${u}' and activity='${act}' and reversed_at is null`,
    )
  ).rows[0].s;
const check = async (label, got, want) => {
  const ok = got === want;
  if (!ok) failures++;
  console.log(ok ? "  ok  " : "  ✗ FAILED:", label, `→ ${got}${ok ? "" : ` (want ${want})`}`);
};
const long = (n) => `Working on a new mural series for the Lagos art walk, part ${n}.`;

T("0008 star config + privacy");
await expect("anon", `select count(*)::int n from star_rules`, "anon reads rules", (r) => r[0].n === 11);
await expect(
  "anon",
  `select name, min_points from star_levels order by level`,
  "anon reads levels",
  (r) => r[0].name === "Spark",
);
await expect("anon", `select * from star_events`, "anon reads ledger (expect DENY)", "deny");
await expect(
  F,
  `insert into star_events (user_id, activity, source_key, points) values ('${F}','post','x',100)`,
  "member writes ledger (expect DENY)",
  "deny",
);
await expect(F, `update star_rules set points = 100 returning activity`, "member edits rules (expect DENY)", "deny");
await expect(F, `select star_award('${F}', 'post', 'fake')`, "member calls star_award (expect DENY)", "deny");
await expect(
  F,
  `insert into star_totals (user_id, score) values ('${F}', 9999)`,
  "member writes totals (expect DENY)",
  "deny",
);

T("0008 posts: quality, daily cap, reversal");
await expect(F, `insert into posts (body) values ('short one')`, "short post");
await check("short post earns nothing", await pts(F, "post"), 0);
const [fp1] = await expect(F, `insert into posts (body) values ('${long(1)}') returning id`, "meaningful post");
await check("meaningful post = 3", await pts(F, "post"), 3);
await expect(F, `insert into posts (body) values ('${long(1)}')`, "same text again");
await check("repeated text earns nothing", await pts(F, "post"), 3);
for (const n of [2, 3, 4, 5]) await expect(F, `insert into posts (body) values ('${long(n)}')`, `post ${n}`);
await check("daily cap: 3 posts a day", await pts(F, "post"), 9);
await expect(F, `delete from posts where id='${fp1.id}'`, "delete an awarded post");
await check("deleting reverses its stars", await pts(F, "post"), 6);
await expect(F, `insert into posts (body) values ('${long(6)}')`, "post after deletion");
await check("cap counts live awards only", await pts(F, "post"), 9);

T("0008 comments, engagement, follows");
const [gp] = await expect(
  G,
  `insert into posts (body) values ('Gbenga sharing a studio update with everyone today!') returning id`,
  "Gbenga posts",
);
const [fpost] = await expect(
  F,
  `select id from posts where author_id='${F}' order by created_at desc limit 1`,
  "Funmi's latest post",
);
await expect(
  F,
  `insert into post_comments (post_id, body) values ('${fpost.id}', 'Commenting on my own post here')`,
  "comment on own post",
);
await check("own-post comment earns nothing", await pts(F, "comment"), 0);
await expect(F, `insert into post_comments (post_id, body) values ('${gp.id}', 'nice')`, "very short comment");
await check("short comment earns nothing", await pts(F, "comment"), 0);
await expect(
  F,
  `insert into post_comments (post_id, body) values ('${gp.id}', 'Love the colours in this one!')`,
  "thoughtful comment",
);
await expect(
  F,
  `insert into post_comments (post_id, body) values ('${gp.id}', 'Love the colours in this one!')`,
  "same comment again",
);
await check("comment = 2, repeats don't count", await pts(F, "comment"), 2);
await expect(F, `insert into post_likes (post_id) values ('${gp.id}')`, "Funmi likes Gbenga's post");
await check("author gets engagement", await pts(G, "engagement"), 1);
await expect(F, `delete from post_likes where post_id='${gp.id}'`, "unlike");
await check("unlike reverses", await pts(G, "engagement"), 0);
await expect(F, `insert into post_likes (post_id) values ('${gp.id}')`, "like again");
await check("re-like doesn't re-award", await pts(G, "engagement"), 0);
await expect(G, `insert into post_likes (post_id) values ('${gp.id}')`, "Gbenga likes own post");
await check("self-like earns nothing", await pts(G, "engagement"), 0);
await expect(F, `insert into follows (followee_id) values ('${G}')`, "Funmi follows Gbenga");
await check("follow = 1", await pts(F, "follow"), 1);
await expect(F, `delete from follows where followee_id='${G}'`, "unfollow");
await expect(F, `insert into follows (followee_id) values ('${G}')`, "follow again");
await check("follow/unfollow can't farm", await pts(F, "follow"), 0);

T("0008 profile + portfolio");
await expect(
  F,
  `update profiles set avatar_url='https://x/a.jpg', headline='Muralist', bio='I paint big walls.', interests='{art}', details='{"skills":["Painting"]}' where id='${F}'`,
  "complete profile",
);
await check("profile complete = 10", await pts(F, "profile_complete"), 10);
await expect(F, `update profiles set bio='I paint really big walls.' where id='${F}'`, "edit profile again");
await check("profile award only once", await pts(F, "profile_complete"), 10);
await expect(
  F,
  `update profiles set details='{"skills":["Painting"],"portfolio":[{"id":"w1","title":"Ikoyi mural","cover":"https://x/c.jpg"},{"id":"w2","title":"Untitled"}]}' where id='${F}'`,
  "add two portfolio items",
);
await check("only the complete item earns", await pts(F, "portfolio_item"), 5);
await expect(
  F,
  `update profiles set details='{"skills":["Painting"],"portfolio":[{"id":"w2","title":"Untitled"}]}' where id='${F}'`,
  "remove the item",
);
await check("removing work reverses", await pts(F, "portfolio_item"), 0);

T("0008 active days + active time");
await expect("anon", `select star_heartbeat()`, "anon heartbeat (expect DENY)", "deny");
await expect(F, `select star_heartbeat() r`, "first beat of the day", (r) => r[0].r.credited === true);
await check("active day = 1", await pts(F, "active_day"), 1);
await expect(F, `select star_heartbeat() r`, "instant second beat ignored", (r) => r[0].r.credited === false);
await db.exec(
  `update public.star_presence set beats = 9, last_beat = now() - interval '2 minutes' where user_id='${F}'`,
);
await expect(F, `select star_heartbeat() r`, "10th active minute", (r) => r[0].r.beats === 10);
await check("active time = 2", await pts(F, "active_time"), 2);
await db.exec(`update public.star_presence set last_beat = now() - interval '2 minutes' where user_id='${F}'`);
await expect(F, `select star_heartbeat()`, "11th minute");
await check("active day/time once a day", (await pts(F, "active_day")) + (await pts(F, "active_time")), 3);

T("0008 Raises");
const [fr] = (
  await db.query(
    `insert into public.raises (creator_id, title, category_slug, goal_minor, deadline, status) values ('${F}', 'Scaffolding for the mural', 'art', 50000, current_date + 20, 'pending') returning id`,
  )
).rows;
await expect(ADM, `select review_raise('${fr.id}', true)`, "admin approves Funmi's Raise");
await check("approved Raise = 25", await pts(F, "raise_published"), 25);
await expect(
  F,
  `select href from notifications where user_id='${F}' and title='Your Raise is live'`,
  "approval links to share panel",
  (r) => r[0]?.href === `/my-raises/${fr.id}?live=1`,
);
await expect(
  F,
  `insert into raise_updates (raise_id, title, body) values ('${fr.id}', 'Week one', 'Primer is on the wall already.')`,
  "Raise update",
);
await expect(
  F,
  `insert into raise_updates (raise_id, title, body) values ('${fr.id}', 'Week one again', 'Second update on the same day.')`,
  "second update same day",
);
await check("updates: 1 a day", await pts(F, "raise_update"), 5);
await db.exec(`update public.raises set status='cancelled' where id='${fr.id}'`);
await check("cancelled Raise reverses", await pts(F, "raise_published"), 0);

T("0008 totals, levels, admin");
const fScore = await score(F);
await check("total = sum of live events", fScore, 9 + 2 + 10 + 3 + 5);
await expect(
  "anon",
  `select score, breakdown from star_totals where user_id='${F}'`,
  "anyone sees score + axes",
  (r) => r[0].score === fScore && r[0].breakdown.posting === 9,
);
await expect(
  F,
  `select title from notifications where user_id='${F}' and title like 'You reached Level%' order by created_at`,
  "level-up notified",
  (r) => r.some((n) => n.title === "You reached Level 2 · Glow"),
);
await expect(G, `select * from star_events where user_id='${F}'`, "others can't see activity", (r) => r.length === 0);
await expect(
  F,
  `select activity, reversed_reason from star_events where reversed_at is not null`,
  "member sees own reversals",
  (r) => r.some((e) => e.reversed_reason === "Post deleted"),
);
await expect(
  F,
  `select admin_update_star_rule('post', 50, 3, null, null, true)`,
  "member edits rule via RPC (expect DENY)",
  "deny",
);
await expect(
  ADM,
  `select admin_update_star_rule('post', 101, 3, null, null, true)`,
  "admin sets 101 points (expect DENY)",
  "deny",
);
await expect(
  ADM,
  `select (admin_update_star_rule('comment', 2, 0, null, null, true)).daily_cap`,
  "admin sets comment daily cap to 0",
);
await expect(
  F,
  `insert into post_comments (post_id, body) values ('${gp.id}', 'Another thoughtful comment here')`,
  "comment with cap 0",
);
await check("admin cap applies without a release", await pts(F, "comment"), 2);
await expect(ADM, `select admin_update_star_level(3, 'Shine', 10)`, "level below previous (expect DENY)", "deny");
await expect(ADM, `select admin_update_star_level(3, 'Shine', 50)`, "admin moves level 3 threshold");
await expect(ADM, `select admin_update_star_category('posting', 120)`, "admin changes axis");
const [ev] = await expect(
  ADM,
  `select id from star_events where user_id='${F}' and activity='profile_complete'`,
  "admin reads Funmi's ledger",
);
await expect(ADM, `select admin_reverse_star_event(${ev.id}, 'x')`, "reverse without reason (expect DENY)", "deny");
await expect(ADM, `select admin_reverse_star_event(${ev.id}, 'Copied profile text')`, "admin reverses an award");
await check("admin reversal lowers score", await score(F), fScore - 10);
await expect(ADM, `select username, points from admin_star_top(7)`, "admin monitoring", (r) =>
  r.some((x) => x.username === "funmi" && x.points > 0),
);
await expect(F, `select * from admin_star_top(7)`, "member monitoring (expect DENY)", "deny");
await expect(
  ADM,
  `select action from audit_logs where action like 'stars.%' order by id`,
  "admin changes audited",
  (r) => r.length === 4,
);
await expect(
  O,
  `select count(*)::int n from star_events where user_id='${O}'`,
  "organisations earn nothing",
  (r) => r[0].n === 0,
);
// Backfill is idempotent and rebuilds a wiped ledger from past actions.
const gBefore = await score(G);
await db.exec(
  `delete from public.star_events where user_id='${G}'; delete from public.star_totals where user_id='${G}';`,
);
await db.exec(fs.readFileSync(M + "0008_stars_sharing.sql", "utf8"));
// Rebuilt from what exists now: Funmi's re-like still exists, so it counts once (its reversal history was wiped).
await check("backfill rebuilds from past actions", await score(G), gBefore + 1);
await check("re-run doesn't double Funmi", await score(F), fScore - 10);

T("0008 Raise visits");
const [live] = (
  await db.query(
    `insert into public.raises (creator_id, title, category_slug, goal_minor, deadline, status, published_at) values ('${F}', 'Paint for the wall', 'art', 30000, current_date + 20, 'active', now()) returning id`,
  )
).rows;
await expect(
  "anon",
  `select record_raise_visit('${live.id}', 'whatsapp', 'visitor-aaaa-1')`,
  "anon visit from WhatsApp",
);
await expect("anon", `select record_raise_visit('${live.id}', 'x', 'visitor-aaaa-1')`, "same visitor again");
await expect("anon", `select record_raise_visit('${live.id}', 'myspace', 'visitor-bbbb-2')`, "unknown source");
await expect(G, `select record_raise_visit('${live.id}', 'direct', 'visitor-cccc-3')`, "signed-in visitor");
await expect(F, `select record_raise_visit('${live.id}', 'direct', 'visitor-dddd-4')`, "creator's own visit");
await expect("anon", `select record_raise_visit('${live.id}', 'direct', 'short')`, "bad visitor id");
await expect("anon", `select record_raise_visit('${fr.id}', 'direct', 'visitor-eeee-5')`, "visit to a cancelled Raise");
await expect(F, `select raise_visit_stats('${live.id}') s`, "creator sees aggregates", (r) => {
  const s = r[0].s;
  const by = Object.fromEntries(s.by_source.map((x) => [x.source, x.visits]));
  return (
    s.total === 3 && s.today === 3 && by.whatsapp === 1 && by.other === 1 && by.direct === 1 && s.daily.length === 14
  );
});
await expect(G, `select raise_visit_stats('${live.id}')`, "someone else's stats (expect DENY)", "deny");
await expect(ADM, `select raise_visit_stats('${live.id}')`, "admin sees stats");
await expect("anon", `select * from raise_visits`, "raw visits are private (expect DENY)", "deny");
await expect(F, `select * from raise_visits`, "creator can't read raw rows (expect DENY)", "deny");
await expect(
  "anon",
  `select count(*)::int n from (select visitor from public.raise_visits) v`,
  "no raw access via subquery (expect DENY)",
  "deny",
);
const stored = (await db.query(`select visitor from public.raise_visits limit 1`)).rows[0].visitor;
await check("visitor ids stored hashed", /^[0-9a-f]{32}$/.test(stored), true);

console.log(
  failures > before8 ? `\n✗ 0008: ${failures - before8} assertion(s) failed` : "\n✓ 0008: all assertions passed",
);
if (failures) process.exit(1);
