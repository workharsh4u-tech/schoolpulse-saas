import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import twilio from 'twilio';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(request: Request) {
  try {
    const { absentStudents, schoolName, date } = await request.json();

    if (!absentStudents || absentStudents.length === 0) {
      return NextResponse.json({ success: true, message: 'No absent students' });
    }

    const whatsappToken = process.env.WHATSAPP_ACCESS_TOKEN;
    const whatsappPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;

    const twilioSid = process.env.TWILIO_ACCOUNT_SID;
    const twilioAuth = process.env.TWILIO_AUTH_TOKEN;
    const twilioFrom = process.env.TWILIO_PHONE_NUMBER;
    const twilioClient = twilioSid && twilioAuth ? twilio(twilioSid, twilioAuth) : null;

    const safeSchool = schoolName || 'B.L.M. Convent School & Inter College';

    // Public Base URL (Vercel par automatic, local par NEXT_PUBLIC_APP_URL se lega)
    const origin =
      process.env.NEXT_PUBLIC_APP_URL ||
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : new URL(request.url).origin);

    for (const student of absentStudents) {
      const digitsOnly = String(student.parent_phone || '').replace(/[^0-9]/g, '');
      if (!digitsOnly) continue;
      const e164Phone = digitsOnly.startsWith('91') ? `+${digitsOnly}` : `+91${digitsOnly}`;

      let waStatus = 'FAILED';
      let callStatus = 'FAILED';

      // 1. Send WhatsApp Absent Alert
      if (whatsappToken && whatsappPhoneId) {
        try {
          const waBody =
            `*${safeSchool} - Attendance Alert*\n\n` +
            `Dear ${student.parent_name || 'Parent'},\n` +
            `Your ward *${student.student_name}* (Class *${student.class_name}*, Roll #${student.roll_no}) is marked *ABSENT* today (${date}).\n\n` +
            `If unplanned, please contact the school office immediately.`;

          const waRes = await fetch(
            `https://graph.facebook.com/v20.0/${whatsappPhoneId}/messages`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${whatsappToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                messaging_product: 'whatsapp',
                to: digitsOnly,
                type: 'text',
                text: { body: waBody },
              }),
            }
          );
          if (waRes.ok) waStatus = 'DELIVERED';
        } catch (err) {
          console.error('WHATSAPP ERROR:', err);
          waStatus = 'ERROR';
        }
      }

      // 2. Trigger Custom Student Name Voice Call via /api/twiml
      if (twilioClient && twilioFrom) {
        try {
          const twimlUrl = `${origin}/api/twiml?student=${encodeURIComponent(
            student.student_name
          )}&cls=${encodeURIComponent(student.class_name || '')}&school=${encodeURIComponent(
            safeSchool
          )}`;

          console.log('Triggering Twilio call with URL:', twimlUrl);
          const call = await twilioClient.calls.create({
            url: twimlUrl,
            method: 'GET',
            to: e164Phone,
            from: twilioFrom,
          });
          console.log('Twilio Call SID:', call.sid);
          callStatus = 'CALL_TRIGGERED';
        } catch (err: any) {
          console.error('TWILIO CALL ERROR:', err?.message || err);
          callStatus = 'CALL_QUEUED (IVR)';
        }
      }

      // 3. Update Delivery Status in Supabase
      await supabase
        .from('attendance_logs')
        .update({ whatsapp_status: waStatus, call_status: callStatus })
        .eq('student_id', student.id)
        .eq('date', date);
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Server Error';
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}