import React from 'react';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Message, Role } from '../types';

interface MessageBubbleProps {
  message: Message;
}

const MessageBubble: React.FC<MessageBubbleProps> = ({ message }) => {
  const isUser = message.role === Role.USER;

  return (
    <div className={`w-full py-2 md:py-4 ${isUser ? '' : ''}`}>
      <div className={`max-w-3xl mx-auto px-4 flex ${isUser ? 'justify-end' : 'justify-start'}`}>
        
        <div className={`relative max-w-[85%] md:max-w-[75%] ${isUser ? 'bg-[#f4f4f4] dark:bg-[#2f2f2f] text-gray-900 dark:text-gray-100 rounded-[26px] px-5 py-2.5' : 'text-gray-900 dark:text-gray-100 px-1'}`}>
          
          {/* Model Icon for AI messages */}
          {!isUser && (
             <div className="mb-3 w-8 h-8 rounded-full border border-gray-200 dark:border-white/10 flex items-center justify-center bg-white dark:bg-transparent text-gray-900 dark:text-white shadow-sm">
                <span className="font-semibold text-sm">◎</span>
             </div>
          )}

          <div className={`prose dark:prose-invert max-w-none prose-p:leading-7 prose-pre:p-0 prose-pre:bg-transparent ${isUser ? 'text-base' : 'text-base'}`}>
             {/* Attachments Rendering */}
             {message.attachments && message.attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2">
                {message.attachments.map((att, i) => (
                  <div key={i} className="relative rounded-xl overflow-hidden border border-gray-200 dark:border-gray-700/50 max-w-[200px]">
                    <img src={att.previewUrl} alt="Attachment" className="w-full h-auto object-cover max-h-[200px]" />
                  </div>
                ))}
              </div>
            )}

            {isUser ? (
              <div className="whitespace-pre-wrap break-words">{message.text}</div>
            ) : (
              <ReactMarkdown
                components={{
                  code({ node, inline, className, children, ...props }: any) {
                    const match = /language-(\w+)/.exec(className || '');
                    return !inline && match ? (
                      <div className="rounded-lg overflow-hidden my-4 border border-gray-200 dark:border-white/10 bg-[#0d0d0d]">
                        <div className="flex items-center justify-between px-4 py-2 text-xs text-gray-400 bg-white/5 border-b border-white/5">
                          <span>{match[1]}</span>
                          <button className="hover:text-white transition-colors">Copy</button>
                        </div>
                        <SyntaxHighlighter
                          style={vscDarkPlus}
                          language={match[1]}
                          PreTag="div"
                          customStyle={{ margin: 0, padding: '1rem', borderRadius: 0, background: 'transparent' }}
                          {...props}
                        >
                          {String(children).replace(/\n$/, '')}
                        </SyntaxHighlighter>
                      </div>
                    ) : (
                      <code className={`${className} bg-gray-100 dark:bg-[#2f2f2f] px-1.5 py-0.5 rounded text-sm font-mono text-gray-800 dark:text-gray-200`} {...props}>
                        {children}
                      </code>
                    );
                  }
                }}
              >
                {message.text}
              </ReactMarkdown>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default MessageBubble;