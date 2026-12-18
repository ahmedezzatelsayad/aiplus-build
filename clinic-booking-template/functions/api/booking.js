// Cloudflare Pages Function: POST /api/booking
// Receives booking, emails clinic notification + client confirmation via Resend API.
// Required env vars (Cloudflare Pages > Settings > Environment variables):
//   RESEND_API_KEY  - from resend.com (free tier)
//   CLINIC_EMAIL    - Ahmed's email that receives booking notifications
//   FROM_EMAIL      - verified sender on Resend (e.g. booking@yourdomain.com)
// Without RESEND_API_KEY it returns 501 and the site falls back to WhatsApp handoff.
export async function onRequestPost({ request, env }) {
  let data;
  try { data = await request.json(); } catch { return Response.json({ok:false,error:'bad json'},{status:400}); }
  const { name, phone, email, day, slot, notes } = data || {};
  if (!name || !phone || !email || !day || !slot) return Response.json({ok:false,error:'missing fields'},{status:422});
  if (!env.RESEND_API_KEY || !env.CLINIC_EMAIL) {
    return Response.json({ok:false,error:'email service not configured'},{status:501});
  }
  const from = env.FROM_EMAIL || 'onboarding@resend.dev';
  const send = (to, subject, text) => fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to, subject, text })
  });
  const details = `الاسم: ${name}\nالموبايل: ${phone}\nالإيميل: ${email}\nاليوم: ${day}\nالموعد: ${slot}\nملاحظات: ${notes || '-'}`;
  const [clinicRes, clientRes] = await Promise.all([
    send(env.CLINIC_EMAIL, `طلب حجز جديد — ${name}`, `وصل طلب حجز جديد من الموقع:\n\n${details}\n\nتواصل مع المريض واتساب لتأكيد الموعد.`),
    send(email, 'تم استلام طلب الحجز — د. أحمد الصياد', `أهلاً ${name}،\n\nتم استلام طلب الحجز:\n${details}\n\nموظف الحجز هيتواصل معاك واتساب لتأكيد الموعد نهائيًا.\nعيادة د. أحمد الصياد — 377 ن، الدور الأول، شقة 4، حدائق الأهرام، الجيزة — واتساب 01033514479`)
  ]);
  if (!clinicRes.ok) return Response.json({ok:false,error:'email send failed'},{status:502});
  return Response.json({ok:true, clientEmailSent: clientRes.ok});
}
