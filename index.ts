// Edge Function « notify-order » : appelée par un Database Webhook sur la table orders
// (INSERT = nouvelle commande, UPDATE = addition demandée) et envoie un Web Push.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

webpush.setVapidDetails(
  Deno.env.get("VAPID_SUBJECT") ?? "mailto:contact@example.com",
  Deno.env.get("VAPID_PUBLIC")!,
  Deno.env.get("VAPID_PRIVATE")!,
);
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const parseDeliv = (note?: string) => {
  const m = /^(🏢|🛵|🚶) (.+?) \| (.+?)(?:\n([\s\S]*))?$/.exec(note ?? "");
  return m ? { ic: m[1], place: m[2], name: m[3] } : null;
};
const label = (r: any) => {
  const d = parseDeliv(r.note);
  if (d) return `${d.ic} ${d.name} — ${d.place}`;
  return r.table_no >= 100 ? `🥡 رقم ${r.table_no}` : `طاولة ${r.table_no}`;
};
const dt = (mm?: number) => ((Number(mm) || 0) / 1000).toFixed(3) + " د.ت";

Deno.serve(async (req) => {
  if (req.headers.get("x-webhook-secret") !== Deno.env.get("WEBHOOK_SECRET")) return new Response("forbidden", { status: 401 });
  const ev = await req.json().catch(() => ({}));
  const r = ev.record ?? {}, old = ev.old_record ?? {};
  let payload: any = null;
  if (ev.type === "INSERT" && r.status === "nouvelle") {
    payload = { title: "📲 كوموند جديدة", body: `${label(r)} — ${dt(r.total_millimes)}`, tag: "almas-order-" + r.id };
  } else if (ev.type === "UPDATE" && r.bill_requested && !old.bill_requested) {
    payload = { title: "🧾 طلب الحساب", body: label(r), tag: "almas-bill-" + r.id };
  }
  if (!payload) return new Response("skip");

  const { data: subs } = await sb.from("push_subs").select("endpoint,p256dh,auth");
  const dead: string[] = [];
  await Promise.all((subs ?? []).map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 3600, urgency: "high" });
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) dead.push(s.endpoint);
    }
  }));
  if (dead.length) await sb.from("push_subs").delete().in("endpoint", dead);
  return new Response("sent " + ((subs ?? []).length - dead.length));
});
