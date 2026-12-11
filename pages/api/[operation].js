export default async function handler(req, res) {
  const desk = process.env.INFERNO_DESK_URL;
  const name = req.query.operation;
  if (!desk || !['action','state'].includes(name)) return res.status(404).end();
  if (req.method !== (name === 'action' ? 'POST' : 'GET')) return res.status(405).end();
  if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) return res.status(403).end();
  try {
    const result = await fetch(new URL('/api/' + name, desk), {
      method: req.method, cache: 'no-store',
      ...(name === 'action' ? {headers:{'Content-Type':'application/json'},body:JSON.stringify(req.body)} : {})
    });
    res.setHeader('Cache-Control','no-store');
    return res.status(result.status).json(await result.json());
  } catch {
    return res.status(503).json({ok:false,error:'The local desk is offline.'});
  }
}
