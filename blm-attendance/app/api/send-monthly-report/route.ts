import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface MonthlyStudentReport {
  student_name: string;
  roll_no: string;
  class_name: string;
  parent_name: string;
  parent_phone: string;
  total_days: number;
  present_days: number;
  absent_days: number;
  percentage: number;
}

export async function POST(request: Request) {
  try {
    const { reports, schoolName, schoolId, monthLabel } = (await request.json()) as {
      reports: MonthlyStudentReport[];
      schoolName: string;
      schoolId: string;
      monthLabel: string;
    };

    if (!reports || reports.length === 0) {
      return NextResponse.json({ success: false, error: 'No student records to send' }, { status: 400 });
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

    const safeSchoolName = schoolName || 'School Administration';
    let sentCount = 0;
    let failedCount = 0;

    for (const item of reports) {
      const digitsOnly = String(item.parent_phone || '').replace(/[^0-9]/g, '');
      if (!digitsOnly) continue;

      const statusRemark =
        item.percentage >= 75
          ? 'Satisfactory Attendance (75%+)'
          : 'Low Attendance Warning (Below 75%)';

      const reportMessage =
        `*${safeSchoolName} - Monthly Attendance Report (${monthLabel})*\n\n` +
        `Dear ${item.parent_name || 'Parent'},\n` +
        `Here is the attendance summary for *${item.student_name}* (Class *${item.class_name}*, Roll #${item.roll_no}):\n\n` +
        `• Total Working Days: *${item.total_days}*\n` +
        `• Days Present: *${item.present_days}*\n` +
        `• Days Absent: *${item.absent_days}*\n` +
        `• Overall Attendance: *${item.percentage}%*\n` +
        `• Status: *${statusRemark}*\n\n` +
        `Regular attendance ensures better academic progress. Thank you.`;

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
                text: { body: reportMessage },
              }),
            }
          );

          if (waRes.ok) {
            sentCount++;
          } else {
            failedCount++;
          }
        } catch {
          failedCount++;
        }
      } else {
        failedCount++;
      }
    }

    return NextResponse.json({
      success: true,
      sentCount,
      failedCount,
      total: reports.length,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal Server Error';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}