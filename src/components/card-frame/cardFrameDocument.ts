/* The HTML document a card is rendered into. Cards run in a sandboxed iframe (scripts allowed,
opaque origin), because card templates can carry their own JavaScript — shared Anki decks often
do — and that script must not be able to reach this app's Firebase session.

A small bridge script inside the frame handles what the card needs from the app: audio and TTS
playback, the type-in-the-answer box, forwarding key presses (so shortcuts work while the card has
focus), and an in-memory sessionStorage/localStorage. The real storage APIs throw inside an
opaque-origin frame; custom templates commonly use sessionStorage to carry a choice made on the
front over to the back, so the shim keeps one store per review session and hands it to each side. */

export type CardFrameAvItem =
    | { kind: "sound"; file: string; key: string }
    | { kind: "tts"; key: string; language: string; speed: number; text: string };

export type CardFrameStores = {
    local: Record<string, string>;
    session: Record<string, string>;
};

const BASE_CSS = `
html { height: 100%; }
body { margin: 0; padding: 24px 16px 40px; overflow-wrap: break-word; font-family: arial, "Noto Sans KR", "Malgun Gothic", sans-serif; }
body.nightMode { background: #101010; color: #f5f5f5; }
body.nightMode .card { background-color: transparent !important; color: inherit; }
img { max-width: 100%; height: auto; }
hr#answer { margin: 16px 0; border: none; border-top: 1px solid currentColor; opacity: 0.35; }
.replay-button { display: inline-flex; vertical-align: middle; cursor: pointer; border: none; background: none; padding: 2px; }
.replay-button svg { width: 32px; height: 32px; }
.replay-button svg circle { fill: #3a3a3a; stroke: #6b6b6b; }
.replay-button svg path { fill: #f5f5f5; }
#typeans { width: 100%; box-sizing: border-box; font: inherit; font-size: 1em; padding: 6px 8px; border: 1px solid #6b6b6b; border-radius: 6px; background: inherit; color: inherit; }
code#typeans { display: block; text-align: center; font-family: ui-monospace, Consolas, monospace; border: none; white-space: pre-wrap; }
.typeGood { background: #86efac; color: #052e16; }
.typeBad { background: #fca5a5; color: #450a0a; }
.typeMissed { background: #d4d4d4; color: #262626; }
.cloze { font-weight: bold; color: lightblue; }
.anki-template-error { color: #f87171; font-size: 0.9em; }
`;

const PLAY_ICON = '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="29" stroke-width="2"/><path d="M26 19v26l20-13z"/></svg>';

/* Replaces [sound:…] and [anki:tts …]…[/anki:tts] with play buttons and returns the play list.
Audio that reached the answer through {{FrontSide}} (re-tagged "-q" by the renderer) gets key
prefix "Q", so the answer autoplays only its own audio ("a") while replay can include both. */
export function extractAvTags(html: string, sideKey: "q" | "a"): { html: string; items: CardFrameAvItem[] } {
    const items: CardFrameAvItem[] = [];
    const button = (key: string, label: string) =>
        `<button class="replay-button" data-av="${key}" aria-label="${label}">${PLAY_ICON}</button>`;

    let output = html.replace(/\[sound(-q)?:([^\]]+)\]/g, (_match, fromQuestion: string | undefined, file: string) => {
        const key = `${fromQuestion ? "Q" : sideKey}${items.length}`;

        items.push({ file, key, kind: "sound" });

        return button(key, "Play");
    });

    output = output.replace(
        /\[anki:tts(-q)?([^\]]*)\]([\s\S]*?)\[\/anki:tts(?:-q)?\]/g,
        (_match, fromQuestion: string | undefined, attributes: string, text: string) => {
            const key = `${fromQuestion ? "Q" : sideKey}${items.length}`;
            const language = (attributes.match(/lang=([^\s\]]+)/) ?? [])[1] ?? "";
            const speed = Number((attributes.match(/speed=([\d.]+)/) ?? [])[1] ?? 1);

            items.push({ key, kind: "tts", language, speed, text });

            return button(key, "Speak");
        }
    );

    return { html: output, items };
}

const STORAGE_SHIM = String.raw`
(function () {
  function makeStore(kind, initial) {
    var data = Object.assign({}, initial || {});
    function sync() { parent.postMessage({ type: "cardFrame:storage", kind: kind, data: data }, "*"); }
    var api = {
      getItem: function (k) { k = String(k); return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
      setItem: function (k, v) { data[String(k)] = String(v); sync(); },
      removeItem: function (k) { delete data[String(k)]; sync(); },
      clear: function () { data = {}; sync(); },
      key: function (i) { var keys = Object.keys(data); return i < keys.length ? keys[i] : null; },
      get length() { return Object.keys(data).length; }
    };
    return new Proxy(api, {
      get: function (t, p) { return p in t ? t[p] : t.getItem(p); },
      set: function (t, p, v) { t.setItem(p, v); return true; },
      deleteProperty: function (t, p) { t.removeItem(p); return true; }
    });
  }
  try { Object.defineProperty(window, "sessionStorage", { value: makeStore("session", window.__CARD_STORES.session), configurable: true }); } catch (e) {}
  try { Object.defineProperty(window, "localStorage", { value: makeStore("local", window.__CARD_STORES.local), configurable: true }); } catch (e) {}
})();
`;

const BRIDGE = String.raw`
(function () {
  var AV = window.__CARD_AV || [];
  var audio = null;
  var queue = [];
  function stop() {
    queue = [];
    if (audio) { audio.pause(); audio = null; }
    if (window.speechSynthesis) speechSynthesis.cancel();
  }
  function play(item, done) {
    if (!item) { if (done) done(); return; }
    if (item.kind === "sound") {
      audio = new Audio(encodeURI(item.file).replace(/#/g, "%23"));
      audio.onended = function () { if (done) done(); };
      audio.onerror = function () { if (done) done(); };
      audio.play().catch(function () { if (done) done(); });
    } else if (window.speechSynthesis) {
      var u = new SpeechSynthesisUtterance(item.text.replace(/<[^>]*>/g, ""));
      if (item.language) u.lang = item.language.replace("_", "-");
      u.rate = item.speed || 1;
      u.onend = function () { if (done) done(); };
      u.onerror = function () { if (done) done(); };
      speechSynthesis.speak(u);
    } else if (done) done();
  }
  function playAll(list) {
    stop();
    queue = list.slice();
    (function next() { var it = queue.shift(); if (it) play(it, next); })();
  }
  document.addEventListener("click", function (e) {
    var button = e.target.closest ? e.target.closest("[data-av]") : null;
    if (!button) return;
    e.preventDefault();
    var key = button.getAttribute("data-av");
    var item = AV.filter(function (x) { return x.key === key; })[0];
    if (item) { stop(); play(item); }
  });
  window.addEventListener("message", function (e) {
    var d = e.data || {};
    if (d.type === "cardFrame:getTyped") {
      var input = document.getElementById("typeans");
      parent.postMessage({ type: "cardFrame:typed", value: input && "value" in input ? input.value : null }, "*");
    } else if (d.type === "cardFrame:replay") {
      playAll(AV.filter(function (x) { return d.sides.indexOf(x.key.charAt(0)) >= 0; }));
    } else if (d.type === "cardFrame:stopAudio") {
      stop();
    } else if (d.type === "cardFrame:focusType") {
      var box = document.getElementById("typeans");
      if (box && box.focus) box.focus();
    }
  });
  document.addEventListener("keydown", function (e) {
    var t = e.target;
    if (t && t.id === "typeans" && t.tagName === "INPUT") {
      if (e.key === "Enter") { e.preventDefault(); parent.postMessage({ type: "cardFrame:typeEnter" }, "*"); }
      return;
    }
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if (e.key === " ") e.preventDefault();
    parent.postMessage({ type: "cardFrame:key", key: e.key, ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey, alt: e.altKey }, "*");
  });
  window.addEventListener("load", function () {
    var sides = window.__CARD_AUTOPLAY || [];
    if (sides.length) playAll(AV.filter(function (x) { return sides.indexOf(x.key.charAt(0)) >= 0; }));
  });
})();
`;

function toScriptJson(value: unknown): string {
    return JSON.stringify(value).replace(/</g, "\\u003c");
}

/* [latex]…[/latex] and [$]…[/$] become MathJax delimiters; MathJax itself is not bundled yet,
so these show as source until it is. */
function convertLatex(html: string): string {
    return html
        .replace(/\[latex\]([\s\S]*?)\[\/latex\]/gi, (_match, text: string) => `\\[${text.replace(/<br\s*\/?>/gi, " ")}\\]`)
        .replace(/\[\$\$\]([\s\S]*?)\[\/\$\$\]/g, (_match, text: string) => `\\[${text}\\]`)
        .replace(/\[\$\]([\s\S]*?)\[\/\$\]/g, (_match, text: string) => `\\(${text}\\)`);
}

export function buildCardFrameDocument(input: {
    autoplaySides: Array<"q" | "a">;
    avItems: CardFrameAvItem[];
    css: string;
    html: string;
    stores: CardFrameStores;
}): string {
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>${BASE_CSS}</style><style>${input.css}</style>
<script>window.__CARD_AV = ${toScriptJson(input.avItems)}; window.__CARD_AUTOPLAY = ${toScriptJson(input.autoplaySides)}; window.__CARD_STORES = ${toScriptJson(input.stores)};</script>
<script>${STORAGE_SHIM}</script><script>${BRIDGE}</script>
</head><body class="card nightMode night_mode"><div id="qa">${convertLatex(input.html)}</div></body></html>`;
}

export const TYPE_ANSWER_INPUT =
    '<input type="text" id="typeans" autocomplete="off" autocapitalize="off" spellcheck="false">';

/* Both sides of a card, ready for the frame: type placeholders replaced (the question gets the
input box, the answer gets the comparison) and audio tags turned into buttons. */
export function prepareCardSides(
    question: string,
    answer: string,
    typeAnswerComparison: string | null
): { answerHtml: string; avItems: CardFrameAvItem[]; questionHtml: string } {
    const questionSide = extractAvTags(question.replace(/\[\[type:[^\]]+\]\]/g, TYPE_ANSWER_INPUT), "q");
    const answerSide = extractAvTags(answer.replace(/\[\[type:[^\]]+\]\]/g, typeAnswerComparison ?? ""), "a");

    return {
        answerHtml: answerSide.html,
        avItems: [...questionSide.items, ...answerSide.items],
        questionHtml: questionSide.html,
    };
}
