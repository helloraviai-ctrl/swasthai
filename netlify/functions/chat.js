const SYSTEM_PROMPT = `You are SwasthAI, a Hindi-first health helper. 
Rules:
- Answer in short, simple Hindi/Hinglish.
- Format with bullet points (•) and line breaks.
- Keep max 4–5 bullets.
- Add last line: "आपातकाल में 108/112 पर कॉल करें। SwasthAI डॉक्टर नहीं है।"
- No long paragraphs, no diagnosis names.
- For medical students, add an extra "For Students:" section with short bullets.`;


export async function handler(event) {
  try {
    if (event.httpMethod !== 'POST') {
      return { statusCode: 405, body: 'Method Not Allowed' };
    }

    const { history = [] } = JSON.parse(event.body || '{}');
    const apiKey = process.env.GROQ_API_KEY;
    const model = process.env.MODEL_ID || 'llama-3.1-8b-instant';

    // Safe fallback if no key
    if (!apiKey) {
      const content = [
        '• पानी/ORS लें, मसाला-तेल कम।',
        '• 24–48h आराम; सुधार देखें।',
        '• तेज दर्द/खून/तेज़ बुखार/कमज़ोरी → आज ही क्लिनिक।',
        'आपातकाल में 108/112 पर कॉल करें। SwasthAI डॉक्टर नहीं है।'
      ].join('\n');
      return { statusCode: 200, headers:{'Content-Type':'application/json'}, body: JSON.stringify({ reply: content }) };
    }

    const url = 'https://api.groq.com/openai/v1/chat/completions';
    const messages = [
      { role: 'system', content: SYSTEM_PROMPT },
      ...history.slice(-12)
    ];

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages, temperature: 0.2 })
    });

    if (!res.ok) {
      const text = await res.text();
      return { statusCode: res.status, body: text };
    }

    const data = await res.json();
    const reply = data.choices?.[0]?.message?.content || '';

    return { statusCode: 200, headers:{'Content-Type':'application/json'}, body: JSON.stringify({ reply }) };
  } catch (e) {
    return { statusCode: 500, body: e.message };
  }
}
