import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json({ error: 'Interactive consultations are disabled.' }, { status: 410 });
}

export function OPTIONS() { return new Response(null, { status: 204 }); }
