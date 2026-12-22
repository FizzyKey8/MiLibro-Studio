import type { AiAutocompleteConfig } from '@shared/types'

export async function requestAiCompletion(
  config: AiAutocompleteConfig | undefined,
  payload: { contextBefore: string; bookTitle: string; language: string }
): Promise<{ suggestion: string; error?: string }> {
  if (!config || config.provider === 'none') {
    return { suggestion: '' }
  }
  const model = config.model.trim()
  if (!model) {
    return { suggestion: '', error: 'Missing AI model name' }
  }

  const context = payload.contextBefore.slice(-1200).trimEnd()
  if (!context) {
    return { suggestion: '' }
  }

  const isEn = payload.language === 'en'
  const systemPrompt = isEn
    ? `You are a literary co-writer for the book "${payload.bookTitle}". Continue the user's text naturally in the exact same style, tense, and voice. Output ONLY 1 or 2 short sentences of direct continuation. Do not repeat any of the provided text, do not wrap in quotes, and do not add explanations.`
    : `Eres un coautor literario para el libro "${payload.bookTitle}". Continúa el texto del autor de forma natural con el mismo estilo, tiempo verbal y tono. Devuelve ÚNICAMENTE 1 o 2 frases breves de continuación directa. No repitas el texto dado, no uses comillas envolventes ni agregues explicaciones.`

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 12000)

  try {
    let rawText = ''

    if (config.provider === 'ollama') {
      const base = (config.baseUrl || 'http://localhost:11434').replace(/\/$/, '')
      const res = await fetch(`${base}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          system: systemPrompt,
          prompt: context,
          stream: false,
          options: { num_predict: 80, temperature: 0.7 }
        })
      })
      if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`)
      const data = (await res.json()) as { response?: string }
      rawText = data.response ?? ''
    } else if (config.provider === 'openai') {
      const base = (config.baseUrl || 'https://api.openai.com/v1').replace(/\/$/, '')
      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey.trim()}` } : {})
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: context }
          ],
          max_tokens: 90,
          temperature: 0.7
        })
      })
      if (!res.ok) throw new Error(`OpenAI API HTTP ${res.status}`)
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>
      }
      rawText = data.choices?.[0]?.message?.content ?? ''
    } else if (config.provider === 'gemini') {
      const key = config.apiKey.trim()
      if (!key) return { suggestion: '', error: 'Missing Gemini API key' }
      const effectiveModel = model === 'gemini-2.5-flash' ? 'gemini-3.5-flash-lite' : model
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(effectiveModel)}:generateContent?key=${encodeURIComponent(key)}`
      const generationConfig: Record<string, unknown> = {
        maxOutputTokens: 160,
        temperature: 0.7
      }
      if (effectiveModel.includes('2.5')) {
        generationConfig.thinkingConfig = { thinkingBudget: 0 }
      }
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: context }] }],
          generationConfig
        })
      })
      const data = (await res.json()) as {
        error?: { message?: string }
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
      }
      if (!res.ok) {
        throw new Error(data.error?.message || `Gemini API HTTP ${res.status}`)
      }
      const parts = data.candidates?.[0]?.content?.parts ?? []
      rawText = parts.map((p) => p.text ?? '').join('')
    }

    let cleaned = rawText.replace(/^["'«“]+|["'»”]+$/g, '').replace(/\r?\n+/g, ' ').trim()
    if (!cleaned) return { suggestion: '' }

    // Add leading space if context didn't end with space and continuation starts with a word character
    const needsLeadingSpace =
      payload.contextBefore.length > 0 &&
      !/\s$/.test(payload.contextBefore) &&
      /^[A-Za-zÁÉÍÓÚÑáéíóúñ0-9¿¡]/.test(cleaned)

    if (needsLeadingSpace) {
      cleaned = ` ${cleaned}`
    }

    return { suggestion: cleaned }
  } catch (err) {
    return {
      suggestion: '',
      error: err instanceof Error ? err.message : String(err)
    }
  } finally {
    clearTimeout(timeout)
  }
}
