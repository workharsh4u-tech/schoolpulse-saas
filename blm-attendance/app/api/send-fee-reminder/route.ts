import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface FeeDefaulter {
  id: string;
  roll_no: string;
  student_name: string;
  class_name: string;
  parent_name: string;
  parent_phone: string;
  pending_fee_amount: number;
  fee_due_month: string;
}

export async function POST(request: Request) {
  try {
    const { students, schoolName, schoolId } = (await request.json()) as {
      students: FeeDefaulter[];
      schoolName: string;
      schoolId: string;
    };

    if (!students || students.length === 0) {
      return NextResponse.json({ success: false, error: 'No pending fee records selected' }, { status: 400 });
    }

    let whatsappToken = process.env.WHATSAPP_ACCESS_TOKEN;
    let whatsappPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;

    if (schoolId) {
      const { data: schoolRecord } = await supabase
        .from('schools')
        .select('whatsapp_phone_number_id, whatsapp_access_token')
        .eq('id', schoolId)
        .single();

      if (schoolRecord?.whatsapp_phone_number_id) {
        whatsappPhoneId = schoolRecord.whatsapp_phone_number_id;
      }
      if (schoolRecord?.whatsapp_access_token) {
        whatsappToken = schoolRecord.whatsapp_access_token;
      }
    }

    const safeSchoolName = schoolName || 'School Accounts Office';
    let sentCount = 0;

    for (const student of students) {
      const digitsOnly = String(student.parent_phone || '').replace(/[^0-9]/g, '');
      if (!digitsOnly) continue;

      const feeMessage =
        `*${safeSchoolName} - Fee Payment Reminder*\n\n` +
        `Dear ${student.parent_name || 'Parent'},\n` +
        `This is a gentle reminder that the school fee for your ward *${student.student_name}* (Class *${student.class_name}*, Roll #${student.roll_no}) is pending.\n\n` +
        `• Due Month: *${student.fee_due_month || 'Current Month'}*\n` +
        `• Pending Amount: *₹${student.pending_fee_amount.toLocaleString('en-IN')}*\n\n` +
        `Kindly clear the dues at the school accounts office or via UPI at your earliest convenience. Ignore if already paid. Thank you.`;

      if (whatsappToken && whatsappPhoneId) {
        try {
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
                text: { body: feeMessage },
              }),
            }
          );

          if (waRes.ok) sentCount++;
        } catch {
          // Continue batch dispatch
        }
      }

      // Stamp last reminder timestamp in database
      await supabase
        .from('students')
        .update({ last_fee_reminder_at: new Date().toISOString() })
        .eq('id', student.id);
    }

    return NextResponse.json({
      success: true,
      sentCount,
      total: students.length,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal Server Error';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}