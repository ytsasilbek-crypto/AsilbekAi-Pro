import React from 'react';
import { ChatSession } from '../types';

interface SettingsSidebarProps {
    isOpen: boolean;
    onClose: () => void;
    userName?: string | null;
    sessions: ChatSession[];
    currentSessionId: string;
    onNewChat: () => void;
    onSelectSession: (sessionId: string) => void;
    onDeleteSession: (sessionId: string, e: React.MouseEvent) => void;
    onLogout: () => void;
}

const SettingsSidebar: React.FC<SettingsSidebarProps> = ({ 
    isOpen, 
    onClose, 
    userName,
    sessions,
    currentSessionId,
    onNewChat,
    onSelectSession,
    onDeleteSession,
    onLogout
}) => {
    const displayName = userName || "Foydalanuvchi";
    const initial = displayName.charAt(0).toUpperCase();

    // Group sessions by time (bugun, kecha, oldinroq)
    const getGroupedSessions = () => {
        const today = new Date().toDateString();
        const yesterday = new Date(Date.now() - 86400000).toDateString();
        
        const grouped: { [key: string]: ChatSession[] } = {
            "Bugun": [],
            "Kecha": [],
            "Oldinroq": []
        };

        sessions.forEach(session => {
            const date = new Date(session.timestamp).toDateString();
            if (date === today) grouped["Bugun"].push(session);
            else if (date === yesterday) grouped["Kecha"].push(session);
            else grouped["Oldinroq"].push(session);
        });

        return grouped;
    };

    const groupedSessions = getGroupedSessions();

    return (
        <>
            {/* Backdrop */}
            {isOpen && (
                <div 
                    className="fixed inset-0 bg-black/60 z-40 transition-opacity"
                    onClick={onClose}
                />
            )}
            
            {/* Sidebar */}
            <div className={`fixed top-0 left-0 h-full w-80 bg-slate-950 border-r border-slate-800 z-50 transform transition-transform duration-300 ease-in-out flex flex-col ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
                
                {/* Header & New Chat Button */}
                <div className="p-4 border-b border-slate-800 flex flex-col gap-4">
                    <div className="flex items-center justify-between">
                         <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 flex items-center justify-center text-xs font-bold text-white">
                                {initial}
                            </div>
                            <span className="font-semibold text-white text-sm truncate max-w-[150px]">{displayName}</span>
                        </div>
                        <button onClick={onClose} className="text-slate-400 hover:text-white">
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>

                    <button 
                        onClick={() => {
                            onNewChat();
                            if (window.innerWidth < 768) onClose();
                        }}
                        className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white py-3 rounded-xl transition-all shadow-lg shadow-indigo-500/20 font-medium"
                    >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        Yangi suhbat
                    </button>
                </div>
                
                {/* Chat History List */}
                <div className="flex-1 overflow-y-auto p-2 custom-scrollbar">
                    {Object.entries(groupedSessions).map(([group, groupSessions]) => (
                        groupSessions.length > 0 && (
                            <div key={group} className="mb-4">
                                <h3 className="px-2 text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2 mt-2">{group}</h3>
                                <div className="space-y-1">
                                    {groupSessions.map(session => (
                                        <div 
                                            key={session.id}
                                            onClick={() => {
                                                onSelectSession(session.id);
                                                if (window.innerWidth < 768) onClose();
                                            }}
                                            className={`
                                                group flex items-center justify-between p-3 rounded-lg cursor-pointer transition-colors text-sm
                                                ${currentSessionId === session.id ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-900 hover:text-white'}
                                            `}
                                        >
                                            <div className="flex items-center gap-3 overflow-hidden">
                                                <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                                                </svg>
                                                <span className="truncate">{session.title}</span>
                                            </div>
                                            
                                            <button 
                                                onClick={(e) => onDeleteSession(session.id, e)}
                                                className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-red-400 p-1 transition-opacity"
                                                title="O'chirish"
                                            >
                                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                </svg>
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )
                    ))}
                    {sessions.length === 0 && (
                        <div className="text-center mt-10 text-slate-600 text-sm">
                            Hozircha tarix yo'q
                        </div>
                    )}
                </div>

                {/* Footer / Account / Logout */}
                <div className="p-4 border-t border-slate-800 bg-slate-950">
                     <button 
                        onClick={onLogout}
                        className="w-full py-2 text-sm text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors flex items-center gap-2 px-2"
                     >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                        </svg>
                        Hisobdan chiqish
                     </button>
                </div>
            </div>
        </>
    );
}

export default SettingsSidebar;