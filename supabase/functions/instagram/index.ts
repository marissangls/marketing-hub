// Connects @aiesecbinus and copies its posts and monthly numbers into the hub.
// Gateway JWT check is off because the daily job has no user: every call is checked below (signed-in member, or the cron key).
import { createClient } from "npm:@supabase/supabase-js@2";
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const HANDLE = "aiesecbinus", IG_ID = "17841434360272778";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const reply = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
class Say extends Error {}
const LV: Record<string, number> = { staff: 1, mb: 2, vp: 3, admin: 4 };
// tokens from Instagram login and from Unified/Facebook login use different hosts
const base = (t: string) => t.startsWith("IG") ? "https://graph.instagram.com/me" : `https://graph.facebook.com/${IG_ID}`;
const host = (t: string) => t.startsWith("IG") ? "https://graph.instagram.com" : "https://graph.facebook.com";
async function get(url: string, token: string, params: Record<string, string> = {}) {
  const u = new URL(url); for (const k in params) u.searchParams.set(k, params[k]);
  const r = await fetch(u, { headers: { Authorization: "Bearer " + token } }), j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Say(j.error?.code === 190 ? "Instagram no longer accepts the token. Generate a new one in Meta and connect again." : "Instagram said: " + String(j.error?.message || r.status).slice(0, 200));
  return j;
}
const jkt = (s: string | number | Date) => new Date(new Date(s).getTime() + 7 * 36e5).toISOString().slice(0, 10);
const termOf = (d: string) => String(+d.slice(5, 7) >= 2 ? +d.slice(0, 4) : +d.slice(0, 4) - 1);
const RULES: [string, RegExp][] = [["gv", /global volunteer|\bo?gv\b/i], ["gta", /global talent|\bo?gta\b|magang (di )?luar negeri/i], ["afl", /future leaders|\bafl\b/i], ["lv", /local volunteer/i], ["ic", /impact circle/i], ["gvil", /global village/i], ["ltc", /lead the change/i], ["ja", /join aiesec|open recruitment|youth today/i]];
const val = (j: any, m: string) => { const x = (j?.data || []).find((d: any) => d.name === m); return Number(x?.total_value?.value ?? x?.values?.[0]?.value ?? 0) || 0; };

async function sync(token: string, full: boolean) {
  const today = jkt(Date.now()), term = termOf(today), from = full ? term + "-02-01" : jkt(Date.now() - 60 * 864e5);
  const me = await get(base(token), token, { fields: "username,followers_count" });
  const followers = Number(me.followers_count) || 0, media: any[] = [];
  let next: string | null = base(token) + "/media", p: Record<string, string> = { fields: "id,caption,timestamp,media_type,media_product_type,permalink,like_count,comments_count", limit: "50" };
  while (next && media.length < 600) {
    const j: any = await get(next, token, p); media.push(...(j.data || [])); p = {};
    const old = j.data?.length && jkt(j.data[j.data.length - 1].timestamp) < from;
    next = old ? null : j.paging?.next || null;
    if (next) { const u = new URL(next); if (!/^graph\.(instagram|facebook)\.com$/.test(u.hostname)) break; u.searchParams.delete("access_token"); next = u.toString(); }
  }
  const posts = media.filter((m) => m.timestamp && jkt(m.timestamp) >= from);
  const have = new Map<string, any>(), products = new Set<string>();
  { const { data } = await db.from("content").select("id,data").like("id", "ig-%").limit(1000); data?.forEach((r) => have.set(r.id, r.data)); }
  { const { data } = await db.from("products").select("id"); data?.forEach((r) => products.add(r.id)); }
  const rows: any[] = []; let missing = 0, i = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (i < posts.length) {
      const m = posts[i++], id = "ig-" + m.id, old = have.get(id), d = jkt(m.timestamp); let v: any = null;
      try { v = await get(`${host(token)}/${m.id}/insights`, token, { metric: "views,reach,shares,saved" }); }
      catch { try { v = await get(`${host(token)}/${m.id}/insights`, token, { metric: "reach,shares,saved" }); } catch { missing++; } }
      const cap = String(m.caption || ""), g = RULES.find(([k, re]) => products.has(k) && re.test(cap))?.[0] || "";
      rows.push({ id, data: { ...old, title: old?.title || cap.split("\n").map((s) => s.trim()).find((s) => /[\p{L}\d]/u.test(s))?.slice(0, 140) || "Untitled post", p: old ? old.p : g, tag: old ? old.tag : g ? "" : "Other", note: old?.note || "", date: d, term: termOf(d), channel: m.media_product_type === "REELS" ? "Instagram Reels" : "Instagram Feeds", link: m.permalink || "", likes: Number(m.like_count) || 0, comments: Number(m.comments_count) || 0, views: v ? val(v, "views") || val(v, "reach") : old?.views || 0, reach: v ? val(v, "reach") : old?.reach || 0, shares: v ? val(v, "shares") : old?.shares || 0, saved: v ? val(v, "saved") : old?.saved || 0, ig: true } });
    }
  }));
  for (let k = 0; k < rows.length; k += 100) { const { error } = await db.from("content").upsert(rows.slice(k, k + 100)); if (error) throw new Say("The posts could not be saved."); }

  // current month only, so numbers already recorded for earlier months stay as they are
  const start = new Date(today.slice(0, 7) + "-01T00:00:00+07:00").getTime(), now = Date.now(), end = Math.min(now, start + 30 * 864e5), mon = (+today.slice(5, 7) + 10) % 12 + 1;
  let reach = 0, inter = 0, note = "";
  try { const j = await get(base(token) + "/insights", token, { metric: "reach,total_interactions", period: "day", metric_type: "total_value", since: String(Math.floor(start / 1000)), until: String(Math.floor(end / 1000)) }); reach = val(j, "reach"); inter = val(j, "total_interactions"); }
  catch (e) { note = (e as Error).message; }
  const { data: c } = await db.from("config").select("data").eq("id", "social-" + term).maybeSingle(), s: any = c?.data || { term, m: {} }, cur = s.m?.[mon] || {};
  const weeks = Math.max(1, (end - start) / (7 * 864e5)), n = rows.filter((r) => r.data.date.slice(0, 7) === today.slice(0, 7)).length;
  s.m = { ...s.m, [mon]: { ...cur, fol: followers || cur.fol || 0, reach: reach || cur.reach || 0, posts: n, er: followers && inter ? Math.round(inter / followers / weeks * 1e4) / 1e4 : cur.er || 0 } };
  const { error } = await db.from("config").upsert([{ id: "social-" + term, data: s }, ...(followers ? [{ id: "main", data: { followers } }] : [])]);
  if (error) throw new Say("The monthly numbers could not be saved.");
  return { posts: rows.length, missing, followers, note };
}
const mark = (data: unknown) => db.from("config").upsert({ id: "ig-status", data });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const q = await req.json().catch(() => ({})), bearer = (req.headers.get("Authorization") || "").replace(/^Bearer /, "");
    const { data: cs } = await db.from("connections").select("*"), key = cs?.find((r) => r.id === "cron")?.token, conn = cs?.find((r) => r.id === "instagram");
    let lv = 0; const cron = !!key && key.length === 64 && req.headers.get("x-hub-cron") === key;
    if (!cron) {
      const { data: a } = await db.auth.getUser(bearer); if (!a?.user) return reply({ error: "Please sign in again." }, 401);
      const { data: me } = await db.from("members").select("*").eq("id", a.user.id).maybeSingle(); lv = me?.active && !me.must_change ? LV[me.pos] || 0 : 0;
    }
    if (q.action === "connect") {
      if (lv < 4) return reply({ error: "Only the superadmin can connect Instagram." }, 403);
      const token = String(q.token || "").trim(); if (!/^[\w.|-]{40,1000}$/.test(token)) return reply({ error: "That does not look like an access token." }, 400);
      const me = await get(base(token), token, { fields: "username,followers_count" });
      if (me.username !== HANDLE) return reply({ error: `This token belongs to @${String(me.username).slice(0, 40)}, not @${HANDLE}.` }, 400);
      const { error } = await db.from("connections").upsert({ id: "instagram", token, saved_at: new Date().toISOString(), expires_at: token.startsWith("IG") ? new Date(Date.now() + 60 * 864e5).toISOString() : null });
      if (error) return reply({ error: "Could not save the connection." }, 500);
      await mark({ connected: true, ok: true, at: "", msg: "" }); return reply({ ok: true });
    }
    if (q.action === "sync") {
      if (!cron && lv < 2) return reply({ error: "Your position does not have access to this." }, 403);
      if (!conn) return cron ? reply({ ok: true, skipped: true }) : reply({ error: "Instagram is not connected yet." }, 400);
      let token = conn.token; const at = new Date().toISOString();
      try {
        if (token.startsWith("IG") && Date.now() - new Date(conn.saved_at).getTime() > 7 * 864e5) {
          const j = await get("https://graph.instagram.com/refresh_access_token", token, { grant_type: "ig_refresh_token", access_token: token });
          if (j.access_token) { token = j.access_token; await db.from("connections").update({ token, saved_at: at, expires_at: new Date(Date.now() + (Number(j.expires_in) || 5184000) * 1000).toISOString() }).eq("id", "instagram"); }
        }
        const r = await sync(token, !!q.full); await mark({ connected: true, ok: true, at, msg: r.missing ? `${r.missing} posts had no view numbers.` : r.note });
        return reply({ ok: true, ...r });
      } catch (e) { const msg = e instanceof Say ? e.message : "The sync stopped unexpectedly."; if (!(e instanceof Say)) console.error(e); await mark({ connected: true, ok: false, at, msg }); return reply({ error: msg }, 502); }
    }
    return reply({ error: "Unknown action." }, 400);
  } catch (e) { if (e instanceof Say) return reply({ error: e.message }, 400); console.error(e); return reply({ error: "Something went wrong." }, 500); }
});
