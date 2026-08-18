# LEARN.md — every idea in this repo, from zero

You don't need to read this in one sitting. Read a section when you hit it.

---

## 1. A Chrome extension is just a folder

That's the whole secret. There's no compiler, no build step, no framework. It's a folder with some HTML, CSS and JavaScript files, plus one file called `manifest.json` that tells Chrome what's what.

You point Chrome at the folder ("Load unpacked") and it runs. Change a file, hit reload, see the change. That's the entire loop.

---

## 2. `manifest.json`, line by line

This is the extension's ID card. Chrome reads it first.

```json
"manifest_version": 3
```
Which rulebook to use. V3 is current. V2 is dead — ignore any tutorial using it.

```json
"content_scripts": [
  {
    "matches": ["https://web.whatsapp.com/*"],
    "js": ["content.js"],
    "css": ["content.css"],
    "run_at": "document_idle"
  }
]
```

Read it as a sentence: *"On any page whose URL matches `https://web.whatsapp.com/*`, inject `content.js` and `content.css`, and do it once the page has finished loading."*

- `matches` is a **security boundary**, not a convenience. Your code physically cannot run on other sites. If you put `"<all_urls>"` here your extension can read every page the user visits — don't, unless you truly need it.
- `run_at: document_idle` means "wait until the page settles." If you use `document_start` your code runs before WhatsApp exists and finds nothing.

```json
"permissions": ["storage"]
```
Extra powers you're requesting. Every one you add is shown to the user at install time and makes them trust you less. Ask for the minimum.

```json
"action": { "default_popup": "popup.html" }
```
The panel that opens when someone clicks your icon in the toolbar.

---

## 3. The three places extension code can live

This trips up every beginner, so:

| | Where it runs | Can it see the page? | Can it use `chrome.*` APIs? |
|---|---|---|---|
| **Content script** (`content.js`) | Inside the web page | ✅ Yes | Only a few |
| **Popup** (`popup.html/js`) | In its own little window | ❌ No | ✅ Yes |
| **Background / service worker** | Invisible, in the background | ❌ No | ✅ Yes |

Our whole feature lives in the content script, because our whole feature is "change what's on the WhatsApp page." The popup is decoration for now.

They can't call each other's functions directly — they talk by **sending messages**. You don't need that yet, which is why this repo doesn't have it.

---

## 4. The DOM, and what `querySelector` actually does

The page you see is a tree of nested boxes. The browser calls that tree the **DOM**. JavaScript can read it and change it, and the screen updates instantly.

```js
document.querySelector('audio')      // first <audio> on the page, or null
document.querySelectorAll('audio')   // ALL of them, as a list
```

The string you pass is a **CSS selector** — the same syntax as a stylesheet:

| Selector | Means |
|---|---|
| `audio` | any `<audio>` tag |
| `.message-in` | any element with `class="message-in"` |
| `#msgs` | the element with `id="msgs"` |
| `div[data-id]` | any `<div>` that has a `data-id` attribute |
| `button[aria-label*="Play" i]` | a button whose aria-label *contains* "Play", case-insensitive |

Two more that this repo leans on:

```js
node.closest('div.message-in')   // walk UP the tree until you find a match
bubble.appendChild(btn)          // stick a new element inside another
```

`closest()` is the important one. We find the little `<audio>` tag, then climb up to the whole message bubble, because that's where our button belongs.

---

## 5. Why WhatsApp is genuinely hard to hook into

This is the part tutorials skip.

**The class names are garbage on purpose.** WhatsApp Web is built with React and its CSS classes look like `_ak8j x1n2onr6`. They change with every deploy. If you write `document.querySelector('._ak8j')` your extension breaks next Tuesday.

So we match on things that change less often: the `<audio>` tag, and `aria-label` attributes (which exist for screen readers and therefore stay meaningful). It still breaks sometimes — that's why all the selectors are in one array at the top of `content.js`:

```js
const VOICE_NOTE_SELECTORS = [ ... ];
```

When it breaks, you fix one array. That's deliberate design: **isolate the fragile part**.

**Messages appear and vanish constantly.** You scroll, switch chats, get a new message — the DOM changes under you. Running your scan once on page load finds nothing useful. Hence:

---

## 6. `MutationObserver` — "call me when the page changes"

```js
new MutationObserver(() => {
  clearTimeout(timer);
  timer = setTimeout(scan, 300);
}).observe(document.body, { childList: true, subtree: true });
```

- `observe(document.body, {childList: true, subtree: true})` — *watch the whole page for elements being added or removed.*
- The `clearTimeout` / `setTimeout` pair is called **debouncing**. WhatsApp might fire 200 mutations in one second. Without debouncing you'd run `scan()` 200 times. With it, you run once, 300ms after things go quiet.

Debouncing is one of those tricks you'll use forever. Learn it here.

**The guard that matters:**

```js
if (bubble.dataset.ttrDone) return;
bubble.dataset.ttrDone = '1';
```

`scan()` runs over and over. Without this line you'd add a new button every single time and end up with forty of them. `dataset.ttrDone` writes an invisible `data-ttr-done="1"` attribute onto the element as a "already handled" sticker.

---

## 7. `async` / `await` in one minute

Some things take time: network requests, timers, reading a file. JavaScript doesn't sit and wait — it moves on and comes back later. A **Promise** is a placeholder for "a value that isn't here yet."

```js
const res  = await fetch(url);   // pause here until the server replies
const data = await res.json();   // pause here until the body is parsed
```

`await` means "pause this function until that's done." You can only use it inside a function marked `async`. That's the whole rule.

`try / catch` is how you handle it going wrong:

```js
try {
  const text = await realTranscribe(bubble);
} catch (err) {
  // network died, bad key, whatever — handle it instead of crashing
}
```

Our `sleep()` helper in the demo is a Promise you build by hand:

```js
const sleep = ms => new Promise(r => setTimeout(r, ms));
await sleep(500);   // now you can "pause" anywhere
```

---

## 8. Blobs, and how you get audio out of a page

A **Blob** is a chunk of raw binary data — an image, a video, an audio clip.

When WhatsApp plays a voice note it decrypts the audio into memory and points the `<audio>` tag at a `blob:` URL:

```
blob:https://web.whatsapp.com/8f2c...
```

That URL only exists inside this tab, in this session. But `fetch()` can read it like any other URL:

```js
const blob = await (await fetch(audio.src)).blob();
```

Then `FormData` packages it as a file upload:

```js
const form = new FormData();
form.append('file', blob, 'voice.ogg');
```

**The catch, and it's a real one:** WhatsApp only creates that `<audio>` element *after you press play*. The audio arrives end-to-end encrypted and is only decrypted on demand. So the honest flow today is "press play, then transcribe" — which is worse than what the demo shows.

That gap between the mockup and reality is exactly the argument for WhatsApp building this themselves: **they're the only ones who can do it properly, because only they have the audio before it's played.** Say that in your tweet. It's the strongest point you have.

---

## 9. Making it real

Flip `DEMO_MODE` to `false` in `content.js` and add a key:

```js
DEMO_MODE: false,
OPENAI_API_KEY: 'sk-...'
```

Then: play a voice note once, click **Tap to Read**.

Costs about **$0.006 per minute** of audio (~₹0.50 for a 1-minute note). Whisper handles Hindi, Tamil, Bengali and ~90 other languages, and can translate to English in the same call.

### 🔴 Do not commit your API key

If you push `sk-...` to a public GitHub repo, bots will find it within minutes and drain your account. This is not a hypothetical — there are scrapers running full time.

For a demo, safest is: keep `DEMO_MODE: true` in the committed code, and only flip it locally without committing. `.gitignore` in this repo already ignores `extension/secrets.js` if you'd rather split it out.

Real apps put the key on a small server you control, and the extension calls *your* server. Anything shipped to a browser is readable by the user — there is no way to hide a key in frontend code.

---

## 10. What to learn next, in order

1. **Chrome DevTools** — `Ctrl+Shift+J` for the console, and the Elements tab to inspect what WhatsApp's HTML actually looks like. This is 80% of the job.
2. **`chrome.storage`** — so settings survive a reload. Natural next feature: make the auto-transcribe toggle real.
3. **Message passing** — `chrome.runtime.sendMessage`, so the popup can talk to the content script.
4. **Publishing** — the Chrome Web Store costs a one-time $5 and takes a few days to review.

---

## Things worth knowing before you post this

- Call it a **concept** or **proof of concept**. It's honest, and it deflects "this doesn't actually work" replies. The demo file already has a small disclaimer on it.
- Don't use WhatsApp's logo or wordmark in a way that suggests they made it or endorsed it.
- Automating WhatsApp Web is against their Terms of Service. Nobody gets sued for a personal demo, but don't sell it or run it at scale.
- The accessibility angle is the one that travels furthest: **deaf and hard-of-hearing people currently cannot receive voice notes at all.** That's not a convenience feature, that's a gap.
