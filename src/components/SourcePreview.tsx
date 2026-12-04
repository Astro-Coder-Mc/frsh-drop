import React, { useState } from 'react';
import { Check, Copy, ExternalLink, FileCode2 } from 'lucide-react';
import miniAppHtmlRaw from '../../fresh_drop_mini_app.html?raw';
import botPythonRaw from '../../fresh_drop_bot.py?raw';

export const SourcePreview: React.FC = () => {
  const [activeFile, setActiveFile] = useState<'html' | 'python'>('html');
  const [copied, setCopied] = useState<boolean>(false);

  const content = activeFile === 'html' ? miniAppHtmlRaw : botPythonRaw;
  const filename = activeFile === 'html' ? 'fresh_drop_mini_app.html' : 'fresh_drop_bot.py';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-[#1E88E5]/15 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-[#EFF6FF] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 p-1 bg-[#EFF6FF] rounded-xl">
          <button
            type="button"
            onClick={() => setActiveFile('html')}
            className={`h-9 px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeFile === 'html'
                ? 'bg-[#0B1D3A] text-white'
                : 'text-[#0B1D3A]/70 hover:text-[#0B1D3A]'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            fresh_drop_mini_app.html
          </button>
          <button
            type="button"
            onClick={() => setActiveFile('python')}
            className={`h-9 px-3.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeFile === 'python'
                ? 'bg-[#0B1D3A] text-white'
                : 'text-[#0B1D3A]/70 hover:text-[#0B1D3A]'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            fresh_drop_bot.py
          </button>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="/fresh_drop_mini_app.html"
            target="_blank"
            rel="noopener noreferrer"
            className="h-9 px-3.5 rounded-xl bg-[#EFF6FF] hover:bg-blue-100 text-[#0B1D3A] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            Open HTML Preview
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={handleCopy}
            className="h-9 px-3.5 rounded-xl bg-[#1E88E5] hover:bg-[#1976D2] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : `Copy ${filename}`}
          </button>
        </div>
      </div>

      <div className="p-4 bg-[#0B1D3A] text-blue-100 max-h-[600px] overflow-auto">
        <pre className="text-xs font-mono leading-relaxed whitespace-pre">{content}</pre>
      </div>
    </div>
  );
};
