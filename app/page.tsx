"use client";
import { useEffect, useRef, useState } from "react";

type Message = {
  role: "user" | "agent";
  content: string;
};

type UploadedFile = {
  filename: string;
  size: number;
  type: string;
};

const SESSION_KEY = "rag_agent_session_id";

function getSessionId() {
  let id = typeof window !== "undefined" ? localStorage.getItem(SESSION_KEY) : null;
  if (!id) {
    id = `session-${Math.random().toString(36).slice(2, 12)}`;
    if (typeof window !== "undefined") localStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fileUploadOpen, setFileUploadOpen] = useState(false);
  const [fileUploading, setFileUploading] = useState(false);
  const [fileUploadError, setFileUploadError] = useState("");
  const [fileUploadSuccess, setFileUploadSuccess] = useState("");
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [uploadedFilesLoading, setUploadedFilesLoading] = useState(false);
  const [uploadedFilesError, setUploadedFilesError] = useState("");
  const chatRef = useRef<HTMLDivElement>(null);

  const API = process.env.NEXT_PUBLIC_API_URL || "";

  // Fetch all uploaded files (pdf, md, txt)
  async function fetchUploadedFiles() {
    setUploadedFilesLoading(true);
    setUploadedFilesError("");
    try {
      const res = await fetch(`${API}/upload`);
      if (res.ok) {
        const data = await res.json();
        // Set type based on extension
        const files: UploadedFile[] = Array.isArray(data.files)
          ? data.files.map((f: { filename: string; size: number }) => {
              const ext = f.filename.split('.').pop()?.toLowerCase();
              let type: string = 'text';
              if (ext === 'pdf') type = 'pdf';
              else if (ext === 'md') type = 'markdown';
              else if (ext === 'txt') type = 'text';
              return { ...f, type };
            })
          : [];
        setUploadedFiles(files);
      } else {
        setUploadedFilesError("Could not load files.");
        setUploadedFiles([]);
      }
    } catch {
      setUploadedFilesError("Could not load files.");
      setUploadedFiles([]);
    } finally {
      setUploadedFilesLoading(false);
    }
  }

  useEffect(() => {
    if (chatRef.current) {
      // Scroll to the bottom by targeting the last child element, then add extra offset
      const chat = chatRef.current;
      const last = chat.lastElementChild;
      if (last) {
        (last as HTMLElement).scrollIntoView({ behavior: "smooth", block: "end" });
        // Add a little extra scroll after the last element
        setTimeout(() => {
          chat.scrollBy({ top: 60, behavior: "smooth" });
        }, 200);
      } else {
        chat.scrollTo({ top: chat.scrollHeight + 60, behavior: "smooth" });
      }
    }
  }, [messages]);

  async function sendMessage(e?: React.FormEvent) {
    e?.preventDefault();
    if (!input.trim()) return;
    setError("");
    const userMsg: Message = { role: "user", content: input };
    setMessages((msgs) => [...msgs, userMsg]);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch(`${API}/agent/message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: getSessionId(), message: input }),
      });
      if (!res.ok) throw new Error("Server error");
      const data = await res.json();
      setMessages((msgs) => [...msgs, { role: "agent", content: data.response }]);
    } catch {
      setError("Failed to get response. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  // Handle upload for PDF, .md, .txt
  async function handleFileUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFileUploadError("");
    setFileUploadSuccess("");
    setFileUploading(true);
    const form = e.target as HTMLFormElement;
    const fileInput = form.elements.namedItem("file") as HTMLInputElement;
    if (!fileInput.files || fileInput.files.length === 0) {
      setFileUploadError("Please select a file.");
      setFileUploading(false);
      return;
    }
    const file = fileInput.files[0];
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext === "pdf" || ext === "md" || ext === "txt") {
      // Unified upload for PDF, .md, .txt
      const formData = new FormData();
      formData.append("file", file);
      try {
        const res = await fetch(`${API}/upload`, {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        if (res.ok) {
          setFileUploadSuccess("File uploaded and processed!");
          fetchUploadedFiles();
        } else {
          setFileUploadError(data.error || "Upload failed.");
        }
      } catch {
        setFileUploadError("Upload failed. Please try again.");
      } finally {
        setFileUploading(false);
      }
    } else {
      setFileUploadError("Only PDF, .md, or .txt files are allowed.");
      setFileUploading(false);
    }
  }

  // Handle delete for PDF, .md, .txt
  async function handleFileDelete(filename: string, type: string) {
    if (!window.confirm(`Delete this ${type === "pdf" ? "PDF" : "file"} and its data?`)) return;
    try {
      // All files are deleted via /upload/:filename
      const res = await fetch(`${API}/upload/${encodeURIComponent(filename)}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        setUploadedFiles((prev) => prev.filter((f) => f.filename !== filename));
      } else {
        alert(data.error || "Delete failed.");
      }
    } catch {
      alert("Delete failed. Please try again.");
    }
  }

  return (
    <div className="flex flex-col min-h-screen bg-gradient-to-br from-[#f8fafc] to-[#e2e8f0] dark:from-[#18181b] dark:to-[#23272f]">
      {/* Header */}
      <div className="w-full flex-shrink-0">
        <header className="py-3 sm:py-6 px-2 sm:px-4 flex flex-col gap-2 border-b border-gray-200 dark:border-gray-700 bg-white/80 dark:bg-[#18181b]/80 shadow-sm w-full z-40 backdrop-blur-md">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between w-full gap-1 sm:gap-0">
            <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100 flex items-center gap-2 w-full sm:w-auto truncate">
              <svg width="32" height="32" viewBox="0 0 32 32" fill="none"><circle cx="16" cy="16" r="16" fill="#6366F1"/><text x="50%" y="55%" textAnchor="middle" fill="#fff" fontSize="18" fontFamily="sans-serif" dy=".3em">🤖</text></svg>
              AI RAG Agent
            </h1>
            <div className="flex gap-1 sm:gap-2 mt-2 sm:mt-0 w-full sm:w-auto">
              <a
                href="https://epm-portfolio.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-indigo-600 hover:text-white border border-indigo-500 bg-white hover:bg-indigo-600 dark:bg-[#18181b] dark:hover:bg-indigo-600 dark:text-indigo-400 dark:hover:text-white text-sm sm:text-base font-semibold rounded px-2 sm:px-3 py-1 transition-colors w-full sm:w-auto text-center"
                title="View Portfolio"
              >
                Portfolio
              </a>
            </div>
          </div>
          {/* Agent Features Banner moved below */}
        </header>
      </div>
      {/* File upload/manage modal */}
      {fileUploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div className="bg-white dark:bg-[#23272f] rounded-xl shadow-lg p-3 sm:p-6 w-[98vw] max-w-lg relative mx-2">
            <button
              className="absolute top-2 right-2 text-gray-400 hover:text-red-500 text-xl"
              onClick={() => {
                setFileUploadOpen(false);
                setFileUploadError("");
                setFileUploadSuccess("");
              }}
              title="Close"
            >
              ×
            </button>
            <h2 className="text-lg font-bold mb-4 text-gray-900 dark:text-gray-100">Knowledge Base Files</h2>
            <form className="flex flex-col gap-2 sm:gap-3 mb-4" onSubmit={handleFileUpload}>
              <input
                type="file"
                name="file"
                accept=".pdf,.md,.txt,application/pdf,text/markdown,text/plain"
                className="border rounded px-2 py-1 text-gray-900 dark:text-gray-100 bg-white dark:bg-gray-800 w-full"
                disabled={fileUploading}
              />
              <button
                type="submit"
                className="bg-indigo-500 hover:bg-indigo-600 text-white font-semibold px-3 sm:px-4 py-2 rounded-xl transition-colors disabled:opacity-50 w-full sm:w-auto"
                disabled={fileUploading}
              >
                {fileUploading ? "Uploading..." : "Upload File"}
              </button>
              {fileUploadError && <div className="text-red-500 text-sm">{fileUploadError}</div>}
              {fileUploadSuccess && <div className="text-green-600 text-sm">{fileUploadSuccess}</div>}
              <div className="text-xs text-gray-400 mt-2">PDF, .md, and .txt files are supported. Max 10MB for PDFs.</div>
            </form>
            <div className="mb-2 text-sm font-semibold text-gray-700 dark:text-gray-200">Uploaded Files</div>
            {uploadedFilesLoading ? (
              <div className="text-gray-400">Loading…</div>
            ) : uploadedFilesError ? (
              <div className="text-red-500">{uploadedFilesError}</div>
            ) : uploadedFiles.length === 0 ? (
              <div className="text-gray-400">No files uploaded.</div>
            ) : (
              <ul className="space-y-2 max-h-40 sm:max-h-60 overflow-y-auto">
                {uploadedFiles.map((f) => (
                  <li key={f.filename} className="flex flex-wrap sm:flex-nowrap items-center justify-between border-b border-gray-200 dark:border-gray-700 py-1 gap-1 sm:gap-0">
                    <span className="truncate text-gray-900 dark:text-gray-100 max-w-[120px] sm:max-w-[220px]" title={f.filename}>{f.filename}</span>
                    {f.type === "pdf" && <span className="text-xs text-gray-400 ml-2">{(f.size / 1024).toFixed(1)} KB</span>}
                    <span className="text-xs text-gray-400 ml-2">{f.type === "pdf" ? "PDF" : f.type === "markdown" ? "Markdown" : "Text"}</span>
                    <button
                      className="ml-2 text-gray-400 hover:text-red-500 text-base"
                      title="Delete file"
                      onClick={() => handleFileDelete(f.filename, f.type)}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Chat Screen */}
      <main className="flex-1 flex flex-col items-center justify-center px-1 sm:px-0">
        <div className="w-full max-w-full sm:max-w-2xl flex flex-col flex-1 mt-4 sm:mt-8 mb-2 sm:mb-4 rounded-xl shadow-lg bg-white/80 dark:bg-[#23272f]/80 border border-gray-200 dark:border-gray-700 overflow-hidden" style={{ height: 'calc(100vh - 180px)' }}>
          <div
            ref={chatRef}
            className="flex-1 overflow-y-auto p-2 sm:p-6 space-y-3 sm:space-y-4"
            style={{ paddingTop: '8px', paddingBottom: '80px', height: '100%', minHeight: 0 }}
          >
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center mt-8 sm:mt-16">
                <div className="flex flex-wrap gap-2 sm:gap-3 items-center justify-center text-xs sm:text-sm">
                  <div className="flex items-center gap-2 bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-200 px-3 py-1 rounded-full shadow-sm">
                    <span>Weather Plugin: Get real-time weather info</span>
                  </div>
                  <div className="flex items-center gap-2 bg-green-100 dark:bg-green-900/60 text-green-700 dark:text-green-200 px-3 py-1 rounded-full shadow-sm">
                    <span>Math Plugin: Solve math problems & equations</span>
                  </div>
                  <div className="flex items-center gap-2 bg-yellow-100 dark:bg-yellow-900/60 text-yellow-700 dark:text-yellow-200 px-3 py-1 rounded-full shadow-sm">
                    <span>Document RAG: Ask questions about your uploaded files</span>
                  </div>
                </div>
              </div>
            )}
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[90vw] sm:max-w-[80%] px-3 sm:px-4 py-2 rounded-2xl shadow text-sm sm:text-base whitespace-pre-line break-words ${
                    msg.role === "user"
                      ? "bg-indigo-500 text-white rounded-br-md"
                      : "bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-bl-md"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="max-w-[90vw] sm:max-w-[80%] px-3 sm:px-4 py-2 rounded-2xl shadow bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-bl-md animate-pulse text-sm sm:text-base">
                  Thinking…
                </div>
              </div>
            )}
            {error && <div className="text-red-500 text-center pb-2">{error}</div>}
          </div>
        </div>
        <form
          onSubmit={sendMessage}
          className="flex items-center gap-1 sm:gap-2 border-t border-gray-200 dark:border-gray-700 bg-gradient-to-br from-indigo-100/90 to-white/90 dark:from-indigo-900/80 dark:to-[#23272f]/90 shadow-lg px-2 sm:px-4 py-3 sm:py-4 w-full max-w-full sm:max-w-2xl fixed left-0 sm:left-1/2 bottom-0 sm:-translate-x-1/2 rounded-t-2xl"
          style={{ zIndex: 10, boxShadow: '0 0 24px 0 rgba(99,102,241,0.10)' }}
        >
          <button
            type="button"
            className="p-2 text-gray-500 hover:text-indigo-600 focus:outline-none"
            title="Upload or manage files"
            onClick={() => { setFileUploadOpen(true); fetchUploadedFiles(); }}
            tabIndex={-1}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="none" viewBox="0 0 24 24">
              <path stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="M21 15.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3.5M17 8l-5-5-5 5M12 4.5V16"/>
            </svg>
          </button>
          <input
            className="flex-1 bg-white/80 dark:bg-[#18181b]/80 outline-none px-2 sm:px-3 py-2 text-sm sm:text-base text-gray-900 dark:text-gray-100 placeholder-gray-400 border border-indigo-200 dark:border-indigo-700 rounded-xl focus:ring-2 focus:ring-indigo-400 transition"
            type="text"
            placeholder="Type your message..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) sendMessage(e);
            }}
            style={{ boxShadow: '0 2px 8px 0 rgba(99,102,241,0.08)' }}
          />
          <button
            type="submit"
            className="bg-indigo-500 hover:bg-indigo-600 text-white font-semibold px-3 sm:px-4 py-2 rounded-xl transition-colors disabled:opacity-50 shadow"
            disabled={loading || !input.trim()}
          >
            Send
          </button>
        </form>
        <div className="text-xs text-gray-400 mt-2 text-center mb-16 sm:mb-20">Powered by AI RAG Agent • {new Date().getFullYear()}</div>
      </main>
    </div>
  );
}
