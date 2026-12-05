import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import twilio from 'twilio';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { absentStudents, date, schoolName } = body;

    if (!absentStudents || !Array.isArray(absentStudents) || absentStudents.length === 0) {
      return NextResponse.json({ success: true, message: 'No absent students to alert' });
    }

    const safeSchool = schoolName || process.env.NEXT_PUBLIC_SCHOOL_NAME || 'B.L.M. Convent School';

    // Determine live public URL for Twilio TwiML webhook
    const rawOrigin =
      process.env.NEXT_PUBLIC_APP_URL ||
      request.headers.get('origin') ||
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');

    const origin = rawOrigin.replace(/\/+$/, '');

    // Initialize Twilio Client
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const twilioFrom = process.env.TWILIO_PHONE_NUMBER;
    const twilioClient =
      accountSid && authToken && twilioFrom ? twilio(accountSid, authToken) : null;

    // Initialize Meta WhatsApp Config
    const waToken = process.env.WHATSAPP_ACCESS_TOKEN;
    const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;

    for (const student of absentStudents) {
      const cleanPhone = String(student.parent_phone || '').replace(/\D/g, '');
      const e164Phone = cleanPhone.startsWith('91') ? `+${cleanPhone}` : `+91${cleanPhone}`;
      const waRecipient = cleanPhone.startsWith('91') ? cleanPhone : `91${cleanPhone}`;

      let waStatus = 'Skipped';
      let callStatus = 'Skipped';

      // 1. Send WhatsApp Alert via Meta Cloud API
      if (waToken && waPhoneId && cleanPhone.length >= 10) {
        try {
          const waRes = await fetch(`https://graph.facebook.com/v21.0/${waPhoneId}/messages`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${waToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: waRecipient,
              type: 'text',
              text: {
                body: `🚨 *Attendance Alert — ${safeSchool}*\n\nDear Parent,\nYour ward *${student.student_name}* (Class: ${student.class_name || 'N/A'}) is marked *ABSENT* today (${date}).\n\nPlease contact the school office if you are unaware.\n\n— *SchoolPulse Automated System*`,
              },
            }),
          });

          const waData = await waRes.json();
          waStatus = waRes.ok && waData.messages ? 'Sent' : `Failed: ${waData.error?.message || 'API Error'}`;
        } catch (err) {
          waStatus = `Failed: ${err instanceof Error ? err.message : 'Network Error'}`;
        }
      }

      // 2. Trigger Automated Voice Call via Twilio (No extra parameters for Trial compatibility)
      if (twilioClient && twilioFrom && cleanPhone.length >= 10) {
        try {
          const isLocal = origin.includes('localhost') || origin.includes('127.0.0.1');
          const twimlUrl = isLocal
            ? 'http://demo.twilio.com/docs/voice.xml'
            : `${origin}/api/twiml?student=${encodeURIComponent(
                student.student_name
              )}&cls=${encodeURIComponent(student.class_name || '')}&school=${encodeURIComponent(
                safeSchool
              )}`;

          console.log('Triggering Twilio call with URL:', twimlUrl);

          const call = await twilioClient.calls.create({
            url: twimlUrl,
            to: e164Phone,
            from: twilioFrom,
          });

          callStatus = call.sid ? 'Initiated' : 'Failed';
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : 'Call Error';
          console.error('TWILIO CALL ERROR:', errMsg);
          callStatus = `Failed: ${errMsg}`;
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