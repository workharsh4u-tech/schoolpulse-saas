import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const student = searchParams.get('student') || 'your ward';
  const cls = searchParams.get('cls') || '';
  const school = searchParams.get('school') || 'B.L.M. Convent School';

  const safeText = `Namaste. Urgent attendance alert from ${school}. Your ward ${student}${cls ? ` of class ${cls}` : ''} is absent today. Please contact the school office if you are unaware. Thank you.`;

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Aditi" language="en-IN">${safeText}</Say>
  <Pause length="1"/>
  <Say voice="Polly.Aditi" language="en-IN">${safeText}</Say>
</Response>`;

  return new NextResponse(xml, {
    headers: { 'Content-Type': 'text/xml' },
  });
}

export async function POST(request: Request) {
  return GET(request);
}