import React, { useEffect, useState } from "react";
import localforage from "localforage";
import { speak, getRecognizer, hasSpeech } from "./lib/voice.js";

const newSession = () => ({
  id: Date.now().toString(),
  title: "नयी बातचीत",
  history: [],
});

export default function App() {
  const [sessions, setSessions] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [input, setInput] = useState("");
  const [recording, setRecording] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [uploadName, setUploadName] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // load/save history
  useEffect(() => {
    (async () => {
      const saved = (await localforage.getItem("swasthai:sessions")) || [];
      if (saved.length) {
        setSessions(saved);
        setActiveId(saved[0].id);
      } else {
        const s = newSession();
        setSessions([s]);
        setActiveId(s.id);
      }
    })();
  }, []);
  useEffect(() => {
    localforage.setItem("swasthai:sessions", sessions);
  }, [sessions]);

  const active = sessions.find((s) => s.id === activeId);

  // voice
  const startRec = () => {
    const rec = getRecognizer("hi-IN");
    if (!rec) return alert("Mic not supported in this browser");
    setRecording(true);
    rec.interimResults = true;
    rec.onresult = (e) => {
      const text = Array.from(e.results).map((r) => r[0].transcript).join(" ");
      setInput(text);
    };
    rec.onend = () => setRecording(false);
    rec.start();
  };

  const newChat = () => {
    const s = newSession();
    setSessions([s, ...sessions]);
    setActiveId(s.id);
    setSidebarOpen(false);
  };

  const send = async () => {
    const text = input.trim();
    if (!text) return;

    // push user
    const userMsg = { role: "user", content: text };
    let next = sessions.map((s) =>
      s.id === activeId ? { ...s, history: [...s.history, userMsg] } : s
    );
    setSessions(next);
    setInput("");

    try {
      const res = await fetch("/.netlify/functions/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          history: next.find((s) => s.id === activeId).history,
        }),
      });
      const data = await res.json();
      const reply = data.reply || "त्रुटि। बाद में प्रयास करें।";

      next = next.map((s) =>
        s.id === activeId
          ? { ...s, history: [...s.history, { role: "assistant", content: reply }] }
          : s
      );
      setSessions(next);
      if (voiceOn && hasSpeech()) speak(reply, "hi-IN");
    } catch {
      const errMsg =
        "नेटवर्क/सर्वर त्रुटि। आपातकाल में 108/112 पर कॉल करें। SwasthAI डॉक्टर नहीं है।";
      setSessions((cur) =>
        cur.map((s) =>
          s.id === activeId
            ? { ...s, history: [...s.history, { role: "assistant", content: errMsg }] }
            : s
        )
      );
    }
  };

  // render helper: format AI text into neat lines/bullets
  const renderMessage = (text) => {
    return text
      .split(/\n+/) // split on blank lines/newlines
      .filter((l) => l.trim().length)
      .map((line, j) => {
        // normalize bullets (•, -, *)
        const pretty = line.replace(/^\s*[-*•]\s*/, "• ");
        return (
          <p key={j} className="mb-1 whitespace-pre-wrap">
            {pretty}
          </p>
        );
      });
  };

  // layout: mobile drawer + desktop sidebar
  return (
    <div className="h-full">
      {/* Top bar */}
      <header className="sticky top-0 z-30 border-b bg-[var(--card)]">
        <div className="mx-auto max-w-6xl px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              className="btn btn-ghost md:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              ☰
            </button>
            <span className="font-semibold">SwasthAI</span>
            <span className="badge">Hindi • Voice • Safe</span>
          </div>
          <div className="flex items-center gap-4">
            <label className="text-sm flex items-center gap-2">
              <input
                type="checkbox"
                className="accent-emerald-600"
                checked={voiceOn}
                onChange={(e) => setVoiceOn(e.target.checked)}
              />
              Voice
            </label>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl h-[calc(100%-56px)] grid md:grid-cols-[280px_1fr]">
        {/* Sidebar (desktop) */}
        <aside className="hidden md:flex flex-col border-r bg-[var(--card)]">
          <div className="p-3">
            <button onClick={newChat} className="btn btn-primary w-full">
              + New chat
            </button>
          </div>
          <div className="px-3 text-xs text-[var(--muted)]">History</div>
          <div className="flex-1 overflow-y-auto p-3 space-y-1">
            {sessions.map((s) => (
              <button
                key={s.id}
                onClick={() => setActiveId(s.id)}
                className={`w-full text-left px-3 py-2 rounded-lg text-sm transition ${
                  s.id === activeId
                    ? "bg-emerald-50 border border-emerald-100"
                    : "hover:bg-gray-100"
                }`}
              >
                {s.title}
              </button>
            ))}
          </div>
          <div className="p-3 text-xs text-[var(--muted)]">
            SwasthAI डॉक्टर नहीं है। आपातकाल में 108/112 पर कॉल करें।
          </div>
        </aside>

        {/* Drawer (mobile) */}
        {sidebarOpen && (
          <div className="fixed inset-0 z-40 md:hidden">
            <div
              className="absolute inset-0 bg-black/40"
              onClick={() => setSidebarOpen(false)}
            />
            <div className="absolute top-0 left-0 h-full w-72 bg-[var(--card)] border-r shadow-xl flex flex-col">
              <div className="p-3 flex items-center justify-between">
                <span className="font-semibold">History</span>
                <button
                  className="btn btn-ghost"
                  onClick={() => setSidebarOpen(false)}
                >
                  ✕
                </button>
              </div>
              <div className="px-3">
                <button onClick={newChat} className="btn btn-primary w-full">
                  + New chat
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-1">
                {sessions.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => {
                      setActiveId(s.id);
                      setSidebarOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm transition ${
                      s.id === activeId
                        ? "bg-emerald-50 border border-emerald-100"
                        : "hover:bg-gray-100"
                    }`}
                  >
                    {s.title}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Chat column */}
        <main className="flex flex-col h-full">
          {/* Upload card */}
          <div className="p-3">
            <div className="input-card">
              <div className="text-sm font-medium mb-2">Upload report / photo</div>
              <div className="flex items-center gap-3">
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => setUploadName(e.target.files?.[0]?.name || "")}
                />
                {uploadName && (
                  <div className="text-xs text-[var(--muted)]">
                    Selected: {uploadName}
                  </div>
                )}
              </div>
              <div className="text-xs text-[var(--muted)] mt-2">
                (OCR & analysis will be added next)
              </div>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-3 pb-28">
            <div className="mx-auto max-w-3xl space-y-3">
              {(active?.history || []).map((m, i) => (
                <div
                  key={i}
                  className={`msg ${m.role === "user" ? "msg-user ml-auto" : "msg-ai"}`}
                >
                  {renderMessage(m.content)}
                </div>
              ))}
            </div>
          </div>

          {/* Input docked at bottom */}
          <div className="sticky bottom-0 w-full p-3 bg-gradient-to-t from-[var(--bg)]/90 to-transparent backdrop-blur">
            <div className="mx-auto max-w-3xl input-card">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSidebarOpen(true)}
                  className="btn btn-ghost md:hidden"
                  title="History"
                >
                  ☰
                </button>

                <button
                  onClick={startRec}
                  className={`btn btn-ghost ${recording ? "ring-2 ring-[var(--ring)]" : ""}`}
                  title="Speak (Hindi)"
                >
                  🎤
                </button>

                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === "Enter" && !e.shiftKey && (e.preventDefault(), send())
                  }
                  placeholder="Apni baat likhein ya mic दबाएँ…"
                  className="flex-1 outline-none bg-transparent px-2 py-2"
                />

                <button onClick={send} className="btn btn-primary">
                  Send
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
