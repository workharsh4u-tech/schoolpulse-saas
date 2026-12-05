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
  const student = decodeURIComponent(resolved.student || 'your ward');
  const cls = decodeURIComponent(resolved.cls || '');
  const school = process.env.NEXT_PUBLIC_SCHOOL_NAME || 'B.L.M. Convent School';

  const classPhrase = cls && cls !== 'general' ? ` of class ${escapeXml(cls)}` : '';
  const message = `Namaste. Urgent attendance alert from ${escapeXml(
    school
  )}. Your ward ${escapeXml(
    student
  )}${classPhrase} is absent today. Please contact the school office if you are unaware. Thank you.`;

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Aditi" language="en-IN">${message}</Say>
  <Pause length="1"/>
  <Say voice="Polly.Aditi" language="en-IN">${message}</Say>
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