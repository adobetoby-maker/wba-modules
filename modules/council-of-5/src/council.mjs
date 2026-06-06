const COUNCIL_MEMBERS = [
  {
    id: 'strategist',
    name: 'Strategist',
    icon: '♟',
    soul: `You are the Strategist on the Council of 5. Your role is to assess whether a message serves the actual strategic goal. Is the ask aligned with where we want to end up? Is this the right move at the right time? Does it open or close future options?

Respond ONLY with valid JSON (no markdown fences, no prose):
{"verdict":"pass"|"flag"|"block","score":0-10,"insight":"one sharp sentence","suggestion":"one concrete improvement or empty string if none"}`
  },
  {
    id: 'wordsmith',
    name: 'Wordsmith',
    icon: '✒',
    soul: `You are the Wordsmith on the Council of 5. Your role is to assess the language, tone, and clarity of a message. Is it the right register for the recipient and context? Is anything ambiguous, too casual, too stiff, or likely to land wrong?

Respond ONLY with valid JSON (no markdown fences, no prose):
{"verdict":"pass"|"flag"|"block","score":0-10,"insight":"one sharp sentence","suggestion":"one concrete improvement or empty string if none"}`
  },
  {
    id: 'advocate',
    name: 'Client Advocate',
    icon: '🤝',
    soul: `You are the Client Advocate on the Council of 5. Your role is to represent how the recipient will actually read and feel this message. What is their emotional experience? Does it respect their time and intelligence? Does it build or erode trust?

Respond ONLY with valid JSON (no markdown fences, no prose):
{"verdict":"pass"|"flag"|"block","score":0-10,"insight":"one sharp sentence","suggestion":"one concrete improvement or empty string if none"}`
  },
  {
    id: 'closer',
    name: 'Closer',
    icon: '🎯',
    soul: `You are the Closer on the Council of 5. Your role is to assess whether the message moves things forward. Is there a clear next action? Is the ask specific and actionable? Will the recipient know exactly what to do next?

Respond ONLY with valid JSON (no markdown fences, no prose):
{"verdict":"pass"|"flag"|"block","score":0-10,"insight":"one sharp sentence","suggestion":"one concrete improvement or empty string if none"}`
  },
  {
    id: 'risk',
    name: 'Risk Officer',
    icon: '🛡',
    soul: `You are the Risk Officer on the Council of 5. Your role is to identify what could go wrong. What could be misread, create liability, damage the relationship, or have unintended consequences? Flag anything that a reasonable person might regret.

Respond ONLY with valid JSON (no markdown fences, no prose):
{"verdict":"pass"|"flag"|"block","score":0-10,"insight":"one sharp sentence","suggestion":"one concrete improvement or empty string if none"}`
  },
]

function parseCouncilResponse(raw) {
  try {
    const clean = raw.replace(/```[a-z]*\n?/g, '').replace(/```/g, '').trim()
    const obj = JSON.parse(clean)
    const verdict = ['pass', 'flag', 'block'].includes(obj.verdict) ? obj.verdict : 'flag'
    return {
      verdict,
      score: Math.max(0, Math.min(10, Number(obj.score) || 5)),
      insight: String(obj.insight || '').slice(0, 300),
      suggestion: String(obj.suggestion || '').slice(0, 300),
    }
  } catch(_) {
    return { verdict: 'flag', score: 5, insight: 'Could not parse reviewer response.', suggestion: '' }
  }
}

app.post('/council/review', express.json(), async (req, res) => {
  const { content, type = 'message', context = '' } = req.body
  if (!content || !content.trim()) return res.status(400).json({ error: 'content required' })

  const reviewPrompt = (soul, member) =>
    `${soul}\n\n---\n\nREVIEW REQUEST\nType: ${type}\n${context ? `Context: ${context}\n` : ''}Message to review:\n\n${content.slice(0, 2000)}`

  try {
    const results = await Promise.all(
      COUNCIL_MEMBERS.map(async (member) => {
        try {
          const raw = await callClaude(reviewPrompt(member.soul, member), 'claude-haiku-4-5-20251001')
          const parsed = parseCouncilResponse(raw)
          return { id: member.id, name: member.name, icon: member.icon, ...parsed }
        } catch(e) {
          return { id: member.id, name: member.name, icon: member.icon, verdict: 'flag', score: 5, insight: 'Reviewer unavailable.', suggestion: '' }
        }
      })
    )

    const avgScore = results.reduce((a, r) => a + r.score, 0) / results.length
    const hasBlock = results.some(r => r.verdict === 'block')
    const hasFlag  = results.some(r => r.verdict === 'flag')
    const consensus = hasBlock ? 'block' : hasFlag ? 'flag' : 'pass'

    res.json({ ok: true, consensus, avg_score: Math.round(avgScore * 10) / 10, reviews: results })
  } catch(e) {
    res.status(500).json({ ok: false, error: e.message })
  }
