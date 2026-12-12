import { useState, useEffect, useRef } from "react";
import axios from "axios";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import {
  Plus,
  MessageSquare,
  Settings,
  PanelRightClose,
  PanelRightOpen,
  ArrowUp,
  Paperclip,
  MoreHorizontal,
  Cpu,
  Database,
  Activity,
  Clock3,
  Sun,
  Moon,
  LogOut,
  Trash2,
  Search,
  Pencil,
  Copy,
  Check,
  RotateCcw,
  Square,
  Menu,
  X
} from "lucide-react";

import "./App.css";
import WorkspacePages from "./WorkspacePages";
import "./WorkspacePages.css";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Display AI responses in Markdown format.
function MarkdownContent({ content }) {
  return (
    <div className="markdown-content">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ node, ...props }) => (
            <a
              {...props}
              target="_blank"
              rel="noopener noreferrer"
            />
          ),

          table: ({ node, ...props }) => (
            <div className="markdown-table-wrap">
              <table {...props} />
            </div>
          ),

          pre: ({ node, ...props }) => (
            <pre {...props} />
          ),

          code: ({ node, className, children, ...props }) => {
            const isBlock = className?.includes("language-");

            if (isBlock) {
              return (
                <code className={className} {...props}>
                  {children}
                </code>
              );
            }

            return (
              <code className="inline-code" {...props}>
                {children}
              </code>
            );
          }
        }}
      >
        {content || ""}
      </ReactMarkdown>
    </div>
  );
}

function App() {
  // Authentication
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [authMode, setAuthMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [loading, setLoading] = useState(false);

  // Chat
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);

  // AI models
  const [model, setModel] = useState("Groq");
  const [responseProvider, setResponseProvider] = useState("");
  const [compareMode, setCompareMode] = useState(false);

  // Layout and theme
  const [showPanel, setShowPanel] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [mobileInsightsOpen, setMobileInsightsOpen] = useState(false);
  const [theme, setTheme] = useState("dark");

  // Message status
  const [isSending, setIsSending] = useState(false);
  const [chatError, setChatError] = useState("");
  const [failedPrompt, setFailedPrompt] = useState("");

  // Other settings
  const [searchTerm, setSearchTerm] = useState("");
  const [copiedMessage, setCopiedMessage] = useState("");
  const [activeView, setActiveView] = useState("conversations");

  const messagesEndRef = useRef(null);
  const abortControllerRef = useRef(null);

  // Scroll to the latest message.
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end"
    });
  }, [messages, isSending]);

  // Check login status.
  useEffect(() => {
    async function checkLogin() {
      try {
        const response = await axios.get(`${API}/auth/me`, {
          withCredentials: true
        });

        setUser(response.data.user);
      } catch (error) {
        setUser(null);
      } finally {
        setAuthLoading(false);
      }
    }

    checkLogin();
  }, []);

  // Load conversations after login.
  useEffect(() => {
    if (!user) return;

    async function loadConversations() {
      try {
        const response = await axios.get(`${API}/chats`, {
          withCredentials: true
        });

        setConversations(response.data.conversations || []);
      } catch (error) {
        console.log("Conversation loading error:", error.message);
      }
    }

    loadConversations();
  }, [user]);

  // Login and registration.
  async function handleAuth(e) {
    e.preventDefault();

    setAuthError("");
    setLoading(true);

    try {
      const endpoint = authMode === "login" ? "login" : "register";

      const data = authMode === "login"
        ? { email, password }
        : { name, email, password };

      const response = await axios.post(
        `${API}/auth/${endpoint}`,
        data,
        { withCredentials: true }
      );

      setUser(response.data.user);
      setEmail("");
      setPassword("");
      setName("");
    } catch (error) {
      setAuthError(
        error.response?.data?.message ||
        "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  // Logout.
  async function handleLogout() {
    try {
      await axios.post(
        `${API}/auth/logout`,
        {},
        { withCredentials: true }
      );

      setUser(null);
      setMessages([]);
      setConversations([]);
      setActiveConversation(null);
      setResponseProvider("");
      setModel("Groq");
      setCompareMode(false);
      setActiveView("conversations");
    } catch (error) {
      console.log("Logout error:", error.message);
    }
  }

  // Create a new chat.
  async function handleNewChat() {
    if (isSending) {
      stopGeneration();
    }

    try {
      const response = await axios.post(
        `${API}/chats`,
        {},
        { withCredentials: true }
      );

      const newConversation = response.data.conversation;

      setConversations((previous) => [
        newConversation,
        ...previous
      ]);

      setActiveConversation(newConversation);
      setMessages([]);
      setResponseProvider("");
      setMessage("");
      setChatError("");
      setFailedPrompt("");
      setModel("Groq");
      setCompareMode(false);
      setActiveView("conversations");
      setMobileSidebarOpen(false);
    } catch (error) {
      setChatError("Could not create a new conversation.");
    }
  }

  // Open an existing chat.
  async function openConversation(conversation) {
    if (isSending) {
      stopGeneration();
    }

    setActiveConversation(conversation);
    setMessages([]);
    setResponseProvider("");
    setChatError("");
    setFailedPrompt("");
    setCompareMode(false);
    setActiveView("conversations");
    setMobileSidebarOpen(false);

    try {
      const response = await axios.get(
        `${API}/chats/${conversation._id}/messages`,
        { withCredentials: true }
      );

      const loadedMessages = (response.data.messages || []).map((item) => {
        if (item.role === "comparison") {
          return {
            role: "comparison",
            results: item.results || []
          };
        }

        return {
          role: item.role,
          text: item.content
        };
      });

      setMessages(loadedMessages);
      setActiveConversation(response.data.conversation);
    } catch (error) {
      setChatError("Could not load this conversation.");
    }
  }

  // Rename a conversation.
  async function renameConversation(e, conversation) {
    e.stopPropagation();

    const newTitle = window.prompt(
      "Enter new conversation name:",
      conversation.title
    );

    if (!newTitle || !newTitle.trim()) return;

    try {
      const response = await axios.patch(
        `${API}/chats/${conversation._id}/rename`,
        { title: newTitle.trim() },
        { withCredentials: true }
      );

      const updatedConversation = response.data.conversation;

      setConversations((previous) =>
        previous.map((item) =>
          item._id === conversation._id
            ? updatedConversation
            : item
        )
      );

      if (activeConversation?._id === conversation._id) {
        setActiveConversation(updatedConversation);
      }
    } catch (error) {
      setChatError(
        error.response?.data?.message ||
        "Could not rename conversation."
      );
    }
  }

  // Delete a conversation.
  async function deleteConversation(e, conversationId) {
    e.stopPropagation();

    const confirmDelete = window.confirm(
      "Are you sure you want to delete this conversation?"
    );

    if (!confirmDelete) return;

    try {
      await axios.delete(`${API}/chats/${conversationId}`, {
        withCredentials: true
      });

      setConversations((previous) =>
        previous.filter((item) => item._id !== conversationId)
      );

      if (activeConversation?._id === conversationId) {
        setActiveConversation(null);
        setMessages([]);
        setResponseProvider("");
        setMessage("");
        setModel("Groq");
        setCompareMode(false);
      }
    } catch (error) {
      setChatError("Could not delete this conversation.");
    }
  }

  // Copy an AI response.
  async function copyResponse(text, messageId) {
    try {
      await navigator.clipboard.writeText(text);

      setCopiedMessage(messageId);

      setTimeout(() => {
        setCopiedMessage("");
      }, 1500);
    } catch (error) {
      setChatError("Could not copy response.");
    }
  }

  // Stop AI generation.
  function stopGeneration() {
    abortControllerRef.current?.abort();
  }

  // Send a message.
  async function sendMessage(text = message) {
    if (!text.trim() || isSending) return;

    const userText = text.trim();

    setMessage("");
    setChatError("");
    setFailedPrompt("");
    setIsSending(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setMessages((previous) => [
      ...previous,
      {
        role: "user",
        text: userText
      }
    ]);

    try {
      let conversation = activeConversation;

      // Create a conversation if none is selected.
      if (!conversation) {
        const createResponse = await axios.post(
          `${API}/chats`,
          {},
          { withCredentials: true }
        );

        conversation = createResponse.data.conversation;

        setActiveConversation(conversation);

        setConversations((previous) => [
          conversation,
          ...previous
        ]);
      }

      // Compare responses from all providers.
      if (compareMode) {
        const response = await axios.post(
          `${API}/ai/compare`,
          {
            message: userText,
            conversationId: conversation._id
          },
          {
            withCredentials: true,
            signal: controller.signal
          }
        );

        setMessages((previous) => [
          ...previous,
          {
            role: "comparison",
            results: response.data.results || []
          }
        ]);
      } else {
        // Send message to the selected provider.
        const response = await axios.post(
          `${API}/chats/${conversation._id}/messages`,
          {
            content: userText,
            provider: model.toLowerCase()
          },
          {
            withCredentials: true,
            signal: controller.signal
          }
        );

        const result = response.data;

        setMessages((previous) => [
          ...previous,
          {
            role: "assistant",
            text: result.assistantMessage.content
          }
        ]);

        if (result.provider) {
          const providerNames = {
            nvidia: "NVIDIA",
            groq: "Groq",
            gemini: "Gemini"
          };

          setResponseProvider(
            providerNames[result.provider] || result.provider
          );
        }
      }

      // Refresh conversation list.
      const chatsResponse = await axios.get(`${API}/chats`, {
        withCredentials: true
      });

      setConversations(chatsResponse.data.conversations || []);

      const updatedConversation = chatsResponse.data.conversations.find(
        (item) => item._id === conversation._id
      );

      if (updatedConversation) {
        setActiveConversation(updatedConversation);
      }
    } catch (error) {
      console.log("Send message error:", error.message);
      setFailedPrompt(userText);

      if (error.code === "ERR_CANCELED" || axios.isCancel(error)) {
        setChatError("Request stopped. You can try again.");
      } else {
        setChatError(
          error.response?.data?.message ||
          "Could not generate AI response. Please try again."
        );
      }
    } finally {
      abortControllerRef.current = null;
      setIsSending(false);
    }
  }

  // Regenerate an AI response.
  function regenerateResponse(index) {
    const previousUser = messages
      .slice(0, index)
      .reverse()
      .find((item) => item.role === "user");

    if (!previousUser) return;

    setMessages((previous) => previous.slice(0, index));
    sendMessage(previousUser.text);
  }

  // Search conversations.
  const filteredConversations = conversations.filter((conversation) =>
    conversation.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Loading screen.
  if (authLoading) {
    return (
      <div className="auth-screen">
        <div className="auth-loading">
          Preparing your workspace...
        </div>
      </div>
    );
  }

  // Login and registration screen.
  if (!user) {
    return (
      <div className="auth-screen">
        <div className="auth-decoration auth-decoration-one" />
        <div className="auth-decoration auth-decoration-two" />

        <div className="auth-card">
          <div className="auth-brand">
            <div className="brand-mark">CR</div>

            <div>
              <h2>Chat Room</h2>
              <small>AI WORKSPACE</small>
            </div>
          </div>

          <div className="auth-intro">
            <span className="auth-eyebrow">YOUR AI WORKSPACE</span>

            <h1>
              {authMode === "login"
                ? "Sign in to your workspace."
                : "Create your account."}
            </h1>

            <p>One space. Multiple AI models. Everything in sync.</p>
          </div>

          <form onSubmit={handleAuth}>
            {authMode === "register" && (
              <div className="auth-field">
                <label>Full name</label>

                <input
                  type="text"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            )}

            <div className="auth-field">
              <label>Email address</label>

              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="auth-field">
              <label>Password</label>

              <input
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                required
              />
            </div>

            {authError && (
              <div className="auth-error">
                {authError}
              </div>
            )}

            <button
              className="auth-submit"
              type="submit"
              disabled={loading}
            >
              {loading
                ? "Please wait..."
                : authMode === "login"
                  ? "Continue to workspace"
                  : "Create account"}

              <ArrowUp size={17} />
            </button>
          </form>

          <div className="auth-divider">
            <span />
            <small>CHAT ROOM</small>
            <span />
          </div>

          <div className="auth-switch">
            {authMode === "login"
              ? "New to Chat Room?"
              : "Already have an account?"}

            <button
              onClick={() => {
                setAuthMode(authMode === "login" ? "register" : "login");
                setAuthError("");
              }}
            >
              {authMode === "login"
                ? "Create an account"
                : "Sign in"}
            </button>
          </div>

          <div className="auth-footer">
            Secure access to your personal AI workspace
          </div>
        </div>
      </div>
    );
  }

  // Workspace page titles.
  const viewTitles = {
    conversations: "Conversations",
    arena: "Model Arena",
    memory: "Memory Studio",
    analytics: "Usage Analytics",
    settings: "Settings"
  };

  return (
    <div className={`app ${theme}`}>

      {/* Mobile background overlay */}
      {(mobileSidebarOpen || mobileInsightsOpen) && (
        <button
          className="mobile-drawer-backdrop"
          aria-label="Close panels"
          onClick={() => {
            setMobileSidebarOpen(false);
            setMobileInsightsOpen(false);
          }}
        />
      )}

      {/* LEFT SIDEBAR */}
      <aside className={`sidebar ${mobileSidebarOpen ? "mobile-open" : ""}`}>

        <button
          className="mobile-close"
          aria-label="Close navigation"
          onClick={() => setMobileSidebarOpen(false)}
        >
          <X size={20} />
        </button>

        <div className="brand">
          <div className="brand-mark">CR</div>

          <span>
            Chat Room
            <small>AI WORKSPACE</small>
          </span>
        </div>

        <button className="new-chat" onClick={handleNewChat}>
          <Plus size={18} />
          New conversation
        </button>

        <div className="side-section">
          <p className="section-label">WORKSPACE</p>

          <button
            className={`side-link ${activeView === "conversations" ? "active" : ""}`}
            onClick={() => {
              setActiveView("conversations");
              setMobileSidebarOpen(false);
            }}
          >
            <MessageSquare size={18} />
            Conversations
          </button>

          <button
            className={`side-link ${activeView === "arena" ? "active" : ""}`}
            onClick={() => {
              setActiveView("arena");
              setMobileSidebarOpen(false);
            }}
          >
            <Cpu size={18} />
            Model arena
          </button>

          <button
            className={`side-link ${activeView === "memory" ? "active" : ""}`}
            onClick={() => {
              setActiveView("memory");
              setMobileSidebarOpen(false);
            }}
          >
            <Database size={18} />
            Memory studio
          </button>

          <button
            className={`side-link ${activeView === "analytics" ? "active" : ""}`}
            onClick={() => {
              setActiveView("analytics");
              setMobileSidebarOpen(false);
            }}
          >
            <Activity size={18} />
            Usage analytics
          </button>
        </div>

        {/* RECENT CONVERSATIONS */}
        <div className="side-section history">
          <p className="section-label">RECENT</p>

          <div className="chat-search">
            <Search size={16} />

            <input
              type="text"
              placeholder="Search chats..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {filteredConversations.length === 0 ? (
            <p className="empty-history">
              {searchTerm ? "No matching chats" : "No conversations yet"}
            </p>
          ) : (
            filteredConversations.map((conversation) => (
              <div
                key={conversation._id}
                className={`history-row ${
                  activeConversation?._id === conversation._id ? "selected" : ""
                }`}
              >
                <button
                  className="history-item"
                  onClick={() => openConversation(conversation)}
                  title={conversation.title}
                >
                  {conversation.title}
                </button>

                <button
                  className="delete-chat"
                  title="Rename conversation"
                  onClick={(e) => renameConversation(e, conversation)}
                >
                  <Pencil size={14} />
                </button>

                <button
                  className="delete-chat"
                  title="Delete conversation"
                  onClick={(e) => deleteConversation(e, conversation._id)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          )}
        </div>

        {/* SIDEBAR BOTTOM */}
        <div className="sidebar-bottom">

          <button
            className={`side-link ${activeView === "settings" ? "active" : ""}`}
            onClick={() => {
              setActiveView("settings");
              setMobileSidebarOpen(false);
            }}
          >
            <Settings size={18} />
            Settings
          </button>

          <div className="profile">
            <div className="avatar">
              {user.name?.charAt(0).toUpperCase() || "U"}
            </div>

            <div className="profile-info">
              <strong>{user.name || "My workspace"}</strong>
              <small>{user.email}</small>
            </div>

            <button
              className="icon-button"
              onClick={handleLogout}
              title="Logout"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="main">

        <header className="topbar">

          <button
            className="mobile-menu-button"
            aria-label="Open navigation"
            onClick={() => {
              setMobileSidebarOpen(true);
              setMobileInsightsOpen(false);
            }}
          >
            <Menu size={20} />
          </button>

          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="slash">/</span>
            <strong>{viewTitles[activeView]}</strong>
          </div>

          <div className="top-actions">

            <button
              className="theme-toggle"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              {theme === "dark"
                ? <Sun size={17} />
                : <Moon size={17} />}

              <span>
                {theme === "dark" ? "Light" : "Dark"}
              </span>
            </button>

            <button
              className="icon-button mobile-insights-button"
              aria-label="Open AI information panel"
              onClick={() => {
                setMobileInsightsOpen((open) => !open);
                setMobileSidebarOpen(false);
              }}
            >
              {mobileInsightsOpen
                ? <PanelRightClose size={19} />
                : <PanelRightOpen size={19} />}
            </button>

            <button
              className="icon-button desktop-panel-button"
              aria-label={
                showPanel
                  ? "Hide AI information panel"
                  : "Show AI information panel"
              }
              onClick={() => setShowPanel(!showPanel)}
            >
              {showPanel
                ? <PanelRightClose size={19} />
                : <PanelRightOpen size={19} />}
            </button>

          </div>
        </header>

        {/* CHAT PAGE */}
        {activeView === "conversations" ? (

          <section className="chat-area">

            {/* WELCOME SCREEN */}
            {messages.length === 0 ? (

              <div className="welcome">

                <div className="welcome-label">
                  YOUR AI WORKSPACE
                </div>

                <h1>
                  Think better.
                  <br />
                  <span>Work smarter.</span>
                </h1>

                <p>
                  One workspace for multiple AI models.
                  Start a conversation or choose a suggested prompt.
                </p>

                <div className="suggestions">

                  {[
                    "Explain a complex topic simply",
                    "Help me debug my code",
                    "Compare different approaches",
                    "Summarize a long conversation"
                  ].map((item) => (
                    <button
                      key={item}
                      onClick={() => sendMessage(item)}
                      disabled={isSending}
                    >
                      <span>{item}</span>
                      <ArrowUp size={16} />
                    </button>
                  ))}

                </div>
              </div>

            ) : (

              /* CHAT MESSAGES */
              <div className="messages">

                {messages.map((item, index) => (

                  <div className={`message ${item.role}`} key={index}>

                    {/* COMPARISON MESSAGE */}
                    {item.role === "comparison" ? (

                      <>
                        <div className="message-label">
                          MODEL COMPARISON
                        </div>

                        <div className="comparison-grid">

                          {item.results.map((result) => (

                            <div
                              className="comparison-card"
                              key={result.provider}
                            >

                              <div className="comparison-title">
                                <Cpu size={16} />
                                <strong>{result.provider}</strong>
                              </div>

                              {result.success ? (

                                <>
                                  <MarkdownContent content={result.reply} />

                                  <button
                                    className="icon-button response-action"
                                    title="Copy response"
                                    onClick={() =>
                                      copyResponse(
                                        result.reply,
                                        `${index}-${result.provider}`
                                      )
                                    }
                                  >
                                    {copiedMessage === `${index}-${result.provider}`
                                      ? <Check size={15} />
                                      : <Copy size={15} />}

                                    <span>
                                      {copiedMessage === `${index}-${result.provider}`
                                        ? "Copied"
                                        : "Copy"}
                                    </span>
                                  </button>
                                </>

                              ) : (

                                <p className="comparison-error">
                                  {result.error || "Provider unavailable"}
                                </p>

                              )}

                            </div>

                          ))}

                        </div>
                      </>

                    ) : (

                      /* NORMAL MESSAGE */
                      <>
                        <div className="message-label">
                          {item.role === "user" ? "YOU" : "ASSISTANT"}
                        </div>

                        {item.role === "assistant" ? (
                          <MarkdownContent content={item.text} />
                        ) : (
                          <div className="message-text">
                            {item.text}
                          </div>
                        )}

                        {item.role === "assistant" && (

                          <div className="response-actions">

                            <button
                              className="icon-button"
                              title="Copy response"
                              onClick={() => copyResponse(item.text, index)}
                            >
                              {copiedMessage === index
                                ? <Check size={15} />
                                : <Copy size={15} />}

                              <span>
                                {copiedMessage === index ? "Copied" : "Copy"}
                              </span>
                            </button>

                            <button
                              className="icon-button"
                              title="Regenerate response"
                              onClick={() => regenerateResponse(index)}
                              disabled={isSending}
                            >
                              <RotateCcw size={15} />
                              <span>Regenerate</span>
                            </button>

                          </div>

                        )}

                      </>

                    )}

                  </div>

                ))}

                {/* AI THINKING */}
                {isSending && (

                  <div className="message assistant">

                    <div className="message-label">
                      {compareMode ? "COMPARING MODELS" : "ASSISTANT"}
                    </div>

                    <div className="thinking-indicator">
                      <span />
                      <span />
                      <span />
                    </div>

                    <p className="thinking-text">
                      {compareMode
                        ? "Getting responses from all three providers..."
                        : "Thinking..."}
                    </p>

                  </div>

                )}

                <div ref={messagesEndRef} />

              </div>

            )}

            {/* ERROR MESSAGE */}
            {chatError && (

              <div className="chat-error">

                <span>{chatError}</span>

                {failedPrompt && !isSending && (

                  <button
                    className="icon-button"
                    onClick={() => sendMessage(failedPrompt)}
                  >
                    <RotateCcw size={15} />
                    <span>Retry</span>
                  </button>

                )}

              </div>

            )}

            {/* MESSAGE INPUT */}
            <div className="composer-wrap">

              <div className="composer">

                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                  placeholder="Ask anything..."
                  rows={2}
                  disabled={isSending}
                />

                <div className="composer-bottom">

                  <div className="composer-tools">

                    <button className="tool-button" disabled>
                      <Paperclip size={18} />
                    </button>

                    {/* MODEL SELECT */}
                    <div className="model-select">

                      <Cpu size={16} />

                      <select
                        value={model}
                        onChange={(e) => setModel(e.target.value)}
                        disabled={isSending || compareMode}
                      >
                        <option>Groq</option>
                        <option>NVIDIA</option>
                        <option>Gemini</option>
                      </select>

                    </div>

                    {/* COMPARE MODE */}
                    <button
                      className={`compare-button ${compareMode ? "active" : ""}`}
                      onClick={() => setCompareMode(!compareMode)}
                      disabled={isSending}
                      title="Compare all three AI models"
                    >
                      <Cpu size={15} />
                      Compare
                    </button>

                  </div>

                  {/* SEND / STOP */}
                  {isSending ? (

                    <button
                      className="send-button stop-button"
                      onClick={stopGeneration}
                      title="Stop request"
                    >
                      <Square size={16} />
                    </button>

                  ) : (

                    <button
                      className="send-button"
                      onClick={() => sendMessage()}
                      disabled={!message.trim()}
                    >
                      <ArrowUp size={19} />
                    </button>

                  )}

                </div>
              </div>

              <p className="composer-note">
                {compareMode
                  ? "Compare Mode uses all three AI providers for every prompt."
                  : "AI responses may be inaccurate. Verify important information."}
              </p>

            </div>

          </section>

        ) : (

          /* OTHER WORKSPACE PAGES */
          <WorkspacePages
            activeView={activeView}
            setActiveView={setActiveView}
            theme={theme}
            setTheme={setTheme}
            model={model}
            setModel={setModel}
            setCompareMode={setCompareMode}
            conversations={conversations}
            activeConversation={activeConversation}
            messages={messages}
          />

        )}

      </main>

      {/* RIGHT INTELLIGENCE PANEL */}
      {showPanel && (

        <aside className={`insights ${mobileInsightsOpen ? "mobile-open" : ""}`}>

          <button
            className="mobile-close"
            aria-label="Close AI information panel"
            onClick={() => setMobileInsightsOpen(false)}
          >
            <X size={20} />
          </button>

          <div className="panel-heading">
            <span>INTELLIGENCE</span>
            <MoreHorizontal size={19} />
          </div>

          {/* ACTIVE MODEL */}
          <section className="insight-section">

            <p className="section-label">
              ACTIVE MODEL
            </p>

            <div className="active-model">

              <div className="model-icon">
                <Cpu size={19} />
              </div>

              <div>
                <strong>
                  {compareMode ? "Compare Mode" : model}
                </strong>

                <small>
                  {compareMode
                    ? "All three providers"
                    : "Selected provider"}
                </small>
              </div>

              <span className="status-dot" />

            </div>

            {responseProvider && !compareMode && (

              <div className="response-provider">
                Last response via: <strong>{responseProvider}</strong>

                {responseProvider.toLowerCase() !== model.toLowerCase() && (
                  <span> (fallback)</span>
                )}
              </div>

            )}

          </section>

          {/* MODEL ROUTING */}
          <section className="insight-section">

            <p className="section-label">
              MODEL ROUTING
            </p>

            <div className="routing-list">
              <div>
                <span>Groq</span>
                <small>Primary provider</small>
              </div>

              <div>
                <span>NVIDIA</span>
                <small>Fallback provider</small>
              </div>

              <div>
                <span>Gemini</span>
                <small>Fallback provider</small>
              </div>
            </div>

          </section>

          {/* CONTEXT MEMORY */}
          <section className="insight-section">

            <p className="section-label">
              CONTEXT MEMORY
            </p>

            <div className="memory-card">

              <div className="memory-header">
                <Database size={17} />
                <span>Conversation context</span>
              </div>

              <p>
                Your recent conversation messages are used as AI context.
              </p>

              <div className="memory-bar">
                <span />
              </div>

              <small>Conversation history enabled</small>

            </div>

          </section>

          {/* ACTIVITY */}
          <section className="insight-section">

            <p className="section-label">
              ACTIVITY
            </p>

            <div className="activity-item">

              <Clock3 size={17} />

              <div>
                <strong>
                  {isSending ? "Generating response" : "Workspace active"}
                </strong>

                <small>
                  {isSending ? "Waiting for AI provider" : "Connected"}
                </small>
              </div>

            </div>

          </section>

          <div className="panel-footer">
            <span className="status-dot" />
            Connected workspace
          </div>

        </aside>

      )}

    </div>
  );
}

export default App;