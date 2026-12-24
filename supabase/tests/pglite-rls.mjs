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
for (const f of ["0001_profiles.sql", "0002_phase0.sql", "0003_opportunity_feed.sql", "0004_social.sql"]) {
  try {
    await db.exec(fs.readFileSync(M + f, "utf8"));
    console.log("OK  ", f);
  } catch (e) {
    console.log("FAIL", f, e.message);
    process.exit(1);
  }
}
// re-run safety
for (const f of ["0002_phase0.sql", "0003_opportunity_feed.sql", "0004_social.sql"]) {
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
