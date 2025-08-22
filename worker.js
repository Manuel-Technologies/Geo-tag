// Worker: computes nearest opponent to you (and can be extended)
function haversine(a, b) {
  const R = 6371000;
  const toRad = (d) => d * Math.PI / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lng - a.lng);
  const aa =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(aa), Math.sqrt(1 - aa));
  return R * c; // meters
}

onmessage = (e) => {
  const { type } = e.data || {};
  if (type === 'nearest') {
    const { me, others } = e.data;
    if (!me || !others || !others.length) {
      postMessage({ type: 'nearest', targetId: null, dist: null });
      return;
    }
    let best = { id: null, dist: Infinity };
    for (const o of others) {
      const d = haversine(me, o);
      if (d < best.dist) best = { id: o.id, dist: d };
    }
    postMessage({ type: 'nearest', targetId: best.id, dist: best.dist });
  }
};