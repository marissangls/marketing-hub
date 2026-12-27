// Copies BINUS sign-ups and applications from EXPA into the hub.
// The EXPA token is used for this one request and is never stored or logged.
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const EXPA_URL = "https://gis-api.aiesec.org/graphql";
const PAGE_SIZE = 200;
const MAX_PAGES = 25;
const OUR_COMMITTEE = /binus/i;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

/** An error whose message is safe to show on screen. */
class UserError extends Error {}

// ---------- reading EXPA ----------

const PEOPLE = `query ($page: Int, $count: Int) {
  people(page: $page, per_page: $count, sort: "-created_at") {
    data {
      id full_name created_at is_aiesecer opportunity_applications_count
      home_lc { name }
      contact_detail { phone country_code }
      person_profile { selected_programmes backgrounds { name } }
      managers { full_name }
      referral_type campaign { campaign_tag }
      contacted_at contacted_by { full_name }
    }
    paging { total_pages }
  }
}`;

const APPLICATIONS = `query ($page: Int, $count: Int) {
  allOpportunityApplication(page: $page, per_page: $count, sort: "-created_at") {
    data {
      id status created_at experience_start_date experience_end_date
      opportunity { title programme { id short_name_display } home_mc { name } }
      person { id full_name home_lc { name } contact_detail { phone country_code } }
    }
    paging { total_pages }
  }
}`;

async function ask(query: string, token: string, page: number) {
  const response = await fetch(EXPA_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: token },
    body: JSON.stringify({ query, variables: { page, count: PAGE_SIZE } }),
  });
  const body = await response.json().catch(() => ({}));
  const problem = String(body.errors?.[0]?.message || "");
  if ([401, 403].includes(response.status) || /token|unauthori[sz]ed|not authori[sz]ed/i.test(problem)) {
    throw new UserError("EXPA did not accept the token. It only lasts 2 hours, so get a new one from Xtract.");
  }
  if (!response.ok || problem) {
    throw new UserError(`EXPA said: ${(problem || "error " + response.status).slice(0, 160)}`);
  }
  return body.data;
}

/** Reads newest first and stops once everything on a page is older than `since`. */
async function readAll(query: string, field: string, token: string, since: string) {
  const rows: any[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const list = (await ask(query, token, page))?.[field];
    const data = list?.data || [];
    rows.push(...data.filter((row: any) => String(row.created_at) >= since));
    const last = data.at(-1);
    if (!last || String(last.created_at) < since || page >= (list.paging?.total_pages || 1)) return rows;
  }
  throw new UserError("EXPA returned more pages than expected, so nothing was saved.");
}

// ---------- turning EXPA words into hub words ----------

const STAGES = ["signup", "applied", "accepted", "approved", "realized", "finished", "completed"];

function stageFor(status: string) {
  const s = status.toLowerCase();
  if (/withdrawn|rejected|declined|broken|cancel/.test(s)) return "";
  if (s === "completed") return "completed";
  if (s === "finished") return "finished";
  if (/realized/.test(s)) return "realized";
  if (s === "approved") return "approved";
  if (/accepted|approved_|^approved/.test(s)) return "accepted";
  return "applied";
}

function productFor(programme: any) {
  const name = String(programme?.short_name_display || "");
  if (/^GV/i.test(name) || +programme?.id === 7) return "gv";
  if (/^GTa/i.test(name) || +programme?.id === 8) return "gta";
  return "";
}

const day = (value: unknown) => {
  const text = String(value || "").slice(0, 10);
  return /^\d{4}-\d\d-\d\d$/.test(text) ? text : "";
};

function phoneFor(contact: any) {
  let phone = String(contact?.phone || "").replace(/\D/g, "");
  const country = String(contact?.country_code || "").replace(/\D/g, "");
  if (!phone) return "";
  if (country) {
    if (!phone.startsWith(country) || phone.length <= 10) phone = country + phone.replace(/^0+/, "");
  } else if (phone[0] === "0") phone = "62" + phone.slice(1);
  else if (phone[0] === "8" && phone.length <= 12) phone = "62" + phone;
  phone = phone.replace(/^620+/, "62");
  return /^\d{9,15}$/.test(phone) ? phone : "";
}

const text = (value: unknown, max = 200) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
/** "social_media" becomes "Social media". */
const readable = (value: unknown) => {
  const words = text(value).replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};
const idFromLink = (link: unknown) => String(link || "").match(/expa\.aiesec\.org\/people\/(\d+)/)?.[1] || "";

type Person = {
  id: string; name: string; phone: string; reg: string; major: string; manager: string; source: string; contactedAt: string; contactedBy: string; member: boolean;
  products: Set<string>;
  best: Record<string, { stage: string; opportunity: string; country: string; start: string; end: string }>;
};

function combine(people: any[], applications: any[]) {
  const all = new Map<string, Person>();
  const open = (raw: any): Person => {
    const id = String(raw.id);
    if (!all.has(id)) {
      all.set(id, {
        id, name: text(raw.full_name, 100), phone: phoneFor(raw.contact_detail), reg: "", major: "", manager: "",
        source: "", contactedAt: "", contactedBy: "",
        member: false, products: new Set(), best: {},
      });
    }
    return all.get(id)!;
  };
  for (const raw of people) {
    if (!OUR_COMMITTEE.test(raw.home_lc?.name || "")) continue;
    const person = open(raw);
    person.reg = day(raw.created_at);
    person.major = text((raw.person_profile?.backgrounds || []).map((b: any) => b.name).join(", "), 120);
    person.manager = text(raw.managers?.[0]?.full_name, 100);
    person.source = text(readable(raw.referral_type) || raw.campaign?.campaign_tag, 80);
    person.contactedAt = Number.isNaN(Date.parse(raw.contacted_at)) ? "" : new Date(raw.contacted_at).toISOString();
    person.contactedBy = text(raw.contacted_by?.full_name, 100);
    person.member = !!raw.is_aiesecer && !raw.opportunity_applications_count;
    for (const programme of raw.person_profile?.selected_programmes || []) {
      const product = productFor({ id: programme });
      if (product) person.products.add(product);
    }
  }
  for (const app of applications) {
    if (!OUR_COMMITTEE.test(app.person?.home_lc?.name || "")) continue;
    const product = productFor(app.opportunity?.programme);
    const stage = stageFor(String(app.status || ""));
    if (!product || !stage) continue;
    const person = open(app.person);
    const known = person.best[product];
    // keep the application that went furthest; applications arrive newest first
    if (known && STAGES.indexOf(known.stage) >= STAGES.indexOf(stage)) continue;
    person.products.add(product);
    const settled = STAGES.indexOf(stage) >= STAGES.indexOf("accepted");
    person.best[product] = {
      stage,
      opportunity: settled ? text(app.opportunity?.title) : "",
      country: settled ? text(app.opportunity?.home_mc?.name) : "",
      start: settled ? day(app.experience_start_date) : "",
      end: settled ? day(app.experience_end_date) : "",
    };
  }
  return [...all.values()].filter((p) => p.name && !p.member);
}

// ---------- comparing with the leads ----------

/** Returns the changed lead, or null when EXPA adds nothing new. Text typed in the hub is never replaced. */
function applyTo(lead: any, person: Person, at: string, by: string) {
  const next = structuredClone(lead);
  const notes: string[] = [];
  const fillIn = (key: string, value: string) => {
    if (value && !next[key]) next[key] = value;
  };
  fillIn("link", `https://expa.aiesec.org/people/${person.id}`);
  fillIn("phone", person.phone);
  fillIn("reg", person.reg);
  fillIn("major", person.major);
  if (person.source && (!next.src || next.src === "EXPA")) next.src = person.source;
  next.deals ||= {};
  for (const product of person.products) {
    const app = person.best[product];
    const deal = next.deals[product];
    if (!deal) {
      next.deals[product] = { s: app ? "gabung" : "baru", by: "", at: app ? at : "", ...(app ? { stage: app.stage } : {}) };
      notes.push(`${product.toUpperCase()}: ${app?.stage || "signup"}`);
    } else if (app) {
      const known = deal.stage || (deal.s === "gabung" ? "applied" : "signup");
      // someone dropped in the hub stays dropped until EXPA shows real progress
      const staysDropped = deal.s === "tidak" && app.stage === "applied";
      if (!staysDropped && (known !== app.stage || deal.s !== "gabung")) {
        Object.assign(deal, { stage: app.stage, s: "gabung", at: deal.at || at });
        notes.push(`${product.toUpperCase()}: ${app.stage}`);
      }
    }
    const target = next.deals[product];
    // already contacted according to EXPA, so nobody chats the same person twice
    if (target.s === "baru" && person.contactedAt) {
      Object.assign(target, { s: "dihubungi", by: person.contactedBy, at: person.contactedAt });
      notes.push(`${product.toUpperCase()}: contacted`);
    }
    if (person.manager && !target.manager) target.manager = person.manager;
    if (app) for (const key of ["opportunity", "country", "start", "end"] as const) {
      if (app[key] && !target[key]) target[key] = app[key];
    }
  }
  const undecided = next.deals.umum;
  if (undecided?.s === "baru" && person.contactedAt) {
    Object.assign(undecided, { s: "dihubungi", by: person.contactedBy, at: person.contactedAt });
    if (!person.products.size) notes.push("contacted");
  }
  // once a program is chosen, "no program chosen" goes away and its contact details move along
  if (person.products.size && undecided) {
    for (const product of person.products) {
      if (next.deals[product].s === "baru" && undecided.s === "dihubungi") {
        Object.assign(next.deals[product], { s: "dihubungi", by: undecided.by, at: undecided.at });
      }
    }
    delete next.deals.umum;
  }
  if (JSON.stringify(next) === JSON.stringify(lead)) return null;
  if (notes.length) next.hist = [{ t: `EXPA: ${notes.join(", ")}`, by, at }, ...(next.hist || [])].slice(0, 60);
  return next;
}

async function readLeads() {
  const rows: any[] = [];
  for (let last = ""; ;) {
    let request = db.from("leads").select("id,data,updated_at").order("id").limit(1000);
    if (last) request = request.gt("id", last);
    const { data, error } = await request;
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) return rows;
    last = data.at(-1)!.id;
  }
}

async function sync(token: string, since: string, by: string, preview: boolean) {
  const [people, applications] = await Promise.all([
    readAll(PEOPLE, "people", token, since),
    readAll(APPLICATIONS, "allOpportunityApplication", token, since),
  ]);
  const found = combine(people, applications);
  if (people.length && !found.length) throw new UserError("EXPA answered, but no one from BINUS was in the list. Nothing was saved.");

  const at = new Date().toISOString();
  const byExpa = new Map<string, any>(), byPhone = new Map<string, any>();
  for (const row of await readLeads()) {
    const id = idFromLink(row.data.link);
    if (id) byExpa.set(id, row);
    if (row.data.phone) byPhone.set(row.data.phone, row);
  }
  const added: any[] = [], changed = new Map<string, any>();
  for (const person of found) {
    let row = byExpa.get(person.id);
    if (!row && person.phone) {
      const same = byPhone.get(person.phone);
      // the same number on another EXPA profile is left alone
      if (same && !idFromLink(same.data.link)) row = same;
    }
    if (row) {
      const data = applyTo(row.data, person, at, by);
      if (!data) continue;
      row.data = data;
      if (row.isNew) continue;
      changed.set(row.id, row);
    } else {
      const base = {
        name: person.name, phone: "", campus: "", major: "", batch: "", src: "EXPA", email: "", link: "", note: "", reg: "",
        next: "", concern: "", concern2: "", interest: "", nurture: "", dnc: false, at, addedBy: by, hist: [],
        deals: person.products.size ? {} : { umum: { s: "baru", by: "", at: "" } },
      };
      const data = applyTo(base, person, at, by);
      const fresh = { id: `expa-${person.id}`, data, isNew: true };
      added.push(fresh);
      byExpa.set(person.id, fresh);
      if (person.phone) byPhone.set(person.phone, fresh);
    }
  }
  const result = { people: people.length, applications: applications.length, added: added.length, updated: changed.size, skipped: 0 };
  if (preview) return result;

  for (let i = 0; i < added.length; i += 100) {
    const { error } = await db.from("leads").upsert(added.slice(i, i + 100).map(({ id, data }) => ({ id, data })), { ignoreDuplicates: true });
    if (error) throw error;
  }
  // only write if nobody edited the lead in the meantime; the next update picks up the rest
  const queue = [...changed.values()];
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let row; (row = queue.pop());) {
      const { data, error } = await db.from("leads").update({ data: row.data }).eq("id", row.id).eq("updated_at", row.updated_at).select("id");
      if (error) throw error;
      if (!data.length) result.skipped++;
    }
  }));
  result.updated -= result.skipped;
  await db.from("config").upsert({ id: "expa-status", data: { at, by, added: result.added, updated: result.updated } });
  return result;
}

/** The first day of the term that runs now, February to January. */
function termStart() {
  const now = new Date(Date.now() + 7 * 36e5);
  return `${now.getUTCMonth() >= 1 ? now.getUTCFullYear() : now.getUTCFullYear() - 1}-02-01`;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { data: auth } = await db.auth.getUser((req.headers.get("Authorization") || "").replace(/^Bearer /, ""));
    if (!auth?.user) return reply({ error: "Please sign in again." }, 401);
    const { data: me } = await db.from("members").select("*").eq("id", auth.user.id).maybeSingle();
    const mayUpdate = me?.active && !me.must_change && (me.pos === "admin" || (["mb", "vp"].includes(me.pos) && ["Marketing", "OGX"].includes(me.fn)));
    if (!mayUpdate) return reply({ error: "Your position does not have access to this." }, 403);

    const input = await req.json().catch(() => ({}));
    // people may paste the whole code from Xtract, so take the token out of it
    const pasted = String(input.token || "").trim();
    const token = pasted.match(/AIESEC_TOKEN\s*=\s*['"]([^'"]+)['"]/)?.[1] || pasted;
    if (!/^[\w.~+\/=-]{20,4000}$/.test(token)) return reply({ error: "That does not look like an EXPA token." }, 400);
    return reply({ ok: true, ...(await sync(token, termStart(), me.name, input.preview !== false)) });
  } catch (error) {
    if (error instanceof UserError) return reply({ error: error.message }, 400);
    console.error("expa", (error as Error)?.message);
    return reply({ error: "The update stopped unexpectedly. Try again." }, 500);
  }
});
