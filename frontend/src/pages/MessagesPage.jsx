import { useState, useRef, useEffect } from "react";
import Avatar from "../components/Avatar";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import { Link, useSearchParams } from "react-router-dom";

const API = import.meta.env.VITE_API_URL || "http://localhost:5001";

export default function MessagesPage() {
  const { token, user } = useAuth();
  const { socket } = useSocket() || {};
  const [searchParams, setSearchParams] = useSearchParams();

  const [conversations, setConversations] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loadingList, setLoadingList] = useState(true);

  const [viewMode, setViewMode] = useState("inbox"); // 'inbox' or 'requests'
  const [activeId, setActiveId] = useState(null); // conversation ID
  const [activeRecipient, setActiveRecipient] = useState(null); // target user object
  const [activeMessages, setActiveMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [inputText, setInputText] = useState("");
  const [attachedFile, setAttachedFile] = useState(null);
  const [attachedImagePreview, setAttachedImagePreview] = useState(null);
  const [sending, setSending] = useState(false);

  // Add Chat Modal States
  const [showAddChatModal, setShowAddChatModal] = useState(false);
  const [addChatSearchQuery, setAddChatSearchQuery] = useState("");
  const [followingList, setFollowingList] = useState([]);
  const [addChatSearchResults, setAddChatSearchResults] = useState([]);
  const [loadingFollowing, setLoadingFollowing] = useState(false);
  const [loadingAddChatSearch, setLoadingAddChatSearch] = useState(false);

  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);

  // Fetch initial list
  const fetchConversations = async () => {
    try {
      const res = await fetch(`${API}/messages`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setConversations(data.inbox);
        setRequests(data.requests);
      }
    } catch {} finally {
      setLoadingList(false);
    }
  };

  const fetchFollowing = async () => {
    setLoadingFollowing(true);
    try {
      const res = await fetch(`${API}/profile/me/following`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setFollowingList(data);
      }
    } catch {} finally {
      setLoadingFollowing(false);
    }
  };

  // Check query parameters for userId on mount
  useEffect(() => {
    const targetUserId = searchParams.get("userId");
    if (targetUserId && token) {
      // Clear query params so reloads don't re-trigger
      setSearchParams({});
      
      const initiateChat = async () => {
        try {
          const res = await fetch(`${API}/messages/start/${targetUserId}`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` }
          });
          if (res.ok) {
            const data = await res.json();
            setActiveId(data.conversationId);
            setActiveRecipient(data.user);
            if (data.status === 'pending') {
              setViewMode("requests");
            } else {
              setViewMode("inbox");
            }
            fetchConversations();
          }
        } catch {}
      };
      initiateChat();
    } else if (token) {
      fetchConversations();
    }
  }, [token, searchParams]);

  useEffect(() => {
    if (showAddChatModal) {
      fetchFollowing();
    }
  }, [showAddChatModal]);

  // Search user as you type in Add Chat Modal
  useEffect(() => {
    if (!addChatSearchQuery.trim()) {
      setAddChatSearchResults([]);
      return;
    }
    const delay = setTimeout(async () => {
      setLoadingAddChatSearch(true);
      try {
        const res = await fetch(`${API}/profile/search?q=${encodeURIComponent(addChatSearchQuery)}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setAddChatSearchResults(data.filter(u => u.username !== user?.username));
        }
      } catch {} finally {
        setLoadingAddChatSearch(false);
      }
    }, 300);
    return () => clearTimeout(delay);
  }, [addChatSearchQuery, token, user]);

  const isRequestChat = requests.some(r => r.id === activeId);

  // Handle Socket Events for incoming messages
  useEffect(() => {
    if (!socket) return;
    
    const handleReceiveMessage = (newMessage) => {
      if (activeId === newMessage.conversationId) {
        setActiveMessages(prev => [...prev, newMessage]);
      }
      fetchConversations();
    };

    const handleReadReceipt = (data) => {
      if (activeId === data.conversationId) {
        setActiveMessages(prev => 
          prev.map(m => m.isMe ? { ...m, isRead: true } : m)
        );
      }
    };

    socket.on("receive_direct_message", handleReceiveMessage);
    socket.on("direct_message_read", handleReadReceipt);

    return () => {
      socket.off("receive_direct_message", handleReceiveMessage);
      socket.off("direct_message_read", handleReadReceipt);
    };
  }, [socket, activeId]);

  // Emit read receipt when activeMessages load or a new message arrives
  useEffect(() => {
    if (!activeId || !socket || !activeRecipient) return;

    socket.emit("mark_direct_message_read", {
      targetUserId: activeRecipient.id,
      conversationId: activeId,
      readerId: user.id
    });
  }, [activeId, activeMessages.length, socket, activeRecipient, user.id]);

  // Fetch messages when activeId changes
  useEffect(() => {
    if (!activeId) {
      setActiveMessages([]);
      return;
    }
    
    const fetchActiveMessages = async () => {
      setLoadingMessages(true);
      try {
        const res = await fetch(`${API}/messages/${activeId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setActiveMessages(data);
          scrollToBottom();
          fetchConversations();
        }
      } catch {} finally {
        setLoadingMessages(false);
      }
    };
    fetchActiveMessages();
  }, [activeId]);

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  };

  useEffect(() => {
    scrollToBottom();
  }, [activeMessages]);

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if ((!inputText.trim() && !attachedFile) || !activeRecipient) return;
    
    setSending(true);
    const targetUserId = activeRecipient.id;

    try {
      const formData = new FormData();
      formData.append("text", inputText.trim());
      if (attachedFile) formData.append("media", attachedFile);

      const res = await fetch(`${API}/messages/${targetUserId}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });

      if (res.ok) {
        const data = await res.json();
        
        const newMsg = {
          id: data.messageId,
          text: data.text,
          image: data.image,
          time: data.time,
          isMe: true,
          isRead: false,
          sender: { name: user.name, username: user.username, avatar_url: user.avatar_url }
        };

        setActiveMessages(prev => [...prev, newMsg]);
        setInputText("");
        setAttachedFile(null);
        setAttachedImagePreview(null);
        
        if (socket) {
          socket.emit("send_direct_message", {
            targetUserId,
            message: { ...newMsg, isMe: false, conversationId: activeId }
          });
        }
        fetchConversations();
      }
    } catch {} finally {
      setSending(false);
    }
  };

  const handleStartChat = async (targetUser) => {
    try {
      const res = await fetch(`${API}/messages/start/${targetUser.id}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setActiveId(data.conversationId);
        setActiveRecipient(data.user);
        if (data.status === 'pending') {
          setViewMode("requests");
        } else {
          setViewMode("inbox");
        }
        setShowAddChatModal(false);
        setAddChatSearchQuery("");
        fetchConversations();
      }
    } catch {}
  };

  const handleAcceptRequest = async () => {
    try {
      const res = await fetch(`${API}/messages/${activeId}/accept`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        fetchConversations();
        setViewMode("inbox");
      }
    } catch {}
  };

  const handleDeclineRequest = async () => {
    try {
      const res = await fetch(`${API}/messages/${activeId}/decline`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setActiveId(null);
        setActiveRecipient(null);
        fetchConversations();
      }
    } catch {}
  };

  const handleAttachmentClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setAttachedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => setAttachedImagePreview(reader.result);
      reader.readAsDataURL(file);
    }
  };

  const currentList = viewMode === "inbox" ? conversations : requests;
  const filteredList = currentList.filter(c =>
    c.user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.user.username.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="h-[calc(100vh-100px)] border border-[var(--border-default)] rounded-xl overflow-hidden flex bg-[var(--surface-primary)] shadow-sm animate-fadeIn">
      
      {/* 1. Conversations list */}
      <aside className={`relative w-full md:w-80 h-full border-r border-[var(--border-default)] flex flex-col shrink-0 ${activeId !== null ? "hidden md:flex" : "flex"}`}>
        <div className="p-4 border-b border-[var(--border-default)] flex items-center justify-between">
          <div className="flex items-center gap-2">
            {viewMode === "requests" && (
              <button 
                onClick={() => { setViewMode("inbox"); setSearchQuery(""); }} 
                className="p-1 rounded-full hover:bg-[var(--surface-secondary)] text-[var(--text-secondary)]"
                title="Back to inbox"
              >
                <svg className="w-4 h-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
              </button>
            )}
            <h1 className="text-sm font-semibold text-[var(--text-primary)]">
              {viewMode === "inbox" ? "Messages" : "Message Requests"}
            </h1>
          </div>
          
          {viewMode === "inbox" && (
            <button
              onClick={() => { setViewMode("requests"); setSearchQuery(""); }}
              className="text-[10px] font-semibold flex items-center gap-1.5 px-2 py-1 border border-[var(--border-default)] rounded-md text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)] transition-colors shrink-0"
            >
              Requests
              {requests.length > 0 && (
                <span className="w-4 h-4 rounded-full bg-brand-500 text-white text-[8px] font-bold flex items-center justify-center shrink-0">
                  {requests.length}
                </span>
              )}
            </button>
          )}
        </div>

        <div className="px-4 py-2 border-b border-[var(--border-default)]/60">
          <div className="relative flex items-center">
            <input
              type="text"
              placeholder={viewMode === "inbox" ? "Search messages..." : "Search requests..."}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded-md text-[var(--text-primary)] focus:outline-none focus:border-brand-500"
            />
            <svg className="absolute left-2.5 w-3.5 h-3.5 text-[var(--text-muted)]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-[var(--border-default)]/50 pb-16">
          {loadingList ? (
            <p className="text-xs text-[var(--text-muted)] text-center p-12">Loading...</p>
          ) : filteredList.map(c => (
            <button
              key={c.id}
              onClick={() => {
                setActiveId(c.id);
                setActiveRecipient(c.user);
              }}
              className={`w-full text-left p-4 flex items-center gap-3.5 transition-colors hover:bg-[var(--surface-secondary)] ${activeId === c.id ? 'bg-[var(--surface-secondary)]' : ''}`}
            >
              <div className="relative shrink-0">
                <Avatar name={c.user.name} src={c.user.avatar_url} size="md" />
                {c.user.online && (
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-success border-2 border-[var(--surface-primary)]" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1 mb-0.5">
                  <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{c.user.name}</p>
                  <span className="text-[9px] text-[var(--text-muted)] whitespace-nowrap">
                    {c.time ? new Date(c.time).toLocaleDateString(undefined, {month:'short', day:'numeric'}) : ''}
                  </span>
                </div>
                <p className={`text-[11px] truncate leading-relaxed ${c.unreadCount > 0 ? "font-semibold text-[var(--text-primary)]" : "text-[var(--text-secondary)]"}`}>
                  {c.lastMessage || "Started a conversation"}
                </p>
              </div>

              {c.unreadCount > 0 && (
                <span className="shrink-0 w-4 h-4 rounded-full bg-brand-500 text-white text-[9px] font-bold flex items-center justify-center">
                  {c.unreadCount}
                </span>
              )}
            </button>
          ))}
          {!loadingList && filteredList.length === 0 && (
            <p className="text-xs text-[var(--text-muted)] text-center p-12">
              {viewMode === "inbox" ? "No messages yet." : "No message requests yet."}
            </p>
          )}
        </div>

        {/* Floating Add Chat Button */}
        <div className="absolute bottom-4 right-4 z-20">
          <button
            onClick={() => setShowAddChatModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-brand-500 hover:bg-brand-600 text-white rounded-full shadow-lg text-xs font-semibold transition-all hover:scale-105"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            Add Chat
          </button>
        </div>
      </aside>

      {/* 2. Active Chat Viewport */}
      <section className={`flex-1 h-full flex flex-col bg-[var(--surface-secondary)] ${activeId !== null ? "flex" : "hidden md:flex"}`}>
        {activeRecipient ? (
          <>
            <div className="h-14 px-4 border-b border-[var(--border-default)] bg-[var(--surface-primary)] flex items-center gap-3 shrink-0">
              <button 
                onClick={() => {
                  setActiveId(null);
                  setActiveRecipient(null);
                }}
                className="md:hidden p-1.5 rounded-full hover:bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
              >
                <svg className="w-5 h-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" /></svg>
              </button>

              <div className="relative shrink-0">
                <Avatar name={activeRecipient.name} src={activeRecipient.avatar_url} size="sm" />
                {activeRecipient.online && (
                  <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-success border border-[var(--surface-primary)]" />
                )}
              </div>

              <div>
                <p className="text-xs font-semibold text-[var(--text-primary)]">{activeRecipient.name}</p>
                <p className="text-[9px] text-[var(--text-muted)]">@{activeRecipient.username}</p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 flex flex-col">
              {loadingMessages ? (
                <p className="text-xs text-center text-[var(--text-muted)]">Loading messages...</p>
              ) : activeMessages.map(m => (
                <div key={m.id} className={`flex ${m.isMe ? "justify-end" : "justify-start"} animate-fadeIn`}>
                  <div className={`max-w-[70%] rounded-xl px-3.5 py-2 text-xs leading-relaxed space-y-1.5 shadow-sm ${
                    m.isMe
                      ? "bg-brand-500 text-white rounded-tr-none"
                      : "bg-[var(--surface-primary)] text-[var(--text-primary)] rounded-tl-none border border-[var(--border-default)]"
                  }`}>
                    {m.image && (
                      <div className="rounded overflow-hidden max-w-sm max-h-48 border border-black/10 mt-1">
                        <img src={m.image} alt="Attachment" className="object-cover w-full h-full" />
                      </div>
                    )}
                    {m.text && <p className="whitespace-pre-wrap break-words">{m.text}</p>}
                    <div className={`flex items-center gap-1.5 justify-end text-[8px] ${m.isMe ? "text-white/70" : "text-[var(--text-muted)]"}`}>
                      <span>{new Date(m.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      {m.isMe && (
                        <span className="inline-block shrink-0">
                          {m.isRead ? (
                            <svg className="w-3.5 h-3.5 text-blue-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7M10 18l4 4L24 10" />
                            </svg>
                          ) : (
                            <svg className="w-3 h-3 text-white/70" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {isRequestChat ? (
              <div className="p-4 border-t border-[var(--border-default)] bg-[var(--surface-primary)] text-center space-y-3 shrink-0 z-10 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
                <p className="text-xs text-[var(--text-secondary)] font-medium">
                  Accept message request from <span className="font-bold text-[var(--text-primary)]">{activeRecipient.name}</span> to reply.
                </p>
                <div className="flex justify-center gap-3">
                  <button
                    onClick={handleDeclineRequest}
                    className="px-4 py-1.5 border border-red-500/20 text-red-500 hover:bg-red-500/5 text-xs font-semibold rounded"
                  >
                    Delete Request
                  </button>
                  <button
                    onClick={handleAcceptRequest}
                    className="px-5 py-1.5 bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold rounded shadow-sm"
                  >
                    Accept
                  </button>
                </div>
              </div>
            ) : (
              <div className="border-t border-[var(--border-default)] bg-[var(--surface-primary)] p-3 shrink-0">
                {attachedImagePreview && (
                  <div className="relative inline-block border border-[var(--border-default)] rounded-md overflow-hidden bg-[var(--surface-secondary)] p-1.5 mb-2 gap-2">
                    <div className="w-14 h-14 rounded overflow-hidden">
                      <img src={attachedImagePreview} alt="Preview" className="object-cover w-full h-full" />
                    </div>
                    <button
                      onClick={() => { setAttachedFile(null); setAttachedImagePreview(null); }}
                      type="button"
                      className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-black/60 hover:bg-black/80 rounded-full text-white text-[10px] flex items-center justify-center"
                    >✕</button>
                  </div>
                )}

                <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                  <input
                    type="file"
                    accept="image/*"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  
                  <button
                    type="button"
                    onClick={handleAttachmentClick}
                    className="p-2 rounded-full text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)] transition-colors shrink-0"
                    title="Attach image"
                  >
                    <svg className="w-5 h-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                  </button>

                  <input
                    type="text"
                    placeholder="Type a message..."
                    value={inputText}
                    onChange={e => setInputText(e.target.value)}
                    className="flex-1 px-3 py-2 bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded-md text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand-500"
                  />

                  <button
                    type="submit"
                    disabled={sending || (!inputText.trim() && !attachedFile)}
                    className="p-2 rounded-full bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white shadow shrink-0"
                  >
                    <svg className="w-4 h-4 transform rotate-45 translate-x-[-1px] translate-y-[1px]" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>
                  </button>
                </form>
              </div>
            )}
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-center p-8">
            <div>
              <div className="w-12 h-12 bg-[var(--surface-tertiary)] rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-[var(--text-muted)]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" /></svg>
              </div>
              <p className="text-sm font-semibold text-[var(--text-primary)]">Your Messages</p>
              <p className="text-xs text-[var(--text-muted)] mt-1">Select a conversation or request to start chatting.</p>
            </div>
          </div>
        )}
      </section>

      {/* Start Chat Modal */}
      {showAddChatModal && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/60 z-50 p-4 backdrop-blur-sm animate-fadeIn">
          <div className="bg-[var(--surface-primary)] border border-[var(--border-default)] rounded-xl max-w-sm w-full p-6 space-y-4 shadow-lg">
            <div className="flex items-center justify-between border-b border-[var(--border-default)] pb-2.5">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">New Conversation</h3>
              <button 
                onClick={() => { setShowAddChatModal(false); setAddChatSearchQuery(""); }}
                className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                ✕
              </button>
            </div>

            <div className="relative flex items-center">
              <input
                type="text"
                placeholder="Search by name or @username..."
                value={addChatSearchQuery}
                onChange={e => setAddChatSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-[var(--surface-secondary)] border border-[var(--border-default)] rounded-md text-[var(--text-primary)] focus:outline-none focus:border-brand-500"
              />
              <svg className="absolute left-2.5 w-3.5 h-3.5 text-[var(--text-muted)]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {addChatSearchQuery.trim() ? (
                loadingAddChatSearch ? (
                  <p className="text-xs text-[var(--text-muted)] text-center py-4">Searching...</p>
                ) : addChatSearchResults.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] text-center py-4">No users found.</p>
                ) : (
                  addChatSearchResults.map(u => (
                    <button
                      key={u.id}
                      onClick={() => handleStartChat(u)}
                      className="w-full flex items-center gap-2.5 p-2 rounded-lg border border-transparent hover:border-[var(--border-default)] hover:bg-[var(--surface-secondary)] text-left transition-all"
                    >
                      <Avatar name={u.name} src={u.avatar_url} size="sm" />
                      <div>
                        <p className="text-xs font-semibold text-[var(--text-primary)]">{u.name}</p>
                        <p className="text-[10px] text-[var(--text-muted)]">@{u.username}</p>
                      </div>
                    </button>
                  ))
                )
              ) : (
                <>
                  <p className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1">Your Following</p>
                  {loadingFollowing ? (
                    <p className="text-xs text-[var(--text-muted)] text-center py-4">Loading following...</p>
                  ) : followingList.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)] text-center py-4">You are not following anyone yet.</p>
                  ) : (
                    followingList.map(u => (
                      <button
                        key={u.id}
                        onClick={() => handleStartChat(u)}
                        className="w-full flex items-center gap-2.5 p-2 rounded-lg border border-transparent hover:border-[var(--border-default)] hover:bg-[var(--surface-secondary)] text-left transition-all"
                      >
                        <Avatar name={u.name} src={u.avatar_url} size="sm" />
                        <div>
                          <p className="text-xs font-semibold text-[var(--text-primary)]">{u.name}</p>
                          <p className="text-[10px] text-[var(--text-muted)]">@{u.username}</p>
                        </div>
                      </button>
                    ))
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}