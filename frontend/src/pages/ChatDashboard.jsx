import React, { useState, useEffect, useRef } from 'react';
import { 
  Plus, LogOut, MessageSquare, Trash2, Send, Sparkles, 
  Menu, X, ShieldAlert, Cpu, CornerDownLeft, Bot, User 
} from 'lucide-react';
import { chatService, authService } from '../services/api';

// A lightweight, secure markdown and code block formatter
const formatMessageContent = (text) => {
  if (!text) return '';
  
  // Escape HTML tags to prevent XSS
  let formatted = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Code blocks: ```language ... ```
  formatted = formatted.replace(/```([\w-]*)\n([\s\S]*?)\n```/g, (match, lang, code) => {
    return `<div class="code-block-header">${lang || 'code'}</div><pre class="code-block-content"><code>${code.trim()}</code></pre>`;
  });

  // Inline code: `code`
  formatted = formatted.replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>');

  // Bold: **text**
  formatted = formatted.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

  // Bullet lists: Lines starting with "- " or "* "
  formatted = formatted.replace(/^(?:\s*[-*]\s+)(.+)$/gm, '<li>$1</li>');
  // Wrap list items in <ul>
  formatted = formatted.replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>');

  // Line breaks
  formatted = formatted.replace(/\n/g, '<br />');

  return formatted;
};

// Format timestamps
const formatTime = (isoString) => {
  try {
    const date = new Date(isoString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch (e) {
    return '';
  }
};

export default function ChatDashboard({ onLogout }) {
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [username, setUsername] = useState('User');
  const [error, setError] = useState('');
  
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  // Load username and initial conversations list
  useEffect(() => {
    const user = authService.getCurrentUser();
    if (user) {
      setUsername(user.username);
    }
    loadConversations();
  }, []);

  // Fetch list of conversations
  const loadConversations = async () => {
    try {
      const list = await chatService.getConversations();
      setConversations(list);
    } catch (err) {
      console.error('Failed to load conversations', err);
      setError('Could not retrieve chat history.');
    }
  };

  // Fetch active conversation messages
  const selectConversation = async (id) => {
    setActiveId(id);
    setSidebarOpen(false);
    setError('');
    try {
      const details = await chatService.getConversationDetails(id);
      setMessages(details.messages || []);
    } catch (err) {
      console.error('Failed to load conversation details', err);
      setError('Could not load chat messages.');
    }
  };

  // Auto-scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  // Handle auto-growing textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  }, [inputMessage]);

  // Create standard "New Chat" reset
  const handleNewChat = () => {
    setActiveId(null);
    setMessages([]);
    setInputMessage('');
    setError('');
    setSidebarOpen(false);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  // Delete conversation
  const handleDeleteConversation = async (e, id) => {
    e.stopPropagation(); // Avoid selecting the chat before deleting
    if (!window.confirm('Delete this conversation? This cannot be undone.')) return;
    
    try {
      await chatService.deleteConversation(id);
      setConversations(conversations.filter(c => c.id !== id));
      if (activeId === id) {
        handleNewChat();
      }
    } catch (err) {
      console.error('Failed to delete conversation', err);
      setError('Failed to delete the conversation.');
    }
  };

  // Send message
  const handleSendMessage = async (e) => {
    if (e) e.preventDefault();
    if (!inputMessage.trim() || loading) return;

    const messageContent = inputMessage.trim();
    setInputMessage('');
    setLoading(true);
    setError('');

    // Pre-insert user message locally for responsive feedback
    const tempUserMsg = {
      id: 'temp-user-id',
      role: 'user',
      content: messageContent,
      created_at: new Date().toISOString()
    };
    setMessages(prev => [...prev, tempUserMsg]);

    try {
      const data = await chatService.sendMessage(messageContent, activeId);
      
      // Update active ID if this was a new conversation
      if (!activeId) {
        setActiveId(data.conversation_id);
        await loadConversations();
      }

      // Replace temp/refresh message list with actual saved data
      setMessages(prev => {
        // Remove the temporary message and append the saved ones
        const listWithoutTemp = prev.filter(m => m.id !== 'temp-user-id');
        return [...listWithoutTemp, data.user_message, data.ai_message];
      });

    } catch (err) {
      console.error('Send message failed', err);
      setError('Failed to get a response from the server.');
      // Remove temp message on failure
      setMessages(prev => prev.filter(m => m.id !== 'temp-user-id'));
    } finally {
      setLoading(false);
    }
  };

  // Enter-to-send support (Shift-Enter for newline)
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleLogoutClick = () => {
    authService.logout();
    onLogout();
  };

  const promptSuggestions = [
    { label: 'Explain concepts', prompt: 'Explain the difference between synchronous and asynchronous programming in simple terms.' },
    { label: 'Write code', prompt: 'Write a clean Python function to parse JSON files and handle exceptions.' },
    { label: 'Optimize query', prompt: 'How do I optimize a MongoDB query using compound indexes?' },
  ];

  return (
    <div style={styles.appContainer}>
      
      {/* Mobile Top Navbar */}
      <div style={styles.mobileNav}>
        <button onClick={() => setSidebarOpen(true)} style={styles.menuBtn}>
          <Menu size={24} />
        </button>
        <span style={styles.mobileTitle}>Chalakbot</span>
        <button onClick={handleNewChat} style={styles.menuBtn}>
          <Plus size={22} />
        </button>
      </div>

      {/* Sidebar Navigation */}
      <div style={{
        ...styles.sidebar,
        left: sidebarOpen ? '0' : '-280px',
      }}>
        {/* Sidebar Header */}
        <div style={styles.sidebarHeader}>
          <div style={styles.sidebarBrand}>
            <Sparkles size={20} color="var(--text-primary)" />
            <span>Chalakbot</span>
          </div>
          <button 
            onClick={() => setSidebarOpen(false)} 
            style={{...styles.sidebarCloseBtn, display: sidebarOpen ? 'flex' : 'none'}}
          >
            <X size={20} />
          </button>
        </div>

        {/* New Chat Button */}
        <button onClick={handleNewChat} style={styles.newChatBtn}>
          <Plus size={18} />
          <span>New Chat</span>
        </button>

        {/* Conversations List */}
        <div style={styles.historyList}>
          <span style={styles.historySectionLabel}>Recent Conversations</span>
          {conversations.length === 0 ? (
            <div style={styles.noHistory}>
              <MessageSquare size={16} />
              <span>No conversations yet</span>
            </div>
          ) : (
            conversations.map(conv => (
              <div 
                key={conv.id}
                onClick={() => selectConversation(conv.id)}
                style={{
                  ...styles.historyItem,
                  backgroundColor: activeId === conv.id ? '#1e1e24' : 'transparent',
                  borderColor: activeId === conv.id ? 'var(--border-focus)' : 'transparent',
                }}
              >
                <MessageSquare size={16} style={styles.itemIcon} />
                <span style={styles.itemTitle}>{conv.title}</span>
                <button 
                  onClick={(e) => handleDeleteConversation(e, conv.id)} 
                  style={styles.deleteBtn}
                  title="Delete Chat"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Sidebar Footer User Section */}
        <div style={styles.sidebarFooter}>
          <div style={styles.userInfo}>
            <div style={styles.userAvatar}>
              {username[0]?.toUpperCase() || 'U'}
            </div>
            <div style={styles.userDetails}>
              <span style={styles.userUsername}>{username}</span>
              <span style={styles.userStatus}>Online</span>
            </div>
          </div>
          <button onClick={handleLogoutClick} style={styles.logoutBtn} title="Log Out">
            <LogOut size={18} />
          </button>
        </div>
      </div>

      {/* Overlay for mobile sidebar */}
      {sidebarOpen && <div onClick={() => setSidebarOpen(false)} style={styles.overlay}></div>}

      {/* Main Chat Workspace */}
      <div style={styles.chatArea}>
        
        {/* Active Chat Top Header */}
        <div style={styles.chatHeader}>
          <div>
            <h2 style={styles.chatHeaderTitle}>
              {activeId 
                ? (conversations.find(c => c.id === activeId)?.title || 'Conversation') 
                : 'New Session'
              }
            </h2>
            <p style={styles.chatHeaderSub}>
              {activeId ? 'Context Memory Enabled' : 'Ready to start a new chat'}
            </p>
          </div>
          
          {activeId && (
            <button 
              onClick={(e) => handleDeleteConversation(e, activeId)} 
              style={styles.headerDeleteBtn}
              title="Delete Session"
            >
              <Trash2 size={16} />
              <span>Delete Chat</span>
            </button>
          )}
        </div>

        {/* Conversation Message List / Empty State */}
        <div style={styles.messageScrollArea}>
          {error && (
            <div className="alert alert-danger animate-fade-in" style={{ margin: '1rem' }}>
              <ShieldAlert size={18} />
              <span>{error}</span>
            </div>
          )}

          {messages.length === 0 ? (
            /* Welcome Blank Screen */
            <div style={styles.emptyState}>
              <div style={styles.emptyLogo}>
                <Cpu size={40} color="var(--text-primary)" />
              </div>
              <h1 style={styles.emptyTitle}>How can I help you today?</h1>
              <p style={styles.emptySubtitle}>
                Ask me a question, write a script, or manage your documents.
              </p>
              
              <div style={styles.suggestionsGrid}>
                {promptSuggestions.map((item, idx) => (
                  <div 
                    key={idx} 
                    style={styles.suggestionCard}
                    onClick={() => {
                      setInputMessage(item.prompt);
                      if (textareaRef.current) {
                        textareaRef.current.focus();
                      }
                    }}
                  >
                    <span style={styles.suggestionLabel}>{item.label}</span>
                    <p style={styles.suggestionPrompt}>{item.prompt}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            /* Messages Bubbles */
            <div style={styles.messagesContainer}>
              {messages.map((msg, index) => {
                const isAi = msg.role === 'assistant' || msg.role === 'model';
                return (
                  <div 
                    key={msg.id || index} 
                    style={{
                      ...styles.messageRow,
                      justifyContent: isAi ? 'flex-start' : 'flex-end'
                    }}
                  >
                    <div style={{
                      ...styles.messageBubbleWrapper,
                      alignItems: isAi ? 'flex-start' : 'flex-end'
                    }}>
                      <div style={styles.messageSenderInfo}>
                        {isAi ? (
                          <>
                            <Bot size={14} style={{ marginRight: '4px' }} />
                            <span>Chalakbot</span>
                          </>
                        ) : (
                          <>
                            <User size={14} style={{ marginRight: '4px' }} />
                            <span>You</span>
                          </>
                        )}
                        <span style={styles.messageTime}>{formatTime(msg.created_at)}</span>
                      </div>
                      
                      <div 
                        className="animate-fade-in"
                        style={{
                          ...styles.messageBubble,
                          backgroundColor: isAi ? 'var(--bg-chat-bubble-ai)' : 'var(--bg-chat-bubble-user)',
                          border: isAi ? '1px solid var(--border-color)' : 'none',
                          borderRadius: isAi ? '4px 16px 16px 16px' : '16px 4px 16px 16px',
                        }}
                        dangerouslySetInnerHTML={{ __html: formatMessageContent(msg.content) }}
                      />
                    </div>
                  </div>
                );
              })}

              {/* Typing Indicator Bubble */}
              {loading && (
                <div style={{ ...styles.messageRow, justifyContent: 'flex-start' }}>
                  <div style={{ ...styles.messageBubbleWrapper, alignItems: 'flex-start' }}>
                    <div style={styles.messageSenderInfo}>
                      <Bot size={14} style={{ marginRight: '4px' }} />
                      <span>Chalakbot is thinking</span>
                    </div>
                    <div style={{
                      ...styles.messageBubble,
                      backgroundColor: 'var(--bg-chat-bubble-ai)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '4px 16px 16px 16px',
                      padding: '0.85rem 1.25rem',
                      display: 'flex',
                      alignItems: 'center',
                    }}>
                      <div className="typing-indicator">
                        <div className="typing-dot"></div>
                        <div className="typing-dot"></div>
                        <div className="typing-dot"></div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Message Input Box */}
        <div style={styles.inputArea}>
          <form onSubmit={handleSendMessage} style={styles.inputForm}>
            <div style={styles.inputBoxContainer}>
              <textarea
                ref={textareaRef}
                rows="1"
                placeholder="Message Chalakbot..."
                style={styles.chatTextarea}
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={loading}
              />
              
              <button 
                type="submit" 
                style={{
                  ...styles.sendBtn,
                  backgroundColor: (inputMessage.trim() && !loading) ? 'var(--text-primary)' : 'transparent',
                  color: (inputMessage.trim() && !loading) ? 'var(--bg-main)' : 'var(--text-muted)',
                  cursor: (inputMessage.trim() && !loading) ? 'pointer' : 'not-allowed',
                }}
                disabled={!inputMessage.trim() || loading}
              >
                <Send size={16} />
              </button>
            </div>
          </form>
          <div style={styles.inputFooter}>
            <span>Enter to send, Shift + Enter for new line. Powered by Gemini API.</span>
          </div>
        </div>

      </div>
    </div>
  );
}

// React Styling object mimicking modern Tailwind-like variables
const styles = {
  appContainer: {
    display: 'flex',
    width: '100vw',
    height: '100vh',
    backgroundColor: '#06080d',
    position: 'relative',
  },
  mobileNav: {
    display: 'none',
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    height: '56px',
    backgroundColor: 'var(--bg-sidebar)',
    borderBottom: '1px solid var(--border-color)',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 1rem',
    zIndex: 10,
    '@media (max-width: 768px)': {
      display: 'flex',
    }
  },
  menuBtn: {
    background: 'none',
    border: 'none',
    color: 'var(--text-primary)',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0.4rem',
  },
  mobileTitle: {
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    fontWeight: '800',
    fontSize: '1.2rem',
    letterSpacing: '-0.025em',
  },
  sidebar: {
    width: '260px',
    height: '100%',
    backgroundColor: 'var(--bg-sidebar)',
    borderRight: '1px solid var(--border-color)',
    display: 'flex',
    flexDirection: 'column',
    position: 'fixed',
    top: 0,
    bottom: 0,
    zIndex: 20,
    transition: 'left 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
    // Screen media queries handled in react or inline JS fallback
  },
  sidebarHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '1.25rem 1.5rem',
  },
  sidebarBrand: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.6rem',
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    fontWeight: '800',
    fontSize: '1.25rem',
    letterSpacing: '-0.025em',
  },
  sidebarCloseBtn: {
    background: 'none',
    border: 'none',
    color: 'var(--text-secondary)',
    cursor: 'pointer',
  },
  newChatBtn: {
    margin: '0 1rem 1.25rem 1rem',
    padding: '0.75rem 1rem',
    backgroundColor: '#1b1b22',
    border: '1px solid var(--border-color)',
    borderRadius: '12px',
    color: 'var(--text-primary)',
    fontWeight: '600',
    fontSize: '0.9rem',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    outline: 'none',
  },
  historyList: {
    flex: 1,
    overflowY: 'auto',
    padding: '0 0.5rem 1rem 0.5rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '0.25rem',
  },
  historySectionLabel: {
    fontSize: '0.75rem',
    fontWeight: '600',
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    padding: '0.5rem 1rem',
  },
  noHistory: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '0.5rem',
    padding: '2rem 1rem',
    color: 'var(--text-muted)',
    fontSize: '0.85rem',
  },
  historyItem: {
    display: 'flex',
    alignItems: 'center',
    padding: '0.7rem 1rem',
    borderRadius: '10px',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    border: '1px solid transparent',
    group: 'true',
    position: 'relative',
  },
  itemIcon: {
    color: 'var(--text-secondary)',
    marginRight: '0.75rem',
    flexShrink: 0,
  },
  itemTitle: {
    fontSize: '0.875rem',
    color: 'var(--text-primary)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    flex: 1,
    paddingRight: '1.25rem',
  },
  deleteBtn: {
    position: 'absolute',
    right: '0.5rem',
    background: 'none',
    border: 'none',
    color: 'var(--text-muted)',
    cursor: 'pointer',
    padding: '0.25rem',
    borderRadius: '6px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'color 0.15s ease',
  },
  sidebarFooter: {
    padding: '1rem',
    borderTop: '1px solid var(--border-color)',
    backgroundColor: 'var(--bg-main)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  userInfo: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
    overflow: 'hidden',
  },
  userAvatar: {
    width: '36px',
    height: '36px',
    borderRadius: '10px',
    backgroundColor: 'var(--text-primary)',
    color: 'var(--bg-main)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: '700',
    fontSize: '0.95rem',
    flexShrink: 0,
  },
  userDetails: {
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  userUsername: {
    fontSize: '0.875rem',
    fontWeight: '600',
    color: 'var(--text-primary)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  userStatus: {
    fontSize: '0.75rem',
    color: 'var(--success-color)',
  },
  logoutBtn: {
    background: 'none',
    border: 'none',
    color: 'var(--text-muted)',
    cursor: 'pointer',
    padding: '0.5rem',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    transition: 'all 0.15s ease',
  },
  overlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    backdropFilter: 'blur(4px)',
    zIndex: 15,
  },
  chatArea: {
    flex: 1,
    height: '100%',
    marginLeft: '260px', // matches sidebar width
    display: 'flex',
    flexDirection: 'column',
    backgroundColor: 'var(--bg-main)',
    position: 'relative',
  },
  chatHeader: {
    height: '64px',
    borderBottom: '1px solid var(--border-color)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '0 2rem',
    backgroundColor: 'rgba(12, 12, 14, 0.6)',
    backdropFilter: 'blur(8px)',
  },
  chatHeaderTitle: {
    fontSize: '1rem',
    fontWeight: '700',
    color: 'var(--text-primary)',
  },
  chatHeaderSub: {
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
  },
  headerDeleteBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.4rem',
    background: 'none',
    border: '1px solid rgba(239, 68, 68, 0.15)',
    backgroundColor: 'rgba(239, 68, 68, 0.05)',
    color: '#fca5a5',
    padding: '0.45rem 0.75rem',
    borderRadius: '8px',
    fontSize: '0.8rem',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  messageScrollArea: {
    flex: 1,
    overflowY: 'auto',
    padding: '1.5rem 0',
  },
  emptyState: {
    maxWidth: '650px',
    margin: '8vh auto 0 auto',
    padding: '0 1.5rem',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
  },
  emptyLogo: {
    width: '80px',
    height: '80px',
    borderRadius: '24px',
    backgroundColor: '#16161a',
    border: '1px solid var(--border-color)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: 'var(--shadow-md)',
    marginBottom: '1.5rem',
  },
  emptyTitle: {
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    fontSize: '2rem',
    fontWeight: '800',
    color: 'var(--text-primary)',
    marginBottom: '0.5rem',
    letterSpacing: '-0.025em',
  },
  emptySubtitle: {
    fontSize: '0.95rem',
    color: 'var(--text-secondary)',
    marginBottom: '3rem',
  },
  suggestionsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: '1rem',
    width: '100%',
  },
  suggestionCard: {
    backgroundColor: '#16161a',
    border: '1px solid var(--border-color)',
    borderRadius: '16px',
    padding: '1.2rem',
    textAlign: 'left',
    cursor: 'pointer',
    transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
  },
  suggestionLabel: {
    fontSize: '0.75rem',
    fontWeight: '700',
    textTransform: 'uppercase',
    color: 'var(--text-muted)',
    display: 'block',
    marginBottom: '0.35rem',
  },
  suggestionPrompt: {
    fontSize: '0.85rem',
    color: 'var(--text-secondary)',
    lineHeight: '1.4',
  },
  messagesContainer: {
    maxWidth: '760px',
    margin: '0 auto',
    padding: '0 1.5rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
  },
  messageRow: {
    display: 'flex',
    width: '100%',
  },
  messageBubbleWrapper: {
    display: 'flex',
    flexDirection: 'column',
    maxWidth: '85%',
  },
  messageSenderInfo: {
    display: 'inline-flex',
    alignItems: 'center',
    fontSize: '0.75rem',
    fontWeight: '600',
    color: 'var(--text-muted)',
    marginBottom: '0.3rem',
    padding: '0 0.25rem',
  },
  messageTime: {
    fontWeight: '400',
    marginLeft: '8px',
    opacity: 0.8,
  },
  messageBubble: {
    padding: '0.9rem 1.25rem',
    fontSize: '0.95rem',
    lineHeight: '1.5',
    color: 'var(--text-primary)',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
    boxShadow: 'var(--shadow-sm)',
  },
  inputArea: {
    padding: '1rem 0 2rem 0',
    backgroundColor: 'transparent',
  },
  inputForm: {
    maxWidth: '760px',
    margin: '0 auto',
    padding: '0 1.5rem',
  },
  inputBoxContainer: {
    backgroundColor: '#16161a',
    border: '1px solid var(--border-color)',
    borderRadius: '20px',
    display: 'flex',
    alignItems: 'flex-end',
    padding: '0.75rem 1rem',
    boxShadow: 'var(--shadow-md)',
    transition: 'border-color 0.2s ease',
  },
  chatTextarea: {
    flex: 1,
    background: 'none',
    border: 'none',
    outline: 'none',
    color: 'var(--text-primary)',
    fontFamily: 'inherit',
    fontSize: '0.95rem',
    resize: 'none',
    lineHeight: '1.4',
    maxHeight: '180px',
    paddingTop: '0.15rem',
  },
  sendBtn: {
    border: 'none',
    borderRadius: '50%',
    width: '32px',
    height: '32px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: '0.5rem',
    transition: 'all 0.15s ease',
    flexShrink: 0,
    outline: 'none',
  },
  inputFooter: {
    textAlign: 'center',
    marginTop: '0.5rem',
    fontSize: '0.7rem',
    color: 'var(--text-muted)',
  },
};
