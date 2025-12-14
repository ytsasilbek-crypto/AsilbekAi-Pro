import React, { useState, useRef, useEffect } from 'react';
import { Attachment } from '../types';

interface InputAreaProps {
  onSend: (text: string, attachment?: Attachment) => void;
  isLoading: boolean;
}

const InputArea: React.FC<InputAreaProps> = ({ onSend, isLoading }) => {
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState<Attachment | undefined>(undefined);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSend = () => {
    if ((input.trim() || attachment) && !isLoading) {
      onSend(input, attachment);
      setInput('');
      setAttachment(undefined);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  };

  const handleFileClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        // Strip prefix for API usage later, but keep full for preview
        const base64Data = base64String.split(',')[1];
        
        setAttachment({
          file,
          previewUrl: URL.createObjectURL(file),
          base64: base64Data,
          mimeType: file.type
        });
      };
      reader.readAsDataURL(file);
    }
    // Reset value so same file can be selected again
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const removeAttachment = () => {
    setAttachment(undefined);
  };

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 150)}px`;
    }
  }, [input]);

  return (
    <div className="fixed bottom-0 left-0 w-full bg-slate-900/90 backdrop-blur-xl border-t border-slate-700 p-4 z-50">
      <div className="max-w-4xl mx-auto">
        
        {attachment && (
          <div className="flex items-center gap-3 mb-3 p-2 bg-slate-800 rounded-xl border border-slate-600 inline-block">
            <div className="relative w-16 h-16 rounded-lg overflow-hidden bg-slate-900">
               {attachment.mimeType.startsWith('image/') ? (
                   <img src={attachment.previewUrl} alt="Preview" className="w-full h-full object-cover" />
               ) : (
                   <div className="flex items-center justify-center h-full text-slate-400">FILE</div>
               )}
            </div>
            <div className="flex flex-col">
                <span className="text-xs text-slate-300 max-w-[150px] truncate">{attachment.file.name}</span>
                <button onClick={removeAttachment} className="text-xs text-red-400 hover:text-red-300 text-left mt-1">O'chirish</button>
            </div>
          </div>
        )}

        <div className="relative flex items-end gap-2 bg-slate-800 rounded-3xl border border-slate-600 shadow-2xl focus-within:ring-2 focus-within:ring-indigo-500/50 transition-all p-2">
          
          {/* File Input (Hidden) */}
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileChange} 
            className="hidden" 
            accept="image/*"
          />

          {/* Plus Button */}
          <button 
            onClick={handleFileClick}
            disabled={isLoading}
            className="mb-1 ml-1 p-2 rounded-full bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors flex-shrink-0"
            title="Fayl qo'shish"
          >
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
          </button>

          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Xabar yozing..."
            className="w-full bg-transparent text-slate-100 placeholder-slate-400 text-sm md:text-base p-3 max-h-[150px] resize-none focus:outline-none scrollbar-hide"
            rows={1}
            disabled={isLoading}
          />
          
          <button
            onClick={handleSend}
            disabled={(!input.trim() && !attachment) || isLoading}
            className={`
              mb-1 mr-1 p-3 rounded-full flex items-center justify-center transition-all flex-shrink-0
              ${(!input.trim() && !attachment) || isLoading 
                ? 'bg-slate-700 text-slate-500 cursor-not-allowed' 
                : 'bg-white text-slate-900 hover:bg-slate-200 shadow-lg'}
            `}
          >
            {isLoading ? (
              <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            ) : (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 10l7-7m0 0l7 7m-7-7v18" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default InputArea;
