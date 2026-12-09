import { NextResponse } from 'next/server';

function escapeXml(unsafe: string) {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'?/g, '&apos;');
}

async function buildTwiml(params: Promise<{ student: string; cls: string }>) {
  const resolved = await params;
  const student = decodeURIComponent(resolved.student || 'आपके बच्चे');
  const cls = decodeURIComponent(resolved.cls || '');
  const school = process.env.NEXT_PUBLIC_SCHOOL_NAME || 'B.L.M. Convent School';
  const classPhrase = cls && cls !== 'general' ? `, क्लास ${escapeXml(cls)},` : '';

  const ssmlBody = `<prosody rate="88%" pitch="-1st">नमस्ते <break time="350ms"/> ${escapeXml(student)}${classPhrase} आज स्कूल में अनुपस्थित है奤 <break time="500ms"/> धन्य वाद।</prosody>`;

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Pause length="1"/>
  <Say voice="Google.hi-IN-Neural2-A" language="hi-IN">${ssmlBody}</Say>
  <Hangup/>
</Response>`;

  return new NextResponse(xml, {
    status: 200,
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export async function GET(_req: Request, context: { params: Promise<{ student: string; cls: string }> }) {
  return buildTwiml(context.params);
}

export async function POST(req: Request, context: { params: Promise<{ student: string; cls: string }> }) {
  return buildTwiml(context.params);
}
