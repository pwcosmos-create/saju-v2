import { NextResponse } from 'next/server';

const TOSS_CONFIRM_URL = 'https://api.tosspayments.com/v1/payments/confirm';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const paymentKey = typeof body?.paymentKey === 'string' ? body.paymentKey.trim() : '';
    const orderId = typeof body?.orderId === 'string' ? body.orderId.trim() : '';
    const amount = Number(body?.amount);

    if (!paymentKey || !orderId || !Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { success: false, message: '유효하지 않은 결제 요청 파라미터입니다.' },
        { status: 400 },
      );
    }

    const secretKey = process.env.TOSS_SECRET_KEY?.trim();
    if (!secretKey) {
      if (process.env.NODE_ENV !== 'production' && paymentKey === 'mock_test_key') {
        return NextResponse.json({
          success: true,
          mock: true,
          paymentKey,
          orderId,
          amount,
          status: 'DONE',
        });
      }
      return NextResponse.json(
        { success: false, message: 'TOSS_SECRET_KEY가 설정되지 않았습니다.' },
        { status: 500 },
      );
    }

    const encryptedSecretKey = Buffer.from(`${secretKey}:`).toString('base64');
    const response = await fetch(TOSS_CONFIRM_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${encryptedSecretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ paymentKey, orderId, amount }),
    });

    const data = await response.json();
    if (!response.ok) {
      return NextResponse.json(
        { success: false, code: data?.code, message: data?.message || '결제 승인 실패' },
        { status: response.status },
      );
    }

    return NextResponse.json({ success: true, ...data });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '결제 승인 처리 중 오류';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}
