import { useState, useRef } from 'react';
import { FileText, Play, AlertTriangle, Upload, GripVertical, Loader2 } from 'lucide-react';
import type { AnalyzeResponse } from '../types';
import { apiAnalyze, apiUploadResume } from '../api';
import { IconBadge } from './ui';

interface SetupPanelProps {
  onAnalyzeComplete: (result: AnalyzeResponse) => void;
}

export function SetupPanel({ onAnalyzeComplete }: SetupPanelProps) {
  const [resume, setResume] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [jd, setJd] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async () => {
    setError(null);
    setLoading(true);
    try {
      const result = await apiAnalyze({ resume, github_url: githubUrl || undefined, jd });
      onAnalyzeComplete(result);
    } catch (err) {
      setError((err as Error).message || 'Analyze failed');
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = '';
      const chunkSize = 0x8000;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
      }
      const base64 = btoa(binary);
      const result = await apiUploadResume(file.name, base64);
      setResume(result.text);
      setUploadedName(file.name);
    } catch (err) {
      setUploadError((err as Error).message || 'Upload failed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-4">
      <div className="glass p-5">
        <div className="flex items-center gap-3 mb-5">
          <IconBadge tone="indigo">
            <FileText className="w-4 h-4" />
          </IconBadge>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">1. Input Workspace</h3>
            <p className="text-[11px] text-slate-600">Resume, repo &amp; role context</p>
          </div>
        </div>

        <div className="space-y-4">
          {/* Resume dropzone */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[11px] text-slate-500 uppercase tracking-wider font-semibold">
                Resume
              </label>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50 transition"
              >
                {uploading ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Upload className="w-3 h-3" />
                )}
                {uploading ? 'Uploading…' : uploadedName ? uploadedName : 'Upload .txt/.md/.pdf'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.pdf"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
            <textarea
              value={resume}
              onChange={(e) => setResume(e.target.value)}
              placeholder="Paste your resume text here… or drop a .txt / .md / .pdf file via Upload"
              className="field w-full min-h-[120px] p-3 text-sm resize-y"
              rows={6}
            />
            {uploadError && (
              <p className="text-xs text-rose-400 mt-1.5 flex items-center gap-1.5">
                <AlertTriangle className="w-3 h-3" /> {uploadError}
              </p>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="text-[11px] text-slate-500 uppercase tracking-wider font-semibold block mb-1.5">
                GitHub Repo URL
              </label>
              <input
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/owner/repo"
                className="field w-full p-2.5 text-sm"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-500 uppercase tracking-wider font-semibold block mb-1.5">
                Job Description
              </label>
              <textarea
                value={jd}
                onChange={(e) => setJd(e.target.value)}
                placeholder="Paste the target job description…"
                className="field w-full min-h-[88px] p-2.5 text-sm resize-y"
                rows={4}
              />
            </div>
          </div>

          <button
            onClick={handleSubmit}
            disabled={loading || !resume.trim() || !jd.trim()}
            className="cta-gradient w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-white font-semibold text-sm shadow-glow-cta transition-all disabled:opacity-40 disabled:shadow-none disabled:cursor-not-allowed disabled:transform-none"
          >
            {loading ? (
              <>
                <Play className="w-4 h-4 animate-spin" /> Analyzing…
              </>
            ) : (
              <>
                <Play className="w-4 h-4" /> Analyze Repo &amp; Start
              </>
            )}
          </button>

          {!githubUrl && (
            <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <GripVertical className="w-3 h-3 text-slate-600" />
              No GitHub URL? A demo sample repo is used so the flow never breaks.
            </p>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200/60 bg-rose-50/80 p-3 backdrop-blur-md">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
            <p className="text-sm text-rose-700">{error}</p>
          </div>
        </div>
      )}

      <div className="text-[11px] text-slate-600 text-center leading-relaxed">
        Secrets in code / resume are auto-redacted before any LLM call. No API key? The
        deterministic fallback engine runs 100% locally.
      </div>
    </div>
  );
}