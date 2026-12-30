
import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";

import "highlight.js/styles/github-dark.css";
import "./App.css";

const API_URL = import.meta.env.DEV
  ? "http://127.0.0.1:8000/api"
  : "/api";

function App() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    loadConversations();
  }, []);

  async function loadConversations() {
    try {
      const response = await fetch(`${API_URL}/conversations/`);
      if (!response.ok) throw new Error("Could not load conversations");

      const data = await response.json();
      setConversations(data.conversations || []);
    } catch (err) {
      console.error(err);
      setError("Unable to load chat history.");
    }
  }

  async function sendMessage(e) {
    e.preventDefault();

    const userMessage = message.trim();
    if (!userMessage || loading) return;

    setError("");
    setMessage("");

    setMessages((previous) => [
      ...previous,
      { role: "user", content: userMessage },
    ]);

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/chat/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userMessage,
          conversation_id: conversationId,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Something went wrong");

      setConversationId(data.conversation_id);

      setMessages((previous) => [
        ...previous,
        { role: "ai", content: data.reply },
      ]);

      await loadConversations();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function openConversation(id) {
    if (loading) return;

    try {
      setError("");

      const response = await fetch(`${API_URL}/conversations/${id}/`);
      if (!response.ok) throw new Error("Could not open this conversation");

      const data = await response.json();
      setConversationId(id);
      setMessages(data.messages || []);
      setSidebarOpen(false);
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteConversation(id) {
    if (loading) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this conversation?"
    );

    if (!confirmed) return;

    try {
      setError("");

      const response = await fetch(
        `${API_URL}/conversations/${id}/delete/`,
        { method: "DELETE" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not delete conversation");
      }

      setConversations((previous) =>
        previous.filter((conversation) => conversation.id !== id)
      );

      if (conversationId === id) {
        setConversationId(null);
        setMessages([]);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  function newChat() {
    if (loading) return;

    setConversationId(null);
    setMessages([]);
    setMessage("");
    setError("");
    setSidebarOpen(false);
  }

  return (
    <div className="app-container">
      {sidebarOpen && (
        <button
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close menu"
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <h2 className="logo">✦ AI Chatbot</h2>

        <button className="new-chat-btn" onClick={newChat}>
          + New Chat
        </button>

        <h3 className="history-heading">Recent Chats</h3>

        <div className="conversation-list">
          {conversations.map((conversation) => (
            <div
              key={conversation.id}
              className={`conversation-item ${
                conversationId === conversation.id ? "active" : ""
              }`}
            >
              <button
                className="conversation-title"
                onClick={() => openConversation(conversation.id)}
                title={conversation.title}
              >
                {conversation.title}
              </button>

              <button
                className="delete-btn"
                onClick={() => deleteConversation(conversation.id)}
                title="Delete conversation"
                aria-label={`Delete ${conversation.title}`}
              >
                🗑
              </button>
            </div>
          ))}
        </div>
      </aside>

      <main className="chat-area">
        <header className="chat-header">
          <button
            className="menu-btn"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open chat history"
          >
            ☰
          </button>

          <h2>AI Assistant</h2>
        </header>

        <section className="messages-area">
          {messages.length === 0 && (
            <div className="welcome-screen">
              <h1>How can I help you today?</h1>
              <p>Ask me anything. I'm here to help!</p>
            </div>
          )}

          {messages.map((msg, index) => (
            <div
              key={msg.id || index}
              className={`message-row ${
                msg.role === "user" ? "user-row" : "ai-row"
              }`}
            >
              <div className="message-bubble">
                {msg.role === "user" ? (
                  <p>{msg.content}</p>
                ) : (
                  <div className="markdown-content">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      rehypePlugins={[rehypeHighlight]}
                    >
                      {msg.content || ""}
                    </ReactMarkdown>
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="message-row ai-row">
              <div className="message-bubble">
                <p className="thinking">Thinking...</p>
              </div>
            </div>
          )}

          {error && <p className="error-message">{error}</p>}
        </section>

        <form className="input-area" onSubmit={sendMessage}>
          <input
            type="text"
            placeholder="Message AI..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            disabled={loading}
          />

          <button type="submit" disabled={loading || !message.trim()}>
            ↑
          </button>
        </form>

        <p className="footer-note">
          AI can make mistakes. Check important information.
        </p>
      </main>
    </div>
  );
}

export default App;
