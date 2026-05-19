import React, { useState } from 'react';
import { Folder, File, ChevronRight, ChevronDown, Download } from 'lucide-react';
import { cn } from '../lib/utils';

interface ZipNode {
  name: string;
  type: 'folder' | 'file';
  children: Record<string, ZipNode>;
  path: string;
  entry?: any; // JSZip entry
}

export function ZipViewer({ data }: { data: ZipNode }) {
  if (!data || !data.children) return null;

  return (
    <div className="w-full text-sm font-mono bg-black/20 p-4 rounded-xl border border-white/10 overflow-auto max-h-[400px]">
      <div className="text-xs text-slate-400 mb-4 uppercase tracking-wider">Extracted Build Structure</div>
      {Object.values(data.children).map((child, idx) => (
        <ZipTreeNode key={idx} node={child} />
      ))}
    </div>
  );
}

function ZipTreeNode({ node, level = 0 }: { node: ZipNode; level?: number }) {
  const [isOpen, setIsOpen] = useState(true);
  const isFolder = node.type === 'folder';

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (node.entry) {
      const blob = await node.entry.async('blob');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = node.name;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="flex flex-col">
      <div 
        className={cn(
          "flex items-center py-1 px-2 hover:bg-white/5 rounded cursor-pointer group transition-colors",
        )}
        style={{ paddingLeft: `${level * 16 + 8}px` }}
        onClick={() => isFolder && setIsOpen(!isOpen)}
      >
        <span className="w-4 h-4 mr-1.5 flex items-center justify-center text-slate-400">
          {isFolder ? (
            isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />
          ) : null}
        </span>
        
        {isFolder ? (
          <Folder size={16} className="text-blue-400 mr-2" />
        ) : (
          <File size={16} className="text-slate-300 mr-2" />
        )}
        
        <span className={cn("truncate", isFolder ? "text-slate-200" : "text-slate-300")}>
          {node.name}
        </span>

        {!isFolder && (
          <button 
            onClick={handleDownload}
            className="ml-auto opacity-0 group-hover:opacity-100 text-slate-400 hover:text-green-400 transition-all"
            title="Download file"
          >
            <Download size={14} />
          </button>
        )}
      </div>

      {isFolder && isOpen && (
        <div className="flex flex-col">
          {Object.values(node.children).map((child, idx) => (
            <ZipTreeNode key={idx} node={child} level={level + 1} />
          ))}
        </div>
      )}
    </div>
  );
}
