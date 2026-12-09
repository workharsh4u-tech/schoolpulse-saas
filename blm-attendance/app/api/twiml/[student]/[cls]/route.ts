import { NextResponse } from 'next/server';

function escapeXml(unsafe: string) {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function buildTwiml(params: Promise<{ student: string; cls: string }>) {
  const resolved = await params;
  const student = decodeURIComponent(resolved.student || 'आपके बच्चे');
  const cls = decodeURIComponent(resolved.cls || '');
  const school = process.env.NEXT_PUBLIC_SCHOOL_NAME || 'B.L.M. Convent School';

  const classPhrase = cls && cls !== 'general' ? `, क्लास ${escapeXml(cls)},` : '';

  const ssmlBody = `
    <prosody rate="88%" pitch="-1st">
      नमस्ते। <break time="350ms"/>
      ${escapeXml(school)} से एक ज़रूरी सूचना है। <break time="500ms"/>
      आपके बच्चे, <emphasis level="moderate">${escapeXml(student)}</emphasis>${classPhrase} आज स्कूल में अनुपस्थित हैं। <break time="600ms"/>
      यदि आपको इसकी जानकारी नहीं है, तो कृपया तुरंत स्कूल ऑफिस में संपर्क करें। <break time="500ms"/>
      धन्यवाद।
    </prosody>
  `;

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Pause length="1"/>
  <Say voice="Google.hi-IN-Neural2-A" language="hi-IN">${ssmlBody}</Say>
  <Pause length="1"/>
  <Say voice="Google.hi-IN-Neural2-A" language="hi-IN">${ssmlBody}</Say>
</Response>`;

  return new NextResponse(xml, {
    status: 200,
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ student: string; cls: string }> }
) {
  return buildTwiml(context.params);
}

export async function POST(
  _req: Request,
  context: { params: Promise<{ student: string; cls: string }> }
) {
  return buildTwiml(context.params);
}
