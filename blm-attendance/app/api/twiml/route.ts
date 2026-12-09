import { NextResponse } from 'next/server';

export async function GET() {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Google.hi-IN-Neural2-A" language="hi-IN">नमस्ते। स्कूल से एक ज़रूरी सूचना है। धन्यवाद।</Say>
</Response>`;
  return new NextResponse(xml, { headers: { 'Content-Type': 'text/xml; charset=utf-8' } });
}

export async function POST() {
  return GET();
}
