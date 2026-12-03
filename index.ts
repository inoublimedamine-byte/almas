// Edge Function « notify-staff » : push vers le(s) serveur(s) concerné(s)
// Déploiement : supabase functions deploy notify-staff --no-verify-jwt
// Secrets requis : SV_PUSH_SECRET (même valeur que 'sv_push_secret' dans private_config),
//                  VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY (les mêmes que pour les clients), VAPID_SUBJECT (mailto:...)
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

Deno.serve(async (req) => {
  if (req.headers.get('x-sv-secret') !== Deno.env.get('SV_PUSH_SECRET')) return new Response('forbidden', { status: 403 });
  const { kind, table_no, text } = await req.json().catch(() => ({}));
  if (!text) return new Response('bad request', { status: 400 });

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  webpush.setVapidDetails(
    Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@almas.tn',
    Deno.env.get('VAPID_PUBLIC_KEY')!,
    Deno.env.get('VAPID_PRIVATE_KEY')!,
  );

  // 1) le serveur responsable de la table ; 2) sinon tous les serveurs en vordia
  let staffIds: string[] = [];
  if (table_no) {
    const { data } = await sb.from('sv_assign').select('shift_id, sv_shifts!inner(staff_id, ended_at)').eq('table_no', table_no);
    staffIds = (data ?? []).filter((r: any) => !r.sv_shifts.ended_at).map((r: any) => r.sv_shifts.staff_id);
  }
  if (!staffIds.length) {
    const { data } = await sb.from('sv_shifts').select('staff_id').is('ended_at', null);
    staffIds = (data ?? []).map((r: any) => r.staff_id);
  }
  if (!staffIds.length) return new Response(JSON.stringify({ sent: 0 }));

  const { data: subs } = await sb.from('sv_push').select('endpoint,p256dh,auth').in('staff_id', staffIds);
  const payload = JSON.stringify({
    kind: 'staff', title: 'Almas', body: text, url: './serveur.html',
    tag: `sv-${kind}-${table_no ?? 'x'}`,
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
