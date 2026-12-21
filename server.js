const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

function getLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return 'localhost';
}

const root = __dirname;
const port = 8080;
const reservationsFile = path.join(root, 'reservations.json');
const ordersFile = path.join(root, 'orders.json');
const squareConfigFile = path.join(root, 'square.config.json');

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
};

function getSquareConfig() {
  let fileCfg = {};
  if (fs.existsSync(squareConfigFile)) {
    try {
      fileCfg = JSON.parse(fs.readFileSync(squareConfigFile, 'utf8'));
    } catch (_) {}
  }
  const accessToken = process.env.SQUARE_ACCESS_TOKEN || fileCfg.SQUARE_ACCESS_TOKEN || '';
  const locationId = process.env.SQUARE_LOCATION_ID || fileCfg.SQUARE_LOCATION_ID || '';
  const environment = (process.env.SQUARE_ENVIRONMENT || fileCfg.SQUARE_ENVIRONMENT || 'production').toLowerCase();
  const isConfigured = Boolean(
    accessToken &&
    accessToken !== 'YOUR_SQUARE_ACCESS_TOKEN' &&
    locationId &&
    locationId !== 'YOUR_SQUARE_LOCATION_ID'
  );
  return { accessToken, locationId, environment, isConfigured };
}

function createSquarePaymentLink(config, orderRecord, originUrl) {
  return new Promise((resolve, reject) => {
    const hostname = config.environment === 'sandbox'
      ? 'connect.squareupsandbox.com'
      : 'connect.squareup.com';

    const lineItems = orderRecord.items.map(item => {
      const noteParts = [];
      if (item.modifiers && item.modifiers.length) {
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
          currency: 'CAD'
        },
        note: noteParts.join(' | ') || undefined
      };
    });

    const payload = {
      idempotency_key: crypto.randomUUID(),
      description: `Mesob Habesha Fusion Pickup Order ${orderRecord.id} (${orderRecord.customer.name})`,
      order: {
        location_id: config.locationId,
        reference_id: orderRecord.id,
        line_items: lineItems,
        taxes: [
          {
            uid: 'alberta_gst',
            name: 'Alberta GST (5%)',
            percentage: '5.0',
            scope: 'ORDER'
          }
        ]
      },
      checkout_options: {
        allow_tipping: true,
        redirect_url: `${originUrl}/menu.html?pickup_order=${encodeURIComponent(orderRecord.id)}&square_paid=1`,
        merchant_support_email: 'mesobhabeshafusion@gmail.com',
        ask_for_shipping_address: false
      },
      pre_populated_data: {
        buyer_email: orderRecord.customer.email || undefined,
        buyer_phone_number: orderRecord.customer.phone || undefined
      }
    };

    const bodyData = JSON.stringify(payload);
    const req = https.request(
      {
        hostname,
        path: '/v2/online-checkout/payment-links',
        method: 'POST',
        headers: {
          'Square-Version': '2024-10-17',
          'Authorization': `Bearer ${config.accessToken}`,
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(bodyData)
        }
      },
      (res) => {
        let data = '';
        res.on('data', chunk => { data += chunk; });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            if (res.statusCode >= 200 && res.statusCode < 300 && parsed.payment_link && parsed.payment_link.url) {
              resolve(parsed.payment_link);
            } else {
              reject(new Error((parsed.errors && parsed.errors[0] && parsed.errors[0].detail) || 'Square API error'));
            }
          } catch (e) {
            reject(e);
          }
        });
      }
    );
    req.on('error', reject);
    req.write(bodyData);
    req.end();
  });
}

function readJsonArray(filePath) {
  if (!fs.existsSync(filePath)) return [];
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (_) {
    return [];
  }
}

http.createServer((req, res) => {
  const urlPath = decodeURIComponent(req.url.split('?')[0]);

  if (urlPath === '/api/lan-ip' && req.method === 'GET') {
    const ip = getLanIp();
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' });
    return res.end(JSON.stringify({ ip, baseUrl: `http://${ip}:${port}` }));
  }

  if (urlPath === '/api/reservations' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body);
        const existing = readJsonArray(reservationsFile);
        const record = {
          id: 'MHF-' + Math.floor(1000 + Math.random() * 9000),
          createdAt: new Date().toISOString(),
          ...payload
        };
        existing.push(record);
        fs.writeFileSync(reservationsFile, JSON.stringify(existing, null, 2), 'utf8');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, reservation: record }));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Invalid request' }));
      }
    });
    return;
  }

  // Create Direct Pickup Order & Initiate Square Checkout
  if (urlPath === '/api/orders/checkout' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', async () => {
      try {
        const payload = JSON.parse(body);
        const items = Array.isArray(payload.items) ? payload.items : [];
        if (!items.length) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ ok: false, error: 'Your pickup bag is empty.' }));
        }

        const subtotal = items.reduce((sum, item) => sum + Number(item.price || 0) * Number(item.qty || 1), 0);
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
          total
        };

        const originUrl = `http://${req.headers.host || 'localhost:' + port}`;

        if (orderRecord.paymentMethod === 'SQUARE_ONLINE' && sqConfig.isConfigured) {
          try {
            const paymentLink = await createSquarePaymentLink(sqConfig, orderRecord, originUrl);
            orderRecord.squarePaymentLinkId = paymentLink.id;
            orderRecord.squareCheckoutUrl = paymentLink.url;
          } catch (sqErr) {
            orderRecord.squareApiError = sqErr.message;
          }
        }

        const existingOrders = readJsonArray(ordersFile);
        existingOrders.push(orderRecord);
        fs.writeFileSync(ordersFile, JSON.stringify(existingOrders, null, 2), 'utf8');

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          ok: true,
          squareLiveConfigured: sqConfig.isConfigured,
          squareCheckoutUrl: orderRecord.squareCheckoutUrl || null,
          order: orderRecord
        }));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Failed to create pickup order: ' + e.message }));
      }
    });
    return;
  }

  // Confirm Square Payment (Embedded / Preview / Webhook callback)
  if (urlPath === '/api/orders/confirm-payment' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body);
        const existingOrders = readJsonArray(ordersFile);
        const target = existingOrders.find(o => o.id === payload.orderId);
        if (target) {
          target.paymentStatus = 'PAID_VIA_SQUARE';
          target.squareTransactionId = payload.transactionId || ('SQ-TX-' + Math.floor(100000 + Math.random() * 900000));
          target.paidAt = new Date().toISOString();
          if (payload.cardLast4) target.cardLast4 = payload.cardLast4;
          fs.writeFileSync(ordersFile, JSON.stringify(existingOrders, null, 2), 'utf8');
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, order: target || null }));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'Invalid payment confirmation' }));
      }
    });
    return;
  }

  let reqPath = urlPath === '/' ? '/index.html' : urlPath;
  const filePath = path.join(root, reqPath);
  if (!filePath.startsWith(root)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404);
      return res.end('Not found');
    }
    const ext = path.extname(filePath).toLowerCase();
    const contentType = mimeTypes[ext] || 'application/octet-stream';
    const total = stat.size;
    const range = req.headers.range;

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : total - 1;

      if (isNaN(start) || isNaN(end) || start >= total || end >= total || start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${total}` });
        return res.end();
      }

      const chunkSize = (end - start) + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': contentType,
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': total,
        'Accept-Ranges': 'bytes',
        'Cache-Control': (ext === '.mp4' || ext === '.mov') ? 'public, max-age=3600' : 'no-cache',
      });
      fs.createReadStream(filePath).pipe(res);
    }
  });
}).listen(port, '0.0.0.0', () => {
  console.log(`Server running at http://localhost:${port}/ and http://${getLanIp()}:${port}/`);
});
