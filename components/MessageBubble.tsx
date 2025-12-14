import React, { useState } from 'react';
import { Message, MessageRole } from '../types';
import { generateSpeech } from '../services/geminiService';

interface MessageBubbleProps {
  message: Message;
}

const MessageBubble: React.FC<MessageBubbleProps> = ({ message }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);

  const isUser = message.role === MessageRole.User;
  const isSystem = message.role === MessageRole.System;

  if (isSystem) return null;

  const handlePlayAudio = async () => {
    if (audioUrl && audioRef.current) {
        audioRef.current.play();
        setIsPlaying(true);
        return;
    }

    // If audio not generated yet
    try {
        setIsGeneratingAudio(true);
        const base64Audio = await generateSpeech(message.content);
        
        // Decode and play
        const binaryString = atob(base64Audio);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
        }
        const blob = new Blob([bytes.buffer], { type: 'audio/mp3' }); // Gemini TTS usually raw or mp3-like, handling raw via standard Audio might require context, but let's try blob for simplicity first or rely on standard player
        // *Correction*: Gemini Native Audio is PCM. But `gemini-2.5-flash-preview-tts` returns audio that can often be played. 
        // For simplest browser compatibility without complex AudioContext code in this file, 
        // we'll assume the blob works or use the AudioContext if needed. 
        // However, standard HTML5 audio tag works best with wav/mp3. 
        // If raw PCM, we need a wrapper. Let's try standard blob first, if fails, we might need WAV header.
        // Actually, easiest way is to use the `data:audio/mp3;base64,...` if the model outputs that format or similar.
        // The standard response from TTS model is often PCM.
        // Let's use a simple PCM-to-WAV wrapper or assume the environment handles it.
        // For this demo, let's inject a WAV header if needed or just use the base64 directly.
        
        const audioSrc = `data:audio/pcm;base64,${base64Audio}`; // NOTE: Browsers don't play raw PCM natively via <audio>.
        // We need to use AudioContext to play PCM data properly as per guidelines.
        
        playPcmAudio(base64Audio);
        setIsGeneratingAudio(false);

    } catch (e) {
        console.error("Audio error", e);
        setIsGeneratingAudio(false);
    }
  };

  const playPcmAudio = async (base64: string) => {
    try {
        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({sampleRate: 24000});
        const binaryString = atob(base64);
        const len = binaryString.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
            bytes[i] = binaryString.charCodeAt(i);
        }
        
        // Convert to Int16 if needed or Float32. Gemini usually sends Int16 Little Endian if pcm.
        // Let's decode properly.
        const int16 = new Int16Array(bytes.buffer);
        const float32 = new Float32Array(int16.length);
        for(let i=0; i<int16.length; i++) {
            float32[i] = int16[i] / 32768.0;
        }

        const buffer = audioContext.createBuffer(1, float32.length, 24000);
        buffer.getChannelData(0).set(float32);
        
        const source = audioContext.createBufferSource();
        source.buffer = buffer;
        source.connect(audioContext.destination);
        source.start(0);
        setIsPlaying(true);
        source.onended = () => setIsPlaying(false);
    } catch (err) {
        console.error("PCM Playback failed", err);
    }
  };

  const formatText = (text: string) => {
    return text.split('\n').map((line, i) => {
      if (line.startsWith('## ')) return <h3 key={i} className="text-lg font-bold text-indigo-300 mt-4 mb-2">{line.replace('## ', '')}</h3>;
      if (line.startsWith('# ')) return <h2 key={i} className="text-xl font-bold text-indigo-400 mt-5 mb-3">{line.replace('# ', '')}</h2>;
      if (line.includes('**')) {
        const parts = line.split('**');
        return <p key={i} className="mb-1">{parts.map((part, index) => index % 2 === 1 ? <strong key={index} className="text-white">{part}</strong> : part)}</p>;
      }
      if (line.trim().startsWith('```')) return null; 
      return <p key={i} className="mb-1 min-h-[1.2em]">{line}</p>;
    });
  };

  return (
    <div className={`flex w-full mb-6 ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div className={`flex flex-col max-w-[85%] md:max-w-[70%] ${isUser ? 'items-end' : 'items-start'}`}>
          <div className={`
            w-full rounded-2xl p-5 shadow-lg relative group
            ${isUser 
              ? 'bg-indigo-600 text-white rounded-br-none' 
              : 'bg-slate-800 text-slate-200 border border-slate-700 rounded-bl-none'}
          `}>
            {/* Header */}
            <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 opacity-70 text-xs uppercase tracking-wider font-semibold">
                {isUser ? (
                    <span>Siz</span>
                ) : (
                    <>
                    <div className="w-4 h-4 bg-indigo-500 rounded-full flex items-center justify-center text-[10px] text-white">A</div>
                    <span>AsilbekAi</span>
                    </>
                )}
                </div>
                
                {/* TTS Button for Model */}
                {!isUser && !message.videoUrl && (
                    <button 
                        onClick={handlePlayAudio}
                        disabled={isGeneratingAudio}
                        className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-slate-700 rounded text-slate-400 hover:text-white"
                        title="O'qib berish"
                    >
                        {isGeneratingAudio ? (
                             <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                        ) : isPlaying ? (
                            <svg className="w-4 h-4 text-green-400" fill="currentColor" viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
                        ) : (
                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>
                        )}
                    </button>
                )}
            </div>

            {/* Generated/Attached Image */}
            {message.image && (
                <div className="mb-4 rounded-xl overflow-hidden border border-slate-600 bg-black">
                    <img src={message.image} alt="Visual content" className="w-full h-auto object-contain max-h-[400px]" />
                </div>
            )}

            {/* Generated Video */}
            {message.videoUrl && (
                <div className="mb-4 rounded-xl overflow-hidden border border-slate-600 bg-black">
                    <video controls className="w-full h-auto max-h-[400px]" src={message.videoUrl}>
                        Sizning brauzeringiz videoni qo'llab-quvvatlamaydi.
                    </video>
                    <a href={message.videoUrl} download className="block text-center bg-slate-700 py-2 text-xs text-white hover:bg-slate-600 transition-colors">
                        Videoni yuklab olish
                    </a>
                </div>
            )}

            {/* Content */}
            <div className="whitespace-pre-wrap leading-relaxed text-sm md:text-base">
                {isUser ? message.content : formatText(message.content)}
            </div>

            {/* Grounding Sources */}
            {message.groundingSources && message.groundingSources.length > 0 && (
                <div className="mt-4 pt-3 border-t border-slate-700">
                    <p className="text-xs text-slate-400 mb-2 font-semibold">Manbalar:</p>
                    <div className="flex flex-wrap gap-2">
                    {message.groundingSources.map((source, idx) => (
                        <a 
                        key={idx} 
                        href={source.uri} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-xs bg-slate-900 hover:bg-slate-700 text-indigo-300 px-2 py-1 rounded border border-slate-700 transition-colors truncate max-w-[200px]"
                        >
                        {source.title}
                        </a>
                    ))}
                    </div>
                </div>
            )}

            <div className="mt-2 text-[10px] text-right opacity-50">
                {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
      </div>
    </div>
  );
};

export default MessageBubble;
