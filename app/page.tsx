"use client";

import React, { useState, useRef, useEffect } from "react";
import Editor, { DiffEditor, OnMount } from "@monaco-editor/react";
import {
  Play,
  Upload,
  AlertTriangle,
  ShieldAlert,
  Bug,
  CheckCircle2,
  Code2,
  Sparkles,
  ArrowRight,
} from "lucide-react";

interface Issue {
  id: string;
  category: "Syntax" | "Bug" | "Security" | "Performance" | "Best Practice";
  severity: "High" | "Medium" | "Low";
  start_line: number;
  end_line: number;
  title: string;
  simple_explanation: string;
  fix_suggestion: string;
}

interface AnalysisResult {
  quality_score: number;
  summary: string;
  issues: Issue[];
  improved_code: string;
}

const SAMPLE_SNIPPETS: Record<string, { lang: string; code: string }> = {
  "Insecure SQL (Python)": {
    lang: "python",
    code: `import sqlite3

def get_user_data(username, password):
    conn = sqlite3.connect("users.db")
    cursor = conn.cursor()
    query = f"SELECT * FROM users WHERE username = '{username}' AND password = '{password}'"
    cursor.execute(query)
    return cursor.fetchone()

print(get_user_data("admin' --", "1234"))`,
  },
  "Buggy Loop (JS)": {
    lang: "javascript",
    code: `function calculateAverage(numbers) {
  let total = 0;
  for (let i = 0; i <= numbers.length; i++) {
    total += numbers[i];
  }
  return total / numbers.length;
}

console.log(calculateAverage([10, 20, 30]));
console.log(calculateAverage([]));`,
  },
  "Syntax Error (C++)": {
    lang: "cpp",
    code: `#include <iostream>
using namespace std;

int main() {
    int a = 10
    int b = 0;
    cout << a / b << endl;
    return 0;
}`,
  },
};

export default function CodeAssessmentApp() {
  const [language, setLanguage] = useState("python");
  const [code, setCode] = useState(SAMPLE_SNIPPETS["Insecure SQL (Python)"].code);
  const [mode, setMode] = useState<"beginner" | "developer">("beginner");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [activeTab, setActiveTab] = useState<"issues" | "diff">("issues");

  const editorRef = useRef<any>(null);
  const monacoRef = useRef<any>(null);
  const decorationsRef = useRef<string[]>([]);

  const handleEditorDidMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;
  };

  useEffect(() => {
    if (!editorRef.current || !monacoRef.current) return;

    if (!result || !result.issues.length) {
      decorationsRef.current = editorRef.current.deltaDecorations(
        decorationsRef.current,
        []
      );
      return;
    }

    const newDecorations = result.issues.map((issue) => {
      const className =
        issue.severity === "High"
          ? "highlight-high"
          : issue.severity === "Medium"
          ? "highlight-medium"
          : "highlight-low";

      return {
        range: new monacoRef.current.Range(
          issue.start_line,
          1,
          issue.end_line,
          1
        ),
        options: {
          isWholeLine: true,
          className,
        },
      };
    });

    decorationsRef.current = editorRef.current.deltaDecorations(
      decorationsRef.current,
      newDecorations
    );
  }, [result]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split(".").pop()?.toLowerCase();
    const extMap: Record<string, string> = {
      py: "python",
      js: "javascript",
      ts: "typescript",
      cpp: "cpp",
      c: "c",
      java: "java",
    };
    if (ext && extMap[ext]) setLanguage(extMap[ext]);

    const reader = new FileReader();
    reader.onload = (event) => {
      setCode(event.target?.result as string);
      setResult(null);
    };
    reader.readAsText(file);
  };

  const analyzeCode = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, language, mode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setResult(data);
      setActiveTab("issues");
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const jumpToLine = (line: number) => {
    if (!editorRef.current) return;
    editorRef.current.revealLineInCenter(line);
    editorRef.current.setPosition({ lineNumber: line, column: 1 });
    editorRef.current.focus();
  };

  const applyImprovedCode = () => {
    if (!result?.improved_code) return;
    setCode(result.improved_code);
    setResult(null);
  };

  const getScoreColor = (score: number) => {
    if (score >= 85) return "text-emerald-400 border-emerald-500/40 bg-emerald-500/10";
    if (score >= 60) return "text-amber-400 border-amber-500/40 bg-amber-500/10";
    return "text-rose-400 border-rose-500/40 bg-rose-500/10";
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 bg-slate-900/70 px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-indigo-600 rounded-lg">
            <Code2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-lg tracking-tight">CodeSense AI</h1>
            <p className="text-xs text-slate-400">AI Code Assessment & Improvement Tool</p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-slate-400 mr-1">Try Sample:</span>
          {Object.entries(SAMPLE_SNIPPETS).map(([label, sample]) => (
            <button
              key={label}
              onClick={() => {
                setLanguage(sample.lang);
                setCode(sample.code);
                setResult(null);
              }}
              className="text-xs px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 transition"
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-800">
        <div className="flex flex-col h-[calc(100vh-65px)]">
          <div className="p-3 bg-slate-900/50 border-b border-slate-800 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="bg-slate-800 border border-slate-700 rounded-md px-3 py-1.5 text-sm focus:outline-none"
              >
                <option value="python">Python</option>
                <option value="javascript">JavaScript</option>
                <option value="typescript">TypeScript</option>
                <option value="cpp">C++</option>
                <option value="java">Java</option>
              </select>

              <label className="cursor-pointer flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md px-3 py-1.5 text-sm transition">
                <Upload className="w-4 h-4" />
                <span>Upload File</span>
                <input type="file" className="hidden" onChange={handleFileUpload} />
              </label>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as "beginner" | "developer")}
                className="bg-slate-800 border border-slate-700 rounded-md px-2.5 py-1.5 text-xs text-slate-300"
              >
                <option value="beginner">Explain: Simple Language</option>
                <option value="developer">Explain: Technical</option>
              </select>

              <button
                onClick={analyzeCode}
                disabled={loading}
                className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-medium px-4 py-1.5 rounded-md text-sm transition"
              >
                <Play className="w-4 h-4 fill-current" />
                {loading ? "Analyzing..." : "Analyze Code"}
              </button>
            </div>
          </div>

          <div className="flex-1">
            <Editor
              height="100%"
              theme="vs-dark"
              language={language}
              value={code}
              onChange={(val) => setCode(val || "")}
              onMount={handleEditorDidMount}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                padding: { top: 16 },
                scrollBeyondLastLine: false,
              }}
            />
          </div>
        </div>

        <div className="flex flex-col h-[calc(100vh-65px)] overflow-y-auto bg-slate-950 p-6">
          {!result && !loading && (
            <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 max-w-md mx-auto">
              <Sparkles className="w-12 h-12 text-indigo-500/60 mb-3" />
              <h2 className="text-lg font-semibold text-slate-300">Ready to Inspect Your Code</h2>
              <p className="text-sm mt-1">
                Paste code, upload a file, or click a sample button at the top, then click{" "}
                <span className="text-indigo-400 font-medium">Analyze Code</span>.
              </p>
            </div>
          )}

          {loading && (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-3">
              <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-sm animate-pulse">Scanning for bugs, errors, and security risks...</p>
            </div>
          )}

          {result && !loading && (
            <div className="space-y-6">
              <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 flex items-center gap-5">
                <div
                  className={`w-20 h-20 rounded-2xl border-2 flex flex-col items-center justify-center shrink-0 ${getScoreColor(
                    result.quality_score
                  )}`}
                >
                  <span className="text-2xl font-bold">{result.quality_score}</span>
                  <span className="text-[10px] uppercase tracking-wider opacity-80">/ 100</span>
                </div>
                <div>
                  <h2 className="font-semibold text-base text-slate-100">Code Quality Score</h2>
                  <p className="text-sm text-slate-400 mt-1 leading-relaxed">{result.summary}</p>
                </div>
              </div>

              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <div className="flex gap-2">
                  <button
                    onClick={() => setActiveTab("issues")}
                    className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${
                      activeTab === "issues"
                        ? "bg-indigo-600 text-white"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    Detected Issues ({result.issues.length})
                  </button>
                  <button
                    onClick={() => setActiveTab("diff")}
                    className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${
                      activeTab === "diff"
                        ? "bg-indigo-600 text-white"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    Improved Code & Diff
                  </button>
                </div>

                {activeTab === "diff" && (
                  <button
                    onClick={applyImprovedCode}
                    className="flex items-center gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-md font-medium transition"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Apply Fixed Code
                  </button>
                )}
              </div>

              {activeTab === "issues" && (
                <div className="space-y-3">
                  {result.issues.length === 0 ? (
                    <div className="p-6 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5 shrink-0" />
                      No bugs, syntax errors, or security issues detected!
                    </div>
                  ) : (
                    result.issues.map((issue) => (
                      <div
                        key={issue.id}
                        onClick={() => jumpToLine(issue.start_line)}
                        className="cursor-pointer p-4 rounded-xl bg-slate-900/90 hover:bg-slate-900 border border-slate-800 hover:border-slate-700 transition"
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2">
                            {issue.category === "Security" ? (
                              <ShieldAlert className="w-4 h-4 text-rose-400" />
                            ) : issue.category === "Bug" || issue.category === "Syntax" ? (
                              <Bug className="w-4 h-4 text-amber-400" />
                            ) : (
                              <AlertTriangle className="w-4 h-4 text-blue-400" />
                            )}
                            <span className="font-semibold text-sm text-slate-100">
                              {issue.title}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                              Line {issue.start_line}
                              {issue.end_line > issue.start_line ? `-${issue.end_line}` : ""}
                            </span>
                            <span
                              className={`text-xs px-2 py-0.5 rounded font-medium ${
                                issue.severity === "High"
                                  ? "bg-rose-500/20 text-rose-300"
                                  : issue.severity === "Medium"
                                  ? "bg-amber-500/20 text-amber-300"
                                  : "bg-blue-500/20 text-blue-300"
                              }`}
                            >
                              {issue.severity}
                            </span>
                          </div>
                        </div>

                        <p className="text-sm text-slate-300 leading-relaxed">
                          {issue.simple_explanation}
                        </p>

                        <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-start gap-2 text-xs text-emerald-400">
                          <ArrowRight className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                          <span>
                            <strong>Suggested Fix:</strong> {issue.fix_suggestion}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {activeTab === "diff" && (
                <div className="h-[500px] rounded-xl overflow-hidden border border-slate-800">
                  <DiffEditor
                    height="100%"
                    theme="vs-dark"
                    language={language}
                    original={code}
                    modified={result.improved_code}
                    options={{
                      readOnly: true,
                      renderSideBySide: true,
                      minimap: { enabled: false },
                      fontSize: 13,
                    }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}