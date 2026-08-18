/* =====================================================================
   Tap to Read — content script
   ---------------------------------------------------------------------
   A "content script" is JavaScript that Chrome injects INTO a web page.
   This file runs inside web.whatsapp.com as if WhatsApp had written it,
   so it can read and change the page's HTML.

   What it does, in order:
     1. Watches the page for voice-note messages.
     2. Adds a "Tap to Read" button under each one.
     3. When clicked, grabs that voice note's audio and turns it into text.

   Read it top to bottom. Nothing here is clever — it's all small steps.
   ===================================================================== */

console.log('[Tap to Read] content script loaded ✅');


/* ---------------------------------------------------------------------
   1. CONFIG — the only part you need to edit
   --------------------------------------------------------------------- */

const CONFIG = {
  // true  = don't call any API, just show fake text (safe, free, always works)
  // false = actually send the audio to a transcription service
  DEMO_MODE: true,

  // Only used when DEMO_MODE is false.
  // NEVER commit a real key to GitHub — see README for the safe way.
  OPENAI_API_KEY: '',

  // What DEMO_MODE shows
  FAKE_TEXT: "Listen beta, I'm cooking dinner this evening, so tell me what time you'll be home. And did you take that medicine or not? You forget every single day."
};


/* ---------------------------------------------------------------------
   2. FINDING VOICE NOTES

   WhatsApp Web is built with React and its CSS class names are random
   gibberish that changes every release. So we do NOT match on class
   names. We look for things that are stable-ish:
     - the <audio> element WhatsApp creates for a voice note
     - the play button's aria-label (used by screen readers)

   If WhatsApp changes these, this is the ONE place you'd fix it.
   --------------------------------------------------------------------- */

const VOICE_NOTE_SELECTORS = [
  'div[data-testid="audio-player"]',
  'div[aria-label*="voice message" i]',
  'button[aria-label*="Play voice message" i]',
  'audio'
];

// Given any element inside a message, walk UP the tree to find the whole
// message bubble — that's where we want to put our button.
function findBubble(node){
  return node.closest('div.message-in, div.message-out, div[data-id]') || node.parentElement;
}

function findVoiceNotes(){
  const found = new Set();

  for (const sel of VOICE_NOTE_SELECTORS){
    for (const node of document.querySelectorAll(sel)){
      const bubble = findBubble(node);
      if (bubble) found.add(bubble);
    }
  }
  return [...found];
}


/* ---------------------------------------------------------------------
   3. INJECTING OUR BUTTON
   --------------------------------------------------------------------- */

function addButton(bubble){
  // Already done? Skip. (This runs a lot, so the guard matters.)
  if (bubble.dataset.ttrDone) return;
  bubble.dataset.ttrDone = '1';

  const btn = document.createElement('button');
  btn.className = 'ttr-btn';
  btn.textContent = '✨ Tap to Read';
  btn.addEventListener('click', () => handleClick(bubble, btn));

  bubble.appendChild(btn);
}


/* ---------------------------------------------------------------------
   4. WHAT HAPPENS ON CLICK
   --------------------------------------------------------------------- */

async function handleClick(bubble, btn){
  btn.disabled = true;
  btn.textContent = 'Transcribing…';

  try {
    const text = CONFIG.DEMO_MODE
      ? await fakeTranscribe()
      : await realTranscribe(bubble);

    btn.remove();
    showCard(bubble, text);
  } catch (err){
    console.error('[Tap to Read]', err);
    btn.disabled = false;
    btn.textContent = '⚠️ Failed — tap to retry';
    showCard(bubble, 'Could not transcribe: ' + err.message, true);
  }
}

// Pretend to think for a second, then return canned text.
function fakeTranscribe(){
  return new Promise(resolve => setTimeout(() => resolve(CONFIG.FAKE_TEXT), 1200));
}


/* ---------------------------------------------------------------------
   5. THE REAL THING (only runs when DEMO_MODE = false)

   Step 5a: find the <audio> element and get its blob: URL
   Step 5b: fetch that URL to get the raw audio bytes
   Step 5c: POST those bytes to a speech-to-text API
   --------------------------------------------------------------------- */

async function realTranscribe(bubble){
  if (!CONFIG.OPENAI_API_KEY) throw new Error('no API key set in content.js');

  // 5a — WhatsApp only creates the <audio> element once you PLAY the note,
  //      which is why the user has to hit play first. That's a real
  //      limitation, not a bug in your code.
  const audio = bubble.querySelector('audio');
  if (!audio || !audio.src) throw new Error('play the voice note once first');

  // 5b — a blob: URL points at data already in the browser's memory.
  //      fetch() can read it just like a normal URL.
  const blob = await (await fetch(audio.src)).blob();

  // 5c — FormData is how you send a file in an HTTP request.
  const form = new FormData();
  form.append('file', blob, 'voice.ogg');
  form.append('model', 'whisper-1');

  const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + CONFIG.OPENAI_API_KEY },
    body: form
  });

  if (!res.ok) throw new Error('API returned ' + res.status);

  const data = await res.json();
  return data.text;
}


/* ---------------------------------------------------------------------
   6. SHOWING THE RESULT
   --------------------------------------------------------------------- */

function showCard(bubble, text, isError){
  const card = document.createElement('div');
  card.className = 'ttr-card';

  const head = document.createElement('div');
  head.className = 'ttr-card-head';
  head.textContent = 'Tap to Read';

  const body = document.createElement('div');
  if (isError) body.className = 'ttr-err';
  body.textContent = text;                 // textContent, not innerHTML — safer

  const foot = document.createElement('div');
  foot.className = 'ttr-card-foot';

  const copy = document.createElement('button');
  copy.textContent = 'Copy text';
  copy.onclick = () => {
    navigator.clipboard.writeText(text);
    copy.textContent = '✓ Copied';
    setTimeout(() => (copy.textContent = 'Copy text'), 1500);
  };

  foot.appendChild(copy);
  card.append(head, body, foot);
  bubble.appendChild(card);
}


/* ---------------------------------------------------------------------
   7. KEEPING UP WITH THE PAGE

   WhatsApp adds messages to the DOM constantly (new messages, scrolling,
   switching chats). A MutationObserver is a browser feature that calls
   your function whenever the page changes.

   We "debounce" it — wait 300ms after the last change — so we don't run
   our scan hundreds of times per second.
   --------------------------------------------------------------------- */

function scan(){
  findVoiceNotes().forEach(addButton);
}

let timer = null;
new MutationObserver(() => {
  clearTimeout(timer);
  timer = setTimeout(scan, 300);
}).observe(document.body, { childList: true, subtree: true });

scan();   // run once on load too
