import React, { useState, useRef, useEffect } from 'react';
import { Attachment } from '../types';

interface InputAreaProps {
  onSendMessage: (text: string, attachments: Attachment[]) => void;
  isLoading: boolean;
  onOpenCamera: () => void;
}

const InputArea: React.FC<InputAreaProps> = ({ onSendMessage, isLoading, onOpenCamera }) => {
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Handle outside click for menu
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 200) + 'px';
    }
  }, [text]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newAttachments: Attachment[] = [];
      for (let i = 0; i < e.target.files.length; i++) {
        const file = e.target.files[i];
        const base64 = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(file);
        });
        
        newAttachments.push({
          file,
          previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : '',
          base64,
          mimeType: file.type
        });
      }
      setAttachments(prev => [...prev, ...newAttachments]);
      setIsMenuOpen(false);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  const handleSend = () => {
    if ((text.trim() || attachments.length > 0) && !isLoading) {
      onSendMessage(text, attachments);
      setText('');
      setAttachments([]);
      if (textareaRef.current) textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="w-full max-w-3xl mx-auto px-4 pb-4">
      <div className="relative flex flex-col w-full bg-[#f4f4f4] dark:bg-[#2f2f2f] rounded-[26px] p-2">
        
        {/* Attachment Previews */}
        {attachments.length > 0 && (
          <div className="flex gap-3 px-3 pt-2 pb-1 overflow-x-auto">
            {attachments.map((att, index) => (
              <div key={index} className="relative group flex-shrink-0 w-14 h-14 rounded-xl overflow-hidden border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800">
                {att.previewUrl ? (
                   <img src={att.previewUrl} alt="preview" className="w-full h-full object-cover" />
                ) : (
                   <div className="w-full h-full flex items-center justify-center text-xs text-gray-500 uppercase">{att.file.name.split('.').pop()}</div>
                )}
                <button 
                  onClick={() => removeAttachment(index)}
                  className="absolute top-0.5 right-0.5 bg-black/60 text-white rounded-full p-0.5 hover:bg-black/80 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                  </svg>
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Input Controls Row */}
        <div className="flex items-end gap-2 px-2">
            
            {/* Attach Button */}
            <div className="relative pb-1.5" ref={menuRef}>
                <button 
                    onClick={() => setIsMenuOpen(!isMenuOpen)}
                    className="p-2 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-200 dark:hover:bg-gray-700/50 rounded-full transition-all"
                    title="Add attachment"
                >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                         <path d="M12 5V19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                         <path d="M5 12H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                </button>

                {isMenuOpen && (
                    <div className="absolute bottom-full left-0 mb-2 w-56 bg-white dark:bg-[#2f2f2f] rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 overflow-hidden z-50 py-1.5 animate-in fade-in slide-in-from-bottom-2 duration-200">
                        <button 
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full px-4 py-3 text-left text-sm hover:bg-gray-100 dark:hover:bg-gray-700/50 flex items-center gap-3 text-gray-700 dark:text-gray-200 transition-colors"
                        >
                            <svg width="18" height="18" viewBox="0 0 20 20" fill="none"><path d="M6 15H14V17H6V15Z" fill="currentColor"/><path d="M10 3V13M10 3L7 6M10 3L13 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                            Upload file
                        </button>
                        <button 
                        onClick={() => imageInputRef.current?.click()}
                        className="w-full px-4 py-3 text-left text-sm hover:bg-gray-100 dark:hover:bg-gray-700/50 flex items-center gap-3 text-gray-700 dark:text-gray-200 transition-colors"
                        >
                            <svg width="18" height="18" viewBox="0 0 20 20" fill="none"><rect x="2.5" y="4.5" width="15" height="11" rx="2" stroke="currentColor" strokeWidth="1.5"/><circle cx="7" cy="9" r="1.5" fill="currentColor"/><path d="M11 10L14 7L17 12H9L11 10Z" fill="currentColor"/></svg>
                            Upload image
                        </button>
                        <button 
                        onClick={() => { setIsMenuOpen(false); onOpenCamera(); }}
                        className="w-full px-4 py-3 text-left text-sm hover:bg-gray-100 dark:hover:bg-gray-700/50 flex items-center gap-3 text-gray-700 dark:text-gray-200 transition-colors"
                        >
                            <svg width="18" height="18" viewBox="0 0 20 20" fill="none"><path d="M4 7H16V15H4V7Z" stroke="currentColor" strokeWidth="1.5"/><path d="M7 7L8.5 5H11.5L13 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/><circle cx="10" cy="11" r="2.5" stroke="currentColor" strokeWidth="1.5"/></svg>
                            Capture photo
                        </button>
                    </div>
                )}
            </div>

            {/* Text Area */}
            <textarea
                ref={textareaRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Message Tandel AI..."
                rows={1}
                className="flex-1 max-h-[200px] py-3.5 bg-transparent border-0 focus:ring-0 resize-none outline-none text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 text-base"
            />

            {/* Send Button */}
            <div className="pb-1.5">
                <button
                    onClick={handleSend}
                    disabled={(!text.trim() && attachments.length === 0) || isLoading}
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 ${
                    (text.trim() || attachments.length > 0) && !isLoading
                        ? 'bg-gray-900 dark:bg-white text-white dark:text-black hover:opacity-90' 
                        : 'bg-gray-300 dark:bg-[#424242] text-white dark:text-[#2f2f2f] cursor-not-allowed'
                    }`}
                >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="12" y1="19" x2="12" y2="5"></line>
                        <polyline points="5 12 12 5 19 12"></polyline>
                    </svg>
                </button>
            </div>
        </div>

        {/* Hidden Inputs */}
        <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileSelect} />
        <input type="file" ref={imageInputRef} className="hidden" accept="image/*" onChange={handleFileSelect} />
      </div>
      
      <div className="text-center mt-3">
        <p className="text-xs text-gray-400 dark:text-gray-500">
            Tandel AI can make mistakes. Check important info.
        </p>
      </div>
    </div>
  );
};

export default InputArea;