import { NextResponse } from "next/server";

function escapeXml(unsafe: string) {
  return unsafe.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

async function buildTwiml(params: Promise<{ student: string; cls: string }>) {
  const resolved = await params;
  const student = decodeURIComponent(resolved.student || "\u0906\u092a\u0915\u0947 \u092c\u091a\u094d\u091a\u0947");
  const cls = decodeURIComponent(resolved.cls || "");
  const school = process.env.NEXT_PUBLIC_SCHOOL_NAME || "B.L.M. Convent School";
  const classPhrase = cls && cls !== "general" ? ", \u0915\u094d\u0932\u093e\u0938 " + escapeXml(cls) + "," : "";

  const ssmlBody = `<prosody rate="88%" pitch="-1st">\u0928\u092e\u0938\u094d\u0924\u0947\u0964 <break time="350ms"/> ${escapeXml(school)} \u0938\u0947 \u090f\u0915 \u091c\u093c\u0930\u0942\u0930\u0940 \u0938\u0942\u091a\u0928\u093e \u0939\u0948\u0964 <break time="500ms"/> \u0906\u092a\u0915\u0947 \u092c\u091a\u094d\u091a\u0947, <emphasis level="moderate">${escapeXml(student)}</emphasis>${classPhrase} \u0906\u091c \u0938\u094d\u0915\u0942\u0932 \u092e\u0947\u0902 \u0905\u0928\u0941\u092a\u0938\u094d\u0925\u093f\u0924 \u0939\u0948\u0902\u0964 <break time="600ms"/> \u092f\u0926\u093f \u0906\u092a\u0915\u094b \u0907\u0938\u0915\u0940 \u091c\u093e\u0928\u0915\u093e\u0930\u0940 \u0928\u0939\u0940\u0902 \u0939\u0948, \u0924\u094b \u0915\u0943\u092a\u092f\u093e \u0924\u0941\u0930\u0902\u0924 \u0938\u094d\u0915\u0942\u0932 \u0911\u092b\u093f\u0938 \u092e\u0947\u0902 \u0938\u0902\u092a\u0930\u094d\u0915 \u0915\u0930\u0947\u0902\u0964 <break time="500ms"/> \u0927\u0928\u094d\u092f\u0935\u093e\u0926\u0964</prosody>`;

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n  <Pause length="1"/>\n  <Say voice="Google.hi-IN-Neural2-A" language="hi-IN">${ssmlBody}</Say>\n  <Hangup/>\n</Response>`;

  return new NextResponse(xml, {
    status: 200,
    headers: { "Content-Type": "text/xml; charset=utf-8", "Cache-Control": "no-store" },
  });
}

export async function GET(req: Request, context: { params: Promise<{ student: string; cls: string }> }) {
  return buildTwiml(context.params);
}

export async function POST(req: Request, context: { params: Promise<{ student: string; cls: string }> }) {
  return buildTwiml(context.params);
}