// Edge Function « notify-staff » (déjà déployée sur Supabase, v2) : push vers le(s) serveur(s) concerné(s)
// - to_staff fourni  => uniquement ce serveur (transfert, encaissement par un collègue, décision d'annulation...)
// - sinon table_no   => le serveur responsable de la table ; sinon tous les serveurs en vordia
// Le secret d'appel est lu dans private_config ('sv_push_secret'), les clés VAPID sont les mêmes que notify-customers.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const VPUB = Deno.env.get('VAPID_PUBLIC') ?? Deno.env.get('VAPID_PUBLIC_KEY')!;
const VPRIV = Deno.env.get('VAPID_PRIVATE') ?? Deno.env.get('VAPID_PRIVATE_KEY')!;
webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@almas.tn', VPUB, VPRIV);

Deno.serve(async (req) => {
  const { data: cfg } = await sb.from('private_config').select('v').eq('k', 'sv_push_secret').maybeSingle();
  const secret = cfg?.v;
  if (!secret || req.headers.get('x-sv-secret') !== secret) return new Response('forbidden', { status: 403 });
  const { kind, table_no, text, to_staff } = await req.json().catch(() => ({}));
  if (!text) return new Response('bad request', { status: 400 });

  let staffIds: string[] = [];
  if (to_staff) {
    staffIds = [String(to_staff)];
  } else {
    if (table_no) {
      const { data } = await sb.from('sv_assign').select('shift_id, staff_shifts!inner(staff_id, ended_at)').eq('table_no', table_no);
      staffIds = (data ?? []).filter((r: any) => !r.staff_shifts.ended_at).map((r: any) => r.staff_shifts.staff_id);
    }
    if (!staffIds.length) {
      const { data } = await sb.from('staff_shifts').select('staff_id').is('ended_at', null);
      staffIds = (data ?? []).map((r: any) => r.staff_id);
    }
  }
  if (!staffIds.length) return new Response(JSON.stringify({ sent: 0 }));

  const { data: subs } = await sb.from('sv_push').select('endpoint,p256dh,auth').in('staff_id', staffIds);
  const payload = JSON.stringify({
    kind: 'staff', title: 'Almas', body: text, url: './serveur.html',
    tag: `sv-${kind}-${table_no ?? to_staff ?? 'x'}-${Date.now() % 100000}`,
  });
  let sent = 0;
  await Promise.all((subs ?? []).map(async (s: any) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 300, urgency: 'high' });
      sent++;
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) await sb.from('sv_push').delete().eq('endpoint', s.endpoint);
    }
  }));
  return new Response(JSON.stringify({ sent }));
});
