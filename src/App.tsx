import React, { useState, useRef } from 'react';
import { UploadCloud, FileType2, RefreshCcw, Download, CheckCircle2, AlertCircle, X, Loader2, Archive } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { convertFile, SupportedFormat, ConversionResult } from './utils/converter';
import { ZipViewer } from './components/ZipViewer';
import { cn } from './lib/utils';
import JSZip from 'jszip';

const FORMATS: { id: SupportedFormat; label: string; icon: string }[] = [
  { id: 'txt', label: 'Text', icon: '📝' },
  { id: 'md', label: 'Markdown', icon: 'Ⓜ️' },
  { id: 'html', label: 'HTML', icon: '🌐' },
  { id: 'pdf', label: 'PDF', icon: '📄' },
];

interface FileItem {
  id: string;
  file: File;
  status: 'pending' | 'converting' | 'success' | 'error';
  result?: ConversionResult;
  error?: string;
}

export default function App() {
  const [fileItems, setFileItems] = useState<FileItem[]>([]);
  const [targetFormat, setTargetFormat] = useState<SupportedFormat>('md');
  const [isConverting, setIsConverting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFilesAdded = (files: FileList | File[]) => {
    const newItems = Array.from(files).map((f) => ({
      id: Math.random().toString(36).substring(7),
      file: f,
      status: 'pending' as const,
    }));
    setFileItems(prev => [...prev, ...newItems]);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFilesAdded(e.target.files);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesAdded(e.dataTransfer.files);
    }
  };

  const handleRemove = (id: string) => {
    setFileItems(prev => prev.filter(item => item.id !== id));
  };

  const handleClearAll = () => {
    setFileItems([]);
  };

  const handleBatchConvert = async () => {
    if (fileItems.length === 0) return;
    setIsConverting(true);
    
    const promises = fileItems.map(async (item) => {
      // Skip files already converted successfully
      if (item.status === 'success') return;
      
      setFileItems(prev => prev.map(f => f.id === item.id ? { ...f, status: 'converting' } : f));
      
      try {
        const res = await convertFile(item.file, targetFormat);
        setFileItems(prev => prev.map(f => f.id === item.id ? { 
            ...f, 
            status: res.error ? 'error' : 'success', 
            result: res.error ? undefined : res, 
            error: res.error 
        } : f));
      } catch (err: any) {
        setFileItems(prev => prev.map(f => f.id === item.id ? { 
            ...f, 
            status: 'error', 
            error: err.message || 'Conversion failed' 
        } : f));
      }
    });

    await Promise.all(promises);
    setIsConverting(false);
  };

  const handleDownloadAll = async () => {
    const zip = new JSZip();
    let hasFiles = false;
    for (const item of fileItems) {
      if (item.status === 'success' && item.result?.url && item.result?.filename) {
        try {
           const res = await fetch(item.result.url);
           const blob = await res.blob();
           zip.file(item.result.filename, blob);
           hasFiles = true;
        } catch(e) {
           console.error("Failed to fetch blob for ", item.result.filename);
        }
      }
    }
    if (hasFiles) {
      const content = await zip.generateAsync({type: "blob"});
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = "OmniConvert_Batch.zip";
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const pendingCount = fileItems.filter(i => i.status === 'pending').length;
  const hasSuccess = fileItems.some(i => i.status === 'success');
  const allZips = fileItems.every(i => i.file.name.toLowerCase().endsWith('.zip'));

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 relative">
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-500/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-500/20 rounded-full blur-[120px] pointer-events-none" />

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-3xl relative"
      >
        <div className="fiber-edge rounded-3xl">
          <div className="glass-panel rounded-3xl p-8 relative z-10 overflow-hidden flex flex-col max-h-[90vh]">
            
            <div className="text-center mb-8 shrink-0">
              <h1 className="text-4xl font-bold bg-gradient-to-r from-green-400 via-cyan-300 to-purple-400 bg-clip-text text-transparent mb-3">
                OmniConvert Batch
              </h1>
              <p className="text-slate-400 font-mono text-sm">
                Multifile Upload • ZIP • PDF • DOCX • MD • TXT
              </p>
            </div>

            <div className="flex-1 overflow-y-auto overflow-x-hidden pr-2 space-y-6 scrollbar-thin">
              {/* Dropzone (Shows large if empty, small if files exist) */}
              <div 
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "border-2 border-dashed border-white/20 rounded-2xl text-center cursor-pointer hover:bg-white/5 hover:border-cyan-400/50 transition-all group",
                  fileItems.length === 0 ? "p-12" : "p-6"
                )}
              >
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileChange} 
                  className="hidden" 
                  multiple
                  accept=".txt,.md,.html,.pdf,.docx,.zip"
                />
                <UploadCloud className={cn("mx-auto text-slate-500 group-hover:text-cyan-400 transition-colors mb-4", fileItems.length === 0 ? "w-16 h-16" : "w-8 h-8")} />
                {fileItems.length === 0 ? (
                  <>
                    <p className="text-lg text-slate-300 font-medium">Drag & drop files here</p>
                    <p className="text-sm text-slate-500 mt-2">or click to browse multiple files</p>
                  </>
                ) : (
                  <p className="text-sm text-slate-300 font-medium">Add more files...</p>
                )}
              </div>

              {/* Format Selection (Only if non-ZIPs are queued) */}
              {fileItems.length > 0 && !allZips && (
                <div className="space-y-3">
                  <label className="text-sm font-mono text-slate-400 uppercase tracking-wider">Target Format (All)</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {FORMATS.map((fmt) => (
                      <button
                        key={fmt.id}
                        onClick={() => setTargetFormat(fmt.id)}
                        className={cn(
                          "py-2 px-3 rounded-xl border transition-all flex items-center justify-center space-x-2 font-medium",
                          targetFormat === fmt.id 
                            ? "bg-white/10 border-cyan-400/50 text-cyan-300 shadow-[0_0_15px_rgba(34,211,238,0.2)]" 
                            : "bg-black/20 border-white/5 text-slate-400 hover:bg-white/5 md:py-3"
                        )}
                      >
                        <span className="text-lg">{fmt.icon}</span>
                        <span>{fmt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* File List */}
              {fileItems.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-mono text-slate-400 uppercase tracking-wider">Queue ({fileItems.length})</label>
                    <button onClick={handleClearAll} className="text-sm text-red-400 hover:text-red-300 transition-colors">Clear All</button>
                  </div>
                  <div className="space-y-2">
                    <AnimatePresence>
                      {fileItems.map(item => (
                        <motion.div
                          key={item.id}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          className="bg-black/20 rounded-xl p-4 border border-white/10 flex items-center justify-between group"
                        >
                          <div className="flex items-center space-x-4 overflow-hidden flex-1">
                            <FileType2 className="w-8 h-8 text-cyan-400/60 flex-shrink-0" />
                            <div className="truncate flex-1 pr-4">
                              <p className="text-slate-200 font-medium truncate text-sm">{item.file.name}</p>
                              <div className="flex items-center space-x-2 mt-0.5">
                                <span className="text-slate-500 text-xs">{(item.file.size / 1024).toFixed(2)} KB</span>
                                {item.status === 'error' && <span className="text-red-400 text-xs truncate max-w-[200px]">• {item.error}</span>}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center space-x-3 flex-shrink-0">
                            {item.status === 'converting' && <Loader2 className="w-5 h-5 text-cyan-400 animate-spin" />}
                            {item.status === 'success' && <CheckCircle2 className="w-5 h-5 text-green-400" />}
                            {item.status === 'error' && <AlertCircle className="w-5 h-5 text-red-400" />}
                            
                            {item.status === 'success' && item.result?.url && item.result?.filename && (
                              <a 
                                href={item.result.url} 
                                download={item.result.filename}
                                className="text-slate-400 hover:text-green-400 transition-colors"
                                title="Download File"
                              >
                                <Download className="w-5 h-5" />
                              </a>
                            )}

                            {/* Show basic zip viewer toggle if it's a ZIP */}
                            {item.status === 'success' && item.result?.isZip && item.result?.zipData && (
                              <span className="text-xs font-mono text-green-400 px-2 py-1 bg-green-500/10 rounded">Extracted internally</span>
                            )}

                            {(item.status === 'pending' || item.status === 'error' || item.status === 'success') && (
                              <button 
                                onClick={() => handleRemove(item.id)}
                                className="text-slate-500 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                              >
                                <X className="w-5 h-5" />
                              </button>
                            )}
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                  
                  {/* Append Zip Viewer logic to bottom for clarity if there is ONE zip and one zip only */}
                  {fileItems.filter(i => i.result?.isZip).length === 1 && (
                     <div className="mt-4">
                       <ZipViewer data={fileItems.find(i => i.result?.isZip)!.result!.zipData} />
                     </div>
                  )}

                </div>
              )}
            </div>

            {/* Action Buttons */}
            {fileItems.length > 0 && (
              <div className="flex space-x-4 pt-6 shrink-0 border-t border-white/10 mt-6">
                {pendingCount > 0 && (
                   <button
                     onClick={handleBatchConvert}
                     disabled={isConverting}
                     className="flex-[2] fiber-edge-green relative group"
                   >
                     <div className="bg-green-950/40 border border-green-500/30 text-green-400 py-4 rounded-xl font-bold tracking-wide uppercase flex items-center justify-center space-x-2 group-hover:bg-green-900/50 transition-colors z-10 relative">
                       {isConverting ? (
                         <>
                           <Loader2 className="w-5 h-5 animate-spin" />
                           <span>Converting...</span>
                         </>
                       ) : (
                         <>
                           <RefreshCcw className="w-5 h-5" />
                           <span>Convert Pending ({pendingCount})</span>
                         </>
                       )}
                     </div>
                   </button>
                )}

                {hasSuccess && (
                  <button
                    onClick={handleDownloadAll}
                    disabled={isConverting}
                    className={cn(
                      "flex-1 fiber-edge relative group",
                      pendingCount === 0 ? "flex-[2]" : ""
                    )}
                  >
                    <div className="bg-blue-950/40 border border-blue-500/30 text-blue-400 py-4 rounded-xl font-bold tracking-wide uppercase flex items-center justify-center space-x-2 group-hover:bg-blue-900/50 transition-colors z-10 relative">
                      <Archive className="w-5 h-5" />
                      <span>Download All as ZIP</span>
                    </div>
                  </button>
                )}
              </div>
            )}

          </div>
        </div>
      </motion.div>
    </div>
  );
}

