import {
  Cpu, Database, Activity, Settings, MessageSquare,
  Moon, Sun, ArrowRight, CheckCircle2
} from "lucide-react";

function PageHeader({ eyebrow, title, description, icon: Icon }) {
  return (
    <div className="workspace-page-header">
      <div className="workspace-page-icon">
        <Icon size={22} />
      </div>
      <div>
        <span className="workspace-eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </div>
  );
}

export default function WorkspacePages({
  activeView,
  setActiveView,
  theme,
  setTheme,
  model,
  setModel,
  setCompareMode,
  conversations,
  activeConversation,
  messages
}) {
  if (activeView === "arena") {
    const providers = [
      { name: "Groq", detail: "Fast response generation" },
      { name: "NVIDIA", detail: "Alternative AI provider" },
      { name: "Gemini", detail: "Google AI model" }
    ];

    return (
      <div className="workspace-page">
        <PageHeader
          icon={Cpu}
          eyebrow="MULTI-MODEL WORKSPACE"
          title="Model Arena"
          description="Choose an AI provider or compare all three with one prompt."
        />

        <div className="workspace-card-grid">
          {providers.map((provider) => (
            <div
              className={`workspace-card provider-card ${
                model === provider.name ? "selected" : ""
              }`}
              key={provider.name}
            >
              <div className="provider-card-top">
                <div className="workspace-card-icon">
                  <Cpu size={20} />
                </div>

                {model === provider.name && (
                  <span className="selected-label">
                    <CheckCircle2 size={14} /> Selected
                  </span>
                )}
              </div>

              <h3>{provider.name}</h3>
              <p>{provider.detail}</p>

              <button
                className="workspace-primary-button"
                onClick={() => {
                  setModel(provider.name);
                  setCompareMode(false);
                  setActiveView("conversations");
                }}
              >
                Use {provider.name} <ArrowRight size={16} />
              </button>
            </div>
          ))}
        </div>

        <div className="workspace-wide-card">
          <div>
            <span className="workspace-eyebrow">SIDE-BY-SIDE TEST</span>
            <h2>Compare all models</h2>
            <p>
              Send one prompt and view the responses from Groq,
              NVIDIA and Gemini together.
            </p>
          </div>

          <button
            className="workspace-primary-button"
            onClick={() => {
              setCompareMode(true);
              setActiveView("conversations");
            }}
          >
            Open Compare Mode <ArrowRight size={16} />
          </button>
        </div>
      </div>
    );
  }

  if (activeView === "memory") {
    const recentMessages = messages
      .filter((item) =>
        item.role === "user" || item.role === "assistant"
      )
      .slice(-10);

    return (
      <div className="workspace-page">
        <PageHeader
          icon={Database}
          eyebrow="CONVERSATION CONTEXT"
          title="Memory Studio"
          description="Review the saved summary and recent messages from your selected conversation."
        />

        {!activeConversation ? (
          <div className="workspace-empty">
            <MessageSquare size={25} />
            <h3>No conversation selected</h3>
            <p>
              Open a conversation first to view its context and memory.
            </p>
            <button
              className="workspace-primary-button"
              onClick={() => setActiveView("conversations")}
            >
              Go to conversations <ArrowRight size={16} />
            </button>
          </div>
        ) : (
          <>
            <div className="workspace-wide-card memory-summary">
              <div>
                <span className="workspace-eyebrow">SAVED SUMMARY</span>
                <h2>{activeConversation.title}</h2>
              </div>

              <p>
                {activeConversation.summary?.trim() ||
                  "No summary has been generated for this conversation yet. As the conversation grows, the context manager can create a summary."}
              </p>
            </div>

            <div className="workspace-section-heading">
              <h2>Recent context</h2>
              <span>{recentMessages.length} messages shown</span>
            </div>

            <div className="memory-message-list">
              {recentMessages.length === 0 ? (
                <p className="workspace-muted">
                  No messages loaded for this conversation yet.
                </p>
              ) : (
                recentMessages.map((item, index) => (
                  <div
                    className="memory-message"
                    key={`${index}-${item.role}`}
                  >
                    <span>
                      {item.role === "user" ? "YOU" : "ASSISTANT"}
                    </span>
                    <p>{item.text}</p>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>
    );
  }

  if (activeView === "analytics") {
    const totalChats = conversations.length;

    const currentUserMessages = messages.filter(
      (item) => item.role === "user"
    ).length;

    const currentAssistantMessages = messages.filter(
      (item) => item.role === "assistant"
    ).length;

    const currentComparisons = messages.filter(
      (item) => item.role === "comparison"
    ).length;

    return (
      <div className="workspace-page">
        <PageHeader
          icon={Activity}
          eyebrow="WORKSPACE OVERVIEW"
          title="Usage Analytics"
          description="A simple overview based on your saved conversations and currently opened chat."
        />

        <div className="workspace-stat-grid">
          <div className="workspace-stat-card">
            <MessageSquare size={20} />
            <span>Total conversations</span>
            <strong>{totalChats}</strong>
            <small>Saved in your account</small>
          </div>

          <div className="workspace-stat-card">
            <Activity size={20} />
            <span>User messages</span>
            <strong>{currentUserMessages}</strong>
            <small>Currently opened conversation</small>
          </div>

          <div className="workspace-stat-card">
            <Cpu size={20} />
            <span>AI responses</span>
            <strong>{currentAssistantMessages}</strong>
            <small>Currently opened conversation</small>
          </div>

          <div className="workspace-stat-card">
            <Database size={20} />
            <span>Comparisons</span>
            <strong>{currentComparisons}</strong>
            <small>Currently opened conversation</small>
          </div>
        </div>

        <div className="workspace-wide-card">
          <div>
            <h2>Provider availability</h2>
            <p>
              All three providers are configured in the backend.
              Actual availability depends on provider API status and quota.
            </p>
          </div>

          <span className="workspace-info-pill">
            Groq · NVIDIA · Gemini
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="workspace-page">
      <PageHeader
        icon={Settings}
        eyebrow="PERSONAL WORKSPACE"
        title="Settings"
        description="Manage your appearance and default AI provider."
      />

      <div className="settings-group">
        <div className="settings-row">
          <div className="settings-row-icon">
            {theme === "dark" ? <Moon size={20} /> : <Sun size={20} />}
          </div>

          <div className="settings-row-copy">
            <h3>Appearance</h3>
            <p>Choose dark or light workspace theme.</p>
          </div>

          <select
            value={theme}
            onChange={(event) => setTheme(event.target.value)}
          >
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </div>

        <div className="settings-row">
          <div className="settings-row-icon">
            <Cpu size={20} />
          </div>

          <div className="settings-row-copy">
            <h3>Default AI provider</h3>
            <p>Provider selected for new normal chat requests.</p>
          </div>

          <select
            value={model}
            onChange={(event) => setModel(event.target.value)}
          >
            <option>Groq</option>
            <option>NVIDIA</option>
            <option>Gemini</option>
          </select>
        </div>
      </div>

      <div className="workspace-note">
        Your API keys remain on the server. These settings only change
        your workspace display and selected provider.
      </div>
    </div>
  );
}