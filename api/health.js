// Health check. No imports on purpose, so it cannot fail to load.
module.exports = function handler(_req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ ok: true, engine: 'rules' });
};
