function requireInternalAuth(req, res, next) {
  const provided = req.headers['x-maxwell-secret'] || ''
  if (!INTERNAL_SECRET || provided !== INTERNAL_SECRET) {
    return res.status(401).json({ error: 'Unauthorized' })
  }
  next()
}

// GET /site-actions — aggregate pending actions from all sites
