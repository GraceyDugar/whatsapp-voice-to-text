# Tap to Read

**WhatsApp voice notes, as text you can read.**

You're in a meeting. Your mum sends a 1:23 voice note. You can't play it, you can't reply, and you can't tell if it's "what time will you be home" or something urgent.

Tap to Read turns that voice note into text, right inside the chat.

![demo](docs/screenshot.png)



---
## What's in this repo

```
whatsapp-tap-to-read/
├── demo/
│   └── index.html       ← the concept demo. Open it in a browser. No install.
├── extension/           ← the actual Chrome extension
│   ├── manifest.json    ← tells Chrome what the extension is and does
│   ├── content.js       ← the code that runs inside WhatsApp Web
│   ├── content.css      ← styles for the button and the text card
│   ├── popup.html/js    ← the little panel when you click the toolbar icon
│   └── icons/
├── LEARN.md             ← every concept in this repo, explained from zero
└── README.md
```

---

## 1. Run the demo (10 seconds)

Double-click `demo/index.html`. That's it — it opens in your browser.

Try this order, it's the good demo:

1. Click **Tap to Read** under the voice note → watch the text appear
2. Click **▶ play** → the words highlight in time with the audio
3. Click **हिन्दी → English** → it flips language
4. Flip **Auto-transcribe** to **ON** (top right)
5. Click **+ New voice note arrives** → it transcribes itself before you touch it

That step 5 is the money shot for a screen recording.

---

## 2. Install the extension (2 minutes)

1. Open Chrome → type `chrome://extensions` in the address bar
2. Turn on **Developer mode** (toggle, top right)
3. Click **Load unpacked**
4. Select the `extension` folder from this repo
5. Open [web.whatsapp.com](https://web.whatsapp.com) and reload the page

Open the browser console (`Ctrl+Shift+J` / `Cmd+Option+J`). You should see:

```
[Tap to Read] content script loaded ✅
```

If you see that, the extension is running. A **✨ Tap to Read** button should appear under voice notes.

> It ships in **demo mode** — it shows placeholder text instead of calling any API, so it costs nothing and always works. To wire up real transcription, see `LEARN.md` § "Making it real".

---

## Honest status

| Piece | State |
|---|---|
| Concept demo | ✅ Works perfectly |
| Extension loads on WhatsApp Web | ✅ Works |
| Button injection | ⚠️ Works, but WhatsApp's HTML changes often — selectors may need updating |
| Real transcription | 🔌 Wired up, needs an API key, and you must press play once first |

This is a **proof of concept**, not a product. It's not affiliated with or endorsed by WhatsApp.

---

## Why WhatsApp should just build this

- Voice notes are the default in India, Brazil, Indonesia, Nigeria — most of WhatsApp's users
- Meetings, classes, libraries, loud trains, no earphones — you can't always listen
- Deaf and hard-of-hearing users currently just... can't receive voice notes
- Telegram and Messenger already ship transcription. WhatsApp doesn't.

## License

MIT — do whatever you like with it.
