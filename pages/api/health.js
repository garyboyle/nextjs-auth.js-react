// Cheap liveness check for the hosting platform. Deliberately does not touch the
// database, so a health probe never wakes or loads it.
export default function handler(req, res) {
  res.status(200).json({ ok: true });
}
