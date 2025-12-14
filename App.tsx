import React, { useState, useRef, useEffect } from 'react';
import { Message, MessageRole, ChatState, Attachment, ChatSession } from './types';
import { generateTextResponse, generateImageResponse, generateVideoResponse } from './services/geminiService';
import MessageBubble from './components/MessageBubble';
import InputArea from './components/InputArea';
import SettingsSidebar from './components/SettingsSidebar';
import OnboardingModal from './components/OnboardingModal';

const App: React.FC = () => {
  const [userName, setUserName] = useState<string | null>(null);
  
  // Stores all chat sessions
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  // Tracks current active session ID
  const [currentSessionId, setCurrentSessionId] = useState<string>('');

  const [chatState, setChatState] = useState<ChatState>({
    messages: [],
    isLoading: false,
    isSettingsOpen: false
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // --- INITIALIZATION ---

  useEffect(() => {
    // 1. Load User
    const storedName = localStorage.getItem('asilbekAi_userName');
    if (storedName) setUserName(storedName);

    // 2. Load Sessions
    const storedSessions = localStorage.getItem('asilbekAi_sessions');
    let parsedSessions: ChatSession[] = [];
    
    if (storedSessions) {
      try {
        parsedSessions = JSON.parse(storedSessions).map((s: any) => ({
          ...s,
          timestamp: new Date(s.timestamp),
          messages: s.messages.map((m: any) => ({
            ...m,
            timestamp: new Date(m.timestamp)
          }))
        }));
      } catch (e) {
        console.error("Failed to parse sessions", e);
      }
    }

    // 3. Set Initial State
    if (parsedSessions.length > 0) {
       // Sort by newest first
       parsedSessions.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
       setSessions(parsedSessions);
       
       // Load most recent or saved current ID
       const savedCurrentId = localStorage.getItem('asilbekAi_currentSessionId');
       const sessionToLoad = parsedSessions.find(s => s.id === savedCurrentId) || parsedSessions[0];
       
       setCurrentSessionId(sessionToLoad.id);
       setChatState(prev => ({ ...prev, messages: sessionToLoad.messages }));
    } else {
       // Create first default session
       createNewSession(storedName);
    }
  }, []);

  // --- PERSISTENCE ---

  useEffect(() => {
    if (sessions.length > 0) {
        localStorage.setItem('asilbekAi_sessions', JSON.stringify(sessions));
    }
  }, [sessions]);

  useEffect(() => {
    if (currentSessionId) {
        localStorage.setItem('asilbekAi_currentSessionId', currentSessionId);
    }
  }, [currentSessionId]);

  // --- SESSION MANAGEMENT ---

  const getWelcomeMessage = (name?: string | null): Message => ({
    id: 'welcome',
    role: MessageRole.Model,
    content: `Salom${name ? ', ' + name : ''}! Men AsilbekAi. \nSizga qanday yordam bera olaman?`,
    timestamp: new Date()
  });

  const createNewSession = (name?: string | null) => {
    const newId = Date.now().toString();
    const welcomeMsg = getWelcomeMessage(name || userName);
    
    const newSession: ChatSession = {
        id: newId,
        title: 'Yangi suhbat',
        messages: [welcomeMsg],
        timestamp: new Date()
    };

    setSessions(prev => [newSession, ...prev]);
    setCurrentSessionId(newId);
    setChatState(prev => ({ ...prev, messages: [welcomeMsg], isSettingsOpen: false }));
  };

  const handleSelectSession = (sessionId: string) => {
    const session = sessions.find(s => s.id === sessionId);
    if (session) {
        setCurrentSessionId(sessionId);
        setChatState(prev => ({ ...prev, messages: session.messages, isSettingsOpen: false }));
    }
  };

  const handleDeleteSession = (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updatedSessions = sessions.filter(s => s.id !== sessionId);
    setSessions(updatedSessions);
    
    // If deleted current session
    if (currentSessionId === sessionId) {
        if (updatedSessions.length > 0) {
            setCurrentSessionId(updatedSessions[0].id);
            setChatState(prev => ({ ...prev, messages: updatedSessions[0].messages }));
        } else {
            createNewSession(userName);
        }
    }
    // Update local storage immediately for deletion
    localStorage.setItem('asilbekAi_sessions', JSON.stringify(updatedSessions));
  };

  const updateCurrentSession = (newMessages: Message[], titleUpdate?: string) => {
     setSessions(prevSessions => prevSessions.map(session => {
        if (session.id === currentSessionId) {
            return {
                ...session,
                messages: newMessages,
                title: titleUpdate || session.title,
                timestamp: new Date() // Update timestamp to move to top
            };
        }
        return session;
     }).sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime()));
  };

  // --- ONBOARDING ---

  const handleOnboardingSave = (firstName: string, lastName: string) => {
    const fullName = `${firstName} ${lastName}`;
    localStorage.setItem('asilbekAi_userName', fullName);
    setUserName(fullName);
    
    // Refresh current welcome message
    const updatedMessages = chatState.messages.map(msg => 
        msg.id === 'welcome' ? getWelcomeMessage(fullName) : msg
    );
    setChatState(prev => ({ ...prev, messages: updatedMessages }));
    updateCurrentSession(updatedMessages);
  };

  const handleLogout = () => {
    localStorage.removeItem('asilbekAi_userName');
    localStorage.removeItem('asilbekAi_sessions');
    localStorage.removeItem('asilbekAi_currentSessionId');
    window.location.reload();
  };

  // --- CHAT LOGIC ---

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [chatState.messages, chatState.isLoading]);

  const handleSend = async (text: string, attachment?: Attachment) => {
    // 1. Prepare User Message
    let userContent = text;
    if (attachment && !text) {
        userContent = attachment.file.name + " (Fayl)";
    }
    
    // Check for video intent
    const isVideoRequest = attachment && attachment.mimeType.startsWith('image/') && 
                           (text.toLowerCase().includes('video') || 
                            text.toLowerCase().includes('harakat') || 
                            text.toLowerCase().includes('animate'));
    
    const userMessage: Message = {
      id: Date.now().toString(),
      role: MessageRole.User,
      content: userContent,
      image: attachment && attachment.mimeType.startsWith('image/') ? attachment.previewUrl : undefined,
      timestamp: new Date()
    };

    // 2. Update State & Session immediately with User Message
    const messagesWithUser = [...chatState.messages, userMessage];
    setChatState(prev => ({
      ...prev,
      messages: messagesWithUser,
      isLoading: true
    }));

    // Update session title if it's the first real interaction
    const currentSession = sessions.find(s => s.id === currentSessionId);
    let newTitle = undefined;
    if (currentSession && currentSession.messages.length <= 1) {
        newTitle = userContent.slice(0, 30) + (userContent.length > 30 ? '...' : '');
    }
    updateCurrentSession(messagesWithUser, newTitle);

    try {
      let responseMessage: Message;
      const timestamp = new Date();
      const id = (Date.now() + 1).toString();

      // CASE 1: Image to Video (Veo)
      if (isVideoRequest && attachment) {
         const videoUri = await generateVideoResponse(text || "Animate this image", attachment.base64, attachment.mimeType);
         responseMessage = {
             id,
             role: MessageRole.Model,
             content: "Mana, siz so'ragan video:",
             videoUrl: videoUri,
             timestamp
         };
      } 
      // CASE 2: Image Generation
      else if (text.toLowerCase().includes("rasm chiz") || text.toLowerCase().includes("create image")) {
        const { text: caption, image } = await generateImageResponse(text);
        responseMessage = {
          id,
          role: MessageRole.Model,
          content: caption,
          image: image,
          timestamp
        };
      } 
      // CASE 3: Text / Multimodal
      else {
        const history = chatState.messages.slice(-10).map(m => ({
          role: m.role === MessageRole.User ? 'user' : 'model',
          parts: [{ text: m.content }] 
        }));

        const { text: responseText, groundingSources } = await generateTextResponse(
            text, 
            history, 
            attachment ? { base64: attachment.base64, mimeType: attachment.mimeType } : undefined,
            userName || undefined
        );
        
        responseMessage = {
          id,
          role: MessageRole.Model,
          content: responseText,
          groundingSources: groundingSources,
          timestamp
        };
      }

      // 3. Update State & Session with AI Response
      const finalMessages = [...messagesWithUser, responseMessage];
      setChatState(prev => ({
        ...prev,
        messages: finalMessages,
        isLoading: false
      }));
      updateCurrentSession(finalMessages);

    } catch (error: any) {
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: MessageRole.Model,
        content: `Kechirasiz, xatolik yuz berdi: ${error.message}`,
        isError: true,
        timestamp: new Date()
      };
      
      const finalMessagesWithError = [...messagesWithUser, errorMessage];
      setChatState(prev => ({
        ...prev,
        messages: finalMessagesWithError,
        isLoading: false
      }));
      updateCurrentSession(finalMessagesWithError);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-slate-900 text-slate-100 overflow-hidden font-sans">
      
      {/* Onboarding Modal */}
      {!userName && <OnboardingModal onSave={handleOnboardingSave} />}

      <SettingsSidebar 
        isOpen={chatState.isSettingsOpen} 
        onClose={() => setChatState(prev => ({ ...prev, isSettingsOpen: false }))} 
        userName={userName}
        sessions={sessions}
        currentSessionId={currentSessionId}
        onNewChat={() => createNewSession(userName)}
        onSelectSession={handleSelectSession}
        onDeleteSession={handleDeleteSession}
        onLogout={handleLogout}
      />

      {/* Header */}
      <header className="flex-none p-4 border-b border-slate-800 bg-slate-900/90 backdrop-blur-sm z-10 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button 
             onClick={() => setChatState(prev => ({ ...prev, isSettingsOpen: true }))}
             className="text-slate-400 hover:text-white transition-colors p-2 hover:bg-slate-800 rounded-lg"
          >
             <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
             </svg>
          </button>
          
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
                <span className="text-white font-bold text-xl">A</span>
            </div>
            <div>
                <h1 className="font-bold text-lg tracking-tight">AsilbekAi</h1>
                <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                <span className="text-xs text-slate-400">Professional</span>
                </div>
            </div>
          </div>
        </div>
        
        {/* New Chat Shortcut (Desktop) */}
        <div className="hidden sm:flex items-center gap-3">
             <button 
                onClick={() => createNewSession(userName)}
                className="text-slate-400 hover:text-white hover:bg-slate-800 p-2 rounded-lg transition-colors"
                title="Yangi suhbat"
             >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
             </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-800 px-3 py-1 rounded-full border border-slate-700">
               <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/></svg>
               Google Apps
            </div>
        </div>
      </header>

      {/* Chat Area */}
      <main className="flex-1 overflow-y-auto p-4 pb-40 w-full max-w-4xl mx-auto custom-scrollbar">
        {chatState.messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}
        
        {chatState.isLoading && (
          <div className="flex justify-start w-full mb-6">
             <div className="bg-slate-800 border border-slate-700 rounded-2xl rounded-bl-none p-4 shadow-lg flex items-center gap-3">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0s' }}></div>
                  <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  <div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
                </div>
                <span className="text-sm text-slate-400">
                   AsilbekAi o'ylamoqda...
                </span>
             </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </main>

      {/* Input Area */}
      <InputArea 
        onSend={handleSend} 
        isLoading={chatState.isLoading} 
      />

    </div>
  );
};

export default App;