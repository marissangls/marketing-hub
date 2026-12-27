// Creates and manages accounts. Every request is checked against the caller's row in "members".
import { createClient } from "npm:@supabase/supabase-js@2";
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const LV: Record<string, number> = { staff: 1, mb: 2, vp: 3, admin: 4 }, FN = ["Marketing", "OGX", "EWA"];
const team = (t: unknown) => String(t ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
function tempPassword() {
  const set = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let out = "";
  while (out.length < 14) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < 220 && out.length < 14) out += set[b % set.length];
  return out + "-7a";
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer /, "");
    const { data: auth } = await admin.auth.getUser(token);
    if (!auth?.user) return reply({ error: "Please sign in again." }, 401);
    const { data: me } = await admin.from("members").select("*").eq("id", auth.user.id).maybeSingle();
    if (!me || !me.active) return reply({ error: "Your account has no access." }, 403);
    const q = await req.json();

    if (q.action === "password") { // anyone, for themselves
      const pw = String(q.password || "");
      if (pw.length < 10 || pw.length > 72) return reply({ error: "Use 10 to 72 characters." }, 400);
      const { error } = await admin.auth.admin.updateUserById(me.id, { password: pw });
      if (error) return reply({ error: error.message }, 400);
      const { error: e2 } = await admin.from("members").update({ must_change: false }).eq("id", me.id);
      return e2 ? reply({ error: "Could not finish. Try again." }, 500) : reply({ ok: true });
    }
    const lv = me.must_change ? 0 : LV[me.pos];
    if (lv < 3) return reply({ error: "Only a VP or superadmin can manage accounts." }, 403);
    // a VP manages Staff and MB of their own function; the superadmin manages everyone
    const allowed = (pos: string, fn: string) => FN.includes(fn) && Object.hasOwn(LV, pos) && (lv === 4 || (LV[pos] < 3 && fn === me.fn));

    if (q.action === "create") {
      const email = String(q.email || "").trim().toLowerCase(), name = String(q.name || "").trim().slice(0, 60);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name) return reply({ error: "Fill in a name and a valid email." }, 400);
      if (!allowed(q.pos, q.fn)) return reply({ error: "You can only add Staff, TL and Functional in your own function." }, 403);
      const password = tempPassword();
      const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (error || !data.user) return reply({ error: error?.message || "Could not create the account." }, 400);
      const { error: e2 } = await admin.from("members").insert({ id: data.user.id, email, name, fn: q.fn, pos: q.pos, team: team(q.team), lead: q.pos === "mb" && q.lead === true });
      if (e2) { await admin.auth.admin.deleteUser(data.user.id); return reply({ error: "Could not create the account." }, 500); }
      return reply({ ok: true, password });
    }
    const { data: t } = await admin.from("members").select("*").eq("id", String(q.id || "")).maybeSingle();
    if (!t) return reply({ error: "Person not found." }, 404);
    if (t.id === me.id) return reply({ error: "You cannot change your own access." }, 403);
    if (!allowed(t.pos, t.fn)) return reply({ error: "This person is outside what you manage." }, 403);

    if (q.action === "update") {
      const fn = q.fn ?? t.fn, pos = q.pos ?? t.pos, active = typeof q.active === "boolean" ? q.active : t.active;
      if (!allowed(pos, fn)) return reply({ error: "You cannot give this function or position." }, 403);
      const { error } = await admin.from("members").update({ fn, pos, active, team: q.team === undefined ? t.team : team(q.team), lead: pos === "mb" && (typeof q.lead === "boolean" ? q.lead : t.lead) }).eq("id", t.id);
      if (error) return reply({ error: "Could not save." }, 500);
      const { error: e2 } = await admin.auth.admin.updateUserById(t.id, { ban_duration: active ? "none" : "876000h" });
      return e2 ? reply({ error: "Saved, but sign-in could not be updated." }, 500) : reply({ ok: true });
    }
    if (q.action === "reset") {
      const password = tempPassword();
      const { error: e1 } = await admin.from("members").update({ must_change: true }).eq("id", t.id);
      if (e1) return reply({ error: "Could not reset." }, 500);
      const { error } = await admin.auth.admin.updateUserById(t.id, { password });
      return error ? reply({ error: error.message }, 400) : reply({ ok: true, password });
    }
    return reply({ error: "Unknown action." }, 400);
  } catch (e) { console.error(e); return reply({ error: "Something went wrong." }, 500); }
});
