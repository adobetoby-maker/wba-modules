  res.setHeader('Clear-Site-Data', '"cache", "storage"')
  // Inject internal secret as a JS constant — only reachable behind CF Access auth
  const html = _readFileSync(join(HOME, 'maxwell/web/public/index.html'), 'utf8')
    .replace('</head>', `<script>window.__MIS=\`${INTERNAL_SECRET}\`</script></head>`)
  res.send(html)
})

// ── Site-Actions Polling Cron — every 30 min, iMessage Toby if new pending ────
let _lastKnownPendingIds = new Set()

async function pollSiteActions() {
  try {
    const result = await Promise.all(
      SITE_ACTION_REGISTRY.map(s => s.fetch().catch(() => []))
    )
    const actions = result.flat()
    const currentIds = new Set(actions.map(a => a.id))

    const newOnes = actions.filter(a => !_lastKnownPendingIds.has(a.id))
    _lastKnownPendingIds = currentIds

    if (newOnes.length > 0) {
      const lines = newOnes.map(a => {
        const p = a.patient || {}
        return `• ${p.email || 'Unknown'} — ${a.site_label || a.site}`
      }).join('\n')
      const msg = `🔔 Maxwell: ${newOnes.length} new pending action${newOnes.length > 1 ? 's' : ''}:\n${lines}\n\nbee.tobyandertonmd.com → ACTIONS`
      // Use argv-based AppleScript so msg bytes are never part of the script source
      const appleScript = [
        'on run argv',
        'set msg to item 1 of argv',
        'tell application "Messages"',
        'try',
        'set b to first buddy whose handle is "adobetoby@gmail.com"',
        'send msg to b',
        'end try',
        'end tell',
        'end run',
      ].join('\n')
      await exec('osascript', ['-e', appleScript, '--', msg], { timeout: 10000 })
      console.log(`[site-monitor] iMessaged Toby — ${newOnes.length} new pending actions`)
