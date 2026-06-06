const OUTREACH_DIR = join(HOME, 'maxwell/demo-outreach')

// Validate draft ID — alphanumeric only, prevents path traversal
function isValidDraftId(id) {
  return /^[a-z0-9]+$/.test(id) && id.length <= 50
}
const RESEND_API_KEY = process.env.RESEND_API_KEY
const TOBY_EMAIL = process.env.TOBY_EMAIL || 'adobetoby@gmail.com'

async function sendViaResend({ from, to, subject, html, text }) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to, subject, html, text }),
  })
  return r.json()
}

// Draft the outreach email with haiku
async function draftOutreachEmail({ business, ownerEmail, demoUrl, ownerName, notes }) {
  const prompt = `You are Toby Anderton, a web builder based in Twin Falls, Idaho, running Anderton & Associates.

Write a short, genuine cold outreach email to the owner of "${business}" (a local shop with no website) introducing a free demo site you built for them.

Facts:
- Business name: ${business}
- Demo URL: ${demoUrl}
- Owner name: ${ownerName || 'there'}
- Extra notes: ${notes || 'none'}

Style: Short, warm, peer-to-peer. NOT salesy. NOT a template. You noticed them through their Google listing / Craigslist ad / word of mouth, thought they deserved a nice site, built one on spec — no obligation. You're showing it to them first because you'd like to earn their business, but there's no pressure.

3–4 short paragraphs max. Include the demo URL as a plain link in the body.

Respond with JSON only (no markdown fences):
{"subject":"...","text":"plain text version of the email — full email body only, no headers","html":"HTML version with minimal inline formatting — <p> tags only, one <a> for the link, no tables or heavy styling"}`

  const raw = await callClaude(prompt, 'claude-haiku-4-5-20251001')
  const clean = raw.replace(/```[a-z]*\n?/g, '').replace(/```/g, '').trim()
  return JSON.parse(clean)
}

// POST /demo/compose — draft email, run Council, send preview to Toby, return pending id
app.post('/demo/compose', requireInternalAuth, express.json(), async (req, res) => {
  const { business, ownerEmail, demoUrl, ownerName, notes } = req.body
  if (!business || !ownerEmail || !demoUrl) {
    return res.status(400).json({ error: 'business, ownerEmail, and demoUrl required' })
  }

  try {
    // Step 1: Draft the email
    const draft = await draftOutreachEmail({ business, ownerEmail, demoUrl, ownerName, notes })

    // Step 2: Council of 5 reviews the draft text
    const councilRes = await fetch(`http://127.0.0.1:8001/council/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-maxwell-secret': INTERNAL_SECRET },
      body: JSON.stringify({
        content: draft.text,
        type: 'cold outreach email to local business owner',
        context: `Business: ${business} | Demo URL: ${demoUrl} | From: Toby Anderton, Anderton & Associates`,
      }),
    }).then(r => r.json())

    // Step 3: Save pending draft
    const id = Date.now().toString(36)
    const pending = {
      id, status: 'pending', created_at: new Date().toISOString(),
      business, ownerEmail, demoUrl, ownerName: ownerName || null, notes: notes || null,
      draft, council: councilRes,
    }
    mkdirSync(OUTREACH_DIR, { recursive: true })
    writeFileSync(join(OUTREACH_DIR, `${id}.json`), JSON.stringify(pending, null, 2), 'utf8')

    // Step 4: Send Toby a preview email so he can read it in his inbox
    const previewSubject = `[PREVIEW] ${draft.subject} → ${ownerEmail}`
    const previewHtml = `
<div style="font-family:monospace;font-size:12px;background:#f5f5f5;padding:12px 16px;border-radius:6px;margin-bottom:20px;color:#333">
  <strong>COUNCIL VERDICT:</strong> ${(councilRes.consensus || 'unknown').toUpperCase()} &nbsp;|&nbsp; Avg score: ${councilRes.avg_score || '?'}/10<br>
  ${(councilRes.reviews || []).map(r => `${r.icon} ${r.name}: ${r.verdict} (${r.score}/10) — ${r.insight}`).join('<br>')}
</div>
<hr style="border:none;border-top:1px solid #ddd;margin:16px 0">
<p style="font-size:11px;color:#999;margin-bottom:8px">— DRAFT EMAIL BELOW — reply OK in Maxwell to send to <strong>${ownerEmail}</strong> —</p>
<p style="font-size:11px;color:#999;margin-bottom:16px">Draft ID: <code>${id}</code></p>
${draft.html}`

    await sendViaResend({
      from: 'Maxwell <no-reply@andertongroup.com>',
      to: TOBY_EMAIL,
      subject: previewSubject,
      html: previewHtml,
      text: `COUNCIL: ${councilRes.consensus} | ${councilRes.avg_score}/10\n\n---\n\n${draft.text}\n\n---\nDraft ID: ${id}`,
    })

    res.json({ ok: true, id, draft, council: councilRes })
  } catch(e) {
    res.status(500).json({ ok: false, error: e.message })
  }
})

// POST /demo/send/:id — confirm and fire the email to the prospect
app.post('/demo/send/:id', requireInternalAuth, async (req, res) => {
  const { id } = req.params
  // Validate id: alphanumeric only, 4-32 chars — prevents path traversal
  if (!/^[a-z0-9]{4,32}$/.test(id)) return res.status(400).json({ error: 'Invalid draft id' })
  const filePath = join(OUTREACH_DIR, `${id}.json`)
  // Belt-and-suspenders: verify resolved path stays inside OUTREACH_DIR
  const safeBase = pathResolve(OUTREACH_DIR) + pathSep
  if (!pathResolve(filePath).startsWith(safeBase)) return res.status(400).json({ error: 'Invalid draft id' })
  if (!existsSync(filePath)) return res.status(404).json({ error: 'Draft not found' })

  const pending = JSON.parse(readFileSync(filePath, 'utf8'))
  if (pending.status === 'sent') return res.status(409).json({ error: 'Already sent', sent_at: pending.sent_at })

  try {
    const result = await sendViaResend({
      from: 'Toby Anderton <toby@andertongroup.com>',
      to: pending.ownerEmail,
      subject: pending.draft.subject,
      html: pending.draft.html,
      text: pending.draft.text,
    })

    pending.status = 'sent'
    pending.sent_at = new Date().toISOString()
    pending.resend_result = result
    writeFileSync(filePath, JSON.stringify(pending, null, 2), 'utf8')

    res.json({ ok: true, sent_to: pending.ownerEmail, subject: pending.draft.subject, sent_at: pending.sent_at })
  } catch(e) {
    res.status(500).json({ ok: false, error: e.message })
  }
})

// GET /demo/pending — list unsent drafts
app.get('/demo/pending', requireInternalAuth, (req, res) => {
  try {
    mkdirSync(OUTREACH_DIR, { recursive: true })
    const files = readdirSync(OUTREACH_DIR).filter(f => f.endsWith('.json'))
    const drafts = files.map(f => {
      try { return JSON.parse(readFileSync(join(OUTREACH_DIR, f), 'utf8')) } catch { return null }
    }).filter(Boolean).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    res.json({ ok: true, drafts })
  } catch(e) {
    res.status(500).json({ ok: false, error: e.message })
  }
})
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
