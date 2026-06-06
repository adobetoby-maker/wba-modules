function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
}

// Internal auth middleware — requires X-Maxwell-Secret header matching env var
const INTERNAL_SECRET = process.env.MAXWELL_INTERNAL_SECRET || ''
function requireInternalAuth(req, res, next) {
  const provided = req.headers['x-maxwell-secret'] || ''
  if (!INTERNAL_SECRET || provided !== INTERNAL_SECRET) {
    return res.status(401).json({ error: 'Unauthorized' })
  }
  next()
}
