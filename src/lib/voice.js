export function hasSpeech(){ return 'speechSynthesis' in window }
export function speak(text, lang='hi-IN'){
  try { const u = new SpeechSynthesisUtterance(text); u.lang = lang; window.speechSynthesis.speak(u) } catch {}
}
export function getRecognizer(lang='hi-IN'){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition
  if(!SR) return null
  const r = new SR(); r.lang = lang; return r
}