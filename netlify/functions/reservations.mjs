export const config = {
  path: '/api/reservations',
  method: 'POST',
};

export default async (req) => {
  try {
    const payload = await req.json();
    const record = {
      id: 'MHF-' + Math.floor(1000 + Math.random() * 9000),
      createdAt: new Date().toISOString(),
      ...payload,
    };

    console.log('Reservation received:', {
      id: record.id,
      date: record.date,
      time: record.time,
      guests: record.guests,
    });

    return Response.json({ ok: true, reservation: record });
  } catch {
    return Response.json({ ok: false, error: 'Invalid request' }, { status: 400 });
  }
};
