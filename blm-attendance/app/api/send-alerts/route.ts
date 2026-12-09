import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import twilio from "twilio";

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);

export async function POST(request: Request) {
  try {
    const { absentStudents, date, schoolName } = await request.json();
    if (!absentStudents?.length) return NextResponse.json({ success: true });
    const safeSchool = schoolName || process.env.NEXT_PUBLIC_SCHOOL_NAME || "B.L.M. Convent School";
    const origin = (process.env.NEXT_PUBLIC_APP_URL || request.headers.get("origin") || (process.env.VERCEL_URL ? "https://" + process.env.VERCEL_URL : "http://localhost:3000")).replace(/\/+$/, "");
    const twilioClient = process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER ? twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN) : null;
    const waToken = process.env.WHATSAPP_ACCESS_TOKEN;
    const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;

    for (const student of absentStudents) {
      const cleanPhone = String(student.parent_phone || "").replace(/\D/g, "");
      const e164Phone = cleanPhone.startsWith("91") ? "+" + cleanPhone : "+91" + cleanPhone;
      const waRecipient = cleanPhone.startsWith("91") ? cleanPhone : "91" + cleanPhone;
      let waStatus = "Skipped";
      let callStatus = "Skipped";

      if (waToken && waPhoneId && cleanPhone.length >= 10) {
        try {
          const waRes = await fetch("https://graph.facebook.com/v21.0/" + waPhoneId + "/messages", {
            method: "POST",
            headers: { Authorization: "Bearer " + waToken, "Content-Type": "application/json" },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              to: waRecipient,
              type: "text",
              text: { body: "🚨 *Attendance Alert — " + safeSchool + "*\n\nDear Parent,\nYour ward *" + student.student_name + "* (Class: " + (student.class_name || "N/A") + ") is marked *ABSENT* today (" + date + ").\n\nPlease contact the school office if you are unaware.\n\n— *SchoolPulse Automated System*" }
            })
          });
          const waData = await waRes.json();
          waStatus = waRes.ok && waData.messages ? "Sent" : "Failed: " + (waData.error?.message || "API Error");
        } catch (e: any) { waStatus = "Failed: " + (e?.message || "Network Error"); }
      }

      if (twilioClient && process.env.TWILIO_PHONE_NUMBER && cleanPhone.length >= 10) {
        try {
          const twimlUrl = origin.includes("localhost") ? "http://demo.twilio.com/docs/voice.xml" : origin + "/api/twiml/" + encodeURIComponent(student.student_name || "Student") + "/" + encodeURIComponent(student.class_name || "general");
          const call = await twilioClient.calls.create({ url: twimlUrl, to: e164Phone, from: process.env.TWILIO_PHONE_NUMBER });
          callStatus = call.sid ? "Initiated" : "Failed";
        } catch (e: any) { callStatus = "Failed: " + (e?.message || "Call Error"); }
      }

      await supabase.from("attendance_logs").update({ whatsapp_status: waStatus, call_status: callStatus }).eq("student_id", student.id).eq("date", date);
    }
    return NextResponse.json({ success: true });
  } catch (e: any) {
    return NextResponse.json({ success: false, error: e?.message || "Server Error" }, { status: 500 });
  }
}