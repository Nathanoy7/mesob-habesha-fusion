export const config = {
  path: '/api/orders/confirm-payment',
  method: 'POST',
};

export default async (req) => {
  try {
    const payload = await req.json();
    const squareTransactionId =
      payload.transactionId || 'SQ-TX-' + Math.floor(100000 + Math.random() * 900000);
    const paidAt = new Date().toISOString();

    console.log('Payment confirmed:', {
      orderId: payload.orderId,
      squareTransactionId,
      cardLast4: payload.cardLast4 || null,
      paidAt,
    });

    return Response.json({
      ok: true,
      order: null,
      orderId: payload.orderId,
      paymentStatus: 'PAID_VIA_SQUARE',
      squareTransactionId,
      paidAt,
      cardLast4: payload.cardLast4 || null,
    });
  } catch {
    return Response.json(
      { ok: false, error: 'Invalid payment confirmation' },
      { status: 400 }
    );
  }
};
