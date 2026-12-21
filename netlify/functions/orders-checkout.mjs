import crypto from 'node:crypto';

export const config = {
  path: '/api/orders/checkout',
  method: 'POST',
};

function getSquareConfig() {
  const accessToken = Netlify.env.get('SQUARE_ACCESS_TOKEN') || '';
  const locationId = Netlify.env.get('SQUARE_LOCATION_ID') || '';
  const environment = (Netlify.env.get('SQUARE_ENVIRONMENT') || 'production').toLowerCase();
  const isConfigured = Boolean(
    accessToken &&
    accessToken !== 'YOUR_SQUARE_ACCESS_TOKEN' &&
    locationId &&
    locationId !== 'YOUR_SQUARE_LOCATION_ID'
  );
  return { accessToken, locationId, environment, isConfigured };
}

async function createSquarePaymentLink(sqConfig, orderRecord, originUrl) {
  const hostname = sqConfig.environment === 'sandbox'
    ? 'connect.squareupsandbox.com'
    : 'connect.squareup.com';

  const lineItems = orderRecord.items.map((item) => {
    const noteParts = [];
    if (Array.isArray(item.modifiers) && item.modifiers.length) {
      noteParts.push(item.modifiers.join(', '));
    }
    if (item.note) {
      noteParts.push(item.note);
    }
    return {
      name: item.name,
      quantity: String(item.qty || 1),
      base_price_money: {
        amount: Math.round(Number(item.price) * 100),
        currency: 'CAD',
      },
      note: noteParts.join(' | ') || undefined,
    };
  });

  const payload = {
    idempotency_key: crypto.randomUUID(),
    description: `Mesob Habesha Fusion Pickup Order ${orderRecord.id} (${orderRecord.customer.name || 'Guest'})`,
    order: {
      location_id: sqConfig.locationId,
      reference_id: orderRecord.id,
      line_items: lineItems,
      taxes: [
        {
          uid: 'alberta_gst',
          name: 'Alberta GST (5%)',
          percentage: '5.0',
          scope: 'ORDER',
        },
      ],
    },
    checkout_options: {
      allow_tipping: true,
      redirect_url: `${originUrl}/menu.html?pickup_order=${encodeURIComponent(orderRecord.id)}&square_paid=1`,
      merchant_support_email: 'mesobhabeshafusion@gmail.com',
      ask_for_shipping_address: false,
    },
    pre_populated_data: {
      buyer_email: orderRecord.customer.email || undefined,
      buyer_phone_number: orderRecord.customer.phone || undefined,
    },
  };

  const resp = await fetch(`https://${hostname}/v2/online-checkout/payment-links`, {
    method: 'POST',
    headers: {
      'Square-Version': '2024-10-17',
      Authorization: `Bearer ${sqConfig.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const parsed = await resp.json();
  if (resp.ok && parsed.payment_link && parsed.payment_link.url) {
    return parsed.payment_link;
  }

  throw new Error(
    (parsed.errors && parsed.errors[0] && parsed.errors[0].detail) || 'Square API error'
  );
}

export default async (req) => {
  try {
    const payload = await req.json();
    const items = Array.isArray(payload.items) ? payload.items : [];
    if (!items.length) {
      return Response.json(
        { ok: false, error: 'Your pickup bag is empty.' },
        { status: 400 }
      );
    }

    const subtotal = items.reduce(
      (sum, item) => sum + Number(item.price || 0) * Number(item.qty || 1),
      0
    );
    const gst = Number((subtotal * 0.05).toFixed(2));
    const tip = Number(payload.tip || 0);
    const total = Number((subtotal + gst + tip).toFixed(2));
    const orderId = 'MHF-ORD-' + Math.floor(1000 + Math.random() * 9000);
    const sqConfig = getSquareConfig();

    const orderRecord = {
      id: orderId,
      createdAt: new Date().toISOString(),
      type: 'PICKUP',
      pickupAddress: '10546 109 St NW, Edmonton, AB T5H 3B2',
      restaurantPhone: '(780) 250-0999',
      paymentProcessor: 'SQUARE',
      paymentMethod: payload.paymentMethod || 'SQUARE_ONLINE',
      paymentStatus: payload.paymentMethod === 'SQUARE_COUNTER' ? 'PAY_AT_COUNTER' : 'PENDING_SQUARE',
      customer: payload.customer || {},
      items,
      cutleryCount: Number(payload.cutleryCount || 0),
      subtotal: Number(subtotal.toFixed(2)),
      gst,
      tip: Number(tip.toFixed(2)),
      total,
    };

    const originUrl = new URL(req.url).origin;

    if (orderRecord.paymentMethod === 'SQUARE_ONLINE' && sqConfig.isConfigured) {
      try {
        const paymentLink = await createSquarePaymentLink(sqConfig, orderRecord, originUrl);
        orderRecord.squarePaymentLinkId = paymentLink.id;
        orderRecord.squareCheckoutUrl = paymentLink.url;
      } catch (sqErr) {
        orderRecord.squareApiError = sqErr.message;
      }
    }

    return Response.json({
      ok: true,
      squareLiveConfigured: sqConfig.isConfigured,
      squareCheckoutUrl: orderRecord.squareCheckoutUrl || null,
      order: orderRecord,
    });
  } catch (e) {
    return Response.json(
      { ok: false, error: 'Failed to create pickup order: ' + e.message },
      { status: 400 }
    );
  }
};
