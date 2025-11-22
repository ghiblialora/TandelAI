
import React, { useState, useEffect, useRef } from 'react';
import Sidebar from './components/Sidebar';
import MessageBubble from './components/MessageBubble';
import InputArea from './components/InputArea';
import CameraModal from './components/CameraModal';
import AuthModal from './components/AuthModal';
import ShareModal from './components/ShareModal';
import { Message, Role, Attachment, ChatSession, UserProfile } from './types';
import { streamGeminiResponse, generateTitle } from './services/geminiService';
import { auth } from './services/firebase';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { v4 as uuidv4 } from 'uuid';

const App: React.FC = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isDark, setIsDark] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  
  // Share State
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  
  // Auth State
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authView, setAuthView] = useState<'login' | 'signup'>('login');

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load Sessions from LocalStorage on mount
  useEffect(() => {
    const savedSessions = localStorage.getItem('tandel_sessions');
    if (savedSessions) {
      try {
        setSessions(JSON.parse(savedSessions));
      } catch (e) {
        console.error("Failed to load sessions", e);
      }
    }
  }, []);

  // Save Sessions to LocalStorage whenever they change
  useEffect(() => {
    if (sessions.length > 0) {
      localStorage.setItem('tandel_sessions', JSON.stringify(sessions));
    }
  }, [sessions]);

  // Load Messages for current session
  useEffect(() => {
    if (currentSessionId) {
      const savedMessages = localStorage.getItem(`tandel_msg_${currentSessionId}`);
      if (savedMessages) {
        try {
          setMessages(JSON.parse(savedMessages));
        } catch (e) {
          setMessages([]);
        }
      } else {
        setMessages([]);
      }
    } else {
      setMessages([]);
    }
  }, [currentSessionId]);

  // Save Messages to LocalStorage
  useEffect(() => {
    if (currentSessionId && messages.length > 0) {
      localStorage.setItem(`tandel_msg_${currentSessionId}`, JSON.stringify(messages));
    }
  }, [messages, currentSessionId]);

  // Theme toggle
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  // Listen for Auth Changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (currentUser) {
        setUser({
          uid: currentUser.uid,
          email: currentUser.email,
          displayName: currentUser.displayName,
          photoURL: currentUser.photoURL
        });
      } else {
        setUser(null);
      }
    });
    return () => unsubscribe();
  }, []);

  // Scroll to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const createNewChat = () => {
    setMessages([]);
    setCurrentSessionId(null);
    if (window.innerWidth < 768) setIsSidebarOpen(false);
  };

  const handleSelectSession = (id: string) => {
    if (id === currentSessionId) return;
    setCurrentSessionId(id);
    if (window.innerWidth < 768) setIsSidebarOpen(false);
  };

  const handleDeleteSession = (id: string) => {
    setSessions(prev => prev.filter(s => s.id !== id));
    localStorage.removeItem(`tandel_msg_${id}`);
    if (currentSessionId === id) {
      createNewChat();
    }
  };

  const handlePinSession = (id: string) => {
    setSessions(prev => prev.map(s => 
      s.id === id ? { ...s, pinned: !s.pinned } : s
    ));
  };

  const handleRenameSession = (id: string) => {
    const session = sessions.find(s => s.id === id);
    if (!session) return;
    
    const newTitle = window.prompt("Enter new chat name:", session.title);
    if (newTitle && newTitle.trim()) {
      setSessions(prev => prev.map(s => 
        s.id === id ? { ...s, title: newTitle.trim() } : s
      ));
    }
  };

  const handleCameraCapture = async (file: File) => {
    const base64 = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
    });
    
    const attachment: Attachment = {
      file,
      previewUrl: URL.createObjectURL(file),
      base64,
      mimeType: file.type
    };
    
    handleSendMessage("", [attachment]);
  };

  const handleSendMessage = async (text: string, attachments: Attachment[]) => {
    const userMsgId = uuidv4();
    const newUserMessage: Message = {
      id: userMsgId,
      role: Role.USER,
      text: text,
      attachments: attachments,
      timestamp: Date.now()
    };

    const updatedMessages = [...messages, newUserMessage];
    setMessages(updatedMessages);
    setIsLoading(true);

    // Create session if new
    let sessionId = currentSessionId;
    if (!sessionId) {
      sessionId = uuidv4();
      setCurrentSessionId(sessionId);
      const title = await generateTitle(text || "New Image Chat");
      
      const newSession: ChatSession = {
        id: sessionId!,
        title,
        preview: text.slice(0, 30) + "...",
        updatedAt: Date.now(),
        pinned: false
      };
      
      setSessions(prev => [newSession, ...prev]);
      
      // Immediately save new session msg to LS
      localStorage.setItem(`tandel_msg_${sessionId}`, JSON.stringify([newUserMessage]));
    }

    const botMsgId = uuidv4();
    const initialBotMessage: Message = {
      id: botMsgId,
      role: Role.MODEL,
      text: '',
      isStreaming: true,
      timestamp: Date.now()
    };
    setMessages(prev => [...prev, initialBotMessage]);

    try {
      const history = updatedMessages.map(m => ({
        role: m.role === Role.USER ? 'user' : 'model',
        parts: [{ text: m.text }] 
      }));

      await streamGeminiResponse(
        text, 
        attachments, 
        history, 
        (chunkText) => {
          setMessages(prev => prev.map(msg => 
            msg.id === botMsgId ? { ...msg, text: chunkText } : msg
          ));
        }
      );
    } catch (error) {
      setMessages(prev => prev.map(msg => 
        msg.id === botMsgId ? { ...msg, text: "**Error:** Failed to generate response. Please try again." } : msg
      ));
    } finally {
      setIsLoading(false);
      setMessages(prev => prev.map(msg => 
        msg.id === botMsgId ? { ...msg, isStreaming: false } : msg
      ));
    }
  };

  const openLogin = () => {
    setAuthView('login');
    setIsAuthModalOpen(true);
  };

  const openSignup = () => {
    setAuthView('signup');
    setIsAuthModalOpen(true);
  };

  const handleSignOut = async () => {
     await signOut(auth);
  };

  const handleShare = (sessionId?: string) => {
    setShareUrl(window.location.href);
    setIsShareModalOpen(true);
  };

  // Sort sessions: Pinned first, then by date descending
  const sortedSessions = [...sessions].sort((a, b) => {
    if (a.pinned && !b.pinned) return -1;
    if (!a.pinned && b.pinned) return 1;
    return b.updatedAt - a.updatedAt;
  });

  return (
    <div className="flex h-screen overflow-hidden bg-[#212121]">
      <Sidebar 
        sessions={sortedSessions}
        currentSessionId={currentSessionId}
        onNewChat={createNewChat}
        onSelectSession={handleSelectSession}
        isOpen={isSidebarOpen}
        toggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
        user={user}
        onSignIn={openLogin}
        onSignOut={handleSignOut}
        onShare={handleShare}
        onDeleteSession={handleDeleteSession}
        onPin={handlePinSession}
        onRename={handleRenameSession}
      />

      <main className="flex-1 flex flex-col h-full relative bg-white dark:bg-[#212121] transition-colors">
        {/* Top Bar */}
        <header className="h-14 flex items-center justify-between px-4 flex-shrink-0 z-10">
          <div className="flex items-center gap-3">
             <button 
              onClick={() => setIsSidebarOpen(true)}
              className="md:hidden p-2 -ml-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>
            </button>
            <button className="flex items-center gap-2 px-3 py-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-[#2f2f2f] transition-colors text-gray-700 dark:text-gray-200 font-medium text-lg">
              Tandel AI <span className="opacity-50">2.5</span>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="opacity-50"><path d="m6 9 6 6 6-6"/></svg>
            </button>
          </div>
          <div className="flex items-center gap-2">
             {/* Share Button */}
             <button 
               onClick={() => handleShare(currentSessionId || undefined)}
               className="p-2 text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-[#2f2f2f] rounded-lg transition-colors"
               title="Share chat"
             >
               <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                 <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path>
                 <polyline points="16 6 12 2 8 6"></polyline>
                 <line x1="12" y1="2" x2="12" y2="15"></line>
               </svg>
             </button>

             <button 
              onClick={() => setIsDark(!isDark)}
              className="p-2 text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-[#2f2f2f] rounded-lg transition-colors"
              title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {isDark ? (
                 <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>
              ) : (
                 <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>
              )}
            </button>

             {!user && (
               <>
                <button 
                  onClick={openLogin}
                  className="ml-2 px-3 py-1.5 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-[#2f2f2f] rounded-lg transition-colors"
                >
                    Log in
                </button>
                <button 
                  onClick={openSignup}
                  className="px-3 py-1.5 text-sm font-medium bg-gray-900 dark:bg-white text-white dark:text-black rounded-lg hover:opacity-90 transition-opacity"
                >
                    Sign up
                </button>
               </>
             )}
          </div>
        </header>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto scroll-smooth">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center px-4 text-center">
              <div className="mb-8 p-4 bg-white dark:bg-white/5 rounded-2xl shadow-sm ring-1 ring-black/5 dark:ring-white/5">
                 <span className="text-4xl">◎</span>
              </div>
              <h2 className="text-2xl font-medium text-gray-900 dark:text-white mb-8">What can I help with?</h2>
              
              {/* Suggestion Chips */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-2xl w-full">
                  {['Summarize a complex document', 'Generate creative story ideas', 'Explain complex code', 'Draft a professional email'].map((suggestion, idx) => (
                      <button 
                        key={idx} 
                        onClick={() => handleSendMessage(suggestion, [])}
                        className="p-3 text-left text-sm text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-white/10 rounded-xl hover:bg-gray-50 dark:hover:bg-white/5 transition-colors"
                      >
                          {suggestion}
                      </button>
                  ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col pb-4 pt-4">
              {messages.map(msg => (
                <MessageBubble key={msg.id} message={msg} />
              ))}
              {isLoading && messages[messages.length - 1]?.role !== Role.MODEL && (
                <div className="w-full max-w-3xl mx-auto px-4 py-4">
                    <div className="flex items-center gap-3 text-gray-500 dark:text-gray-400">
                       <div className="w-8 h-8 rounded-full border border-gray-200 dark:border-white/10 flex items-center justify-center bg-white dark:bg-transparent">
                           <span className="text-sm animate-spin">◎</span>
                       </div>
                       <span className="text-sm">Tandel AI is thinking...</span>
                    </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Area Container */}
        <div className="flex-shrink-0">
           <InputArea 
            onSendMessage={handleSendMessage} 
            isLoading={isLoading} 
            onOpenCamera={() => setIsCameraOpen(true)}
           />
        </div>
      </main>

      <CameraModal 
        isOpen={isCameraOpen} 
        onClose={() => setIsCameraOpen(false)} 
        onCapture={handleCameraCapture} 
      />
      
      <AuthModal 
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialView={authView}
      />

      <ShareModal 
        isOpen={isShareModalOpen} 
        onClose={() => setIsShareModalOpen(false)} 
        url={shareUrl} 
      />
    </div>
  );
};

export default App;
