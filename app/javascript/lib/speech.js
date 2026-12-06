// Says a word aloud with the device's own Ukrainian voice. Devices without one
// stay silent: Android and Edge usually have it, Chrome on Windows often doesn't.
//
// Browsers load their voices late, so call primeVoices() when a game starts.
let voice = null

function findVoice() {
  voice ||= window.speechSynthesis.getVoices().find((candidate) => candidate.lang.toLowerCase().startsWith("uk")) ?? null
}

export function primeVoices() {
  if (!("speechSynthesis" in window)) return

  findVoice()
  window.speechSynthesis.addEventListener("voiceschanged", findVoice, { once: true })
}

// Give it lower case: a word in capitals may be spelled out letter by letter.
export function speak(text) {
  if (!("speechSynthesis" in window)) return
  findVoice()
  if (!voice) return

  const utterance = new SpeechSynthesisUtterance(text)
  utterance.voice = voice
  utterance.lang = voice.lang
  utterance.rate = 0.8
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(utterance)
}

export function hush() {
  if ("speechSynthesis" in window) window.speechSynthesis.cancel()
}
