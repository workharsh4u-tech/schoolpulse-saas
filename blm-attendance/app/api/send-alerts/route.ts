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
  const student = decodeURIComponent(resolved.student || 'aapke bache');
  const cls = decodeURIComponent(resolved.cls || '');
  const school = process.env.NEXT_PUBLIC_SCHOOL_NAME || 'B.L.M. Convent School';

  const classPhrase = cls && cls !== 'general' ? `, class ${escapeXml(cls)},` : '';
  const message = `Namaste. ${escapeXml(
    school
  )} se zaroori suchna. Aapke bache ${escapeXml(
    student
  )}${classPhrase} aaj school mein absent hain. Agar aapko iski jaankari nahi hai, toh kripya turant school office mein sampark karein. Dhanyavaad.`;

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Pause length="1"/>
  <Say voice="Polly.Aditi" language="hi-IN">
    <prosody rate="92%">${message}</prosody>
  </Say>
  <Pause length="1"/>
  <Say voice="Polly.Aditi" language="hi-IN">
    <prosody rate="92%">${message}</prosody>
  </Say>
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