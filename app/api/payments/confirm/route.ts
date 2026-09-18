import { NextResponse } from 'next/server';

/**
 * Retained only for older deployed clients. This app no longer sells paid
 * consultations, so a client must never be able to receive a payment grant.
 */
export async function POST() {
  return NextResponse.json(
    { success: false, message: 'Payments are disabled.' },
    { status: 410 },
  );
}
