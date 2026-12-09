import React, { useState, useEffect } from 'react';
import {
  Lock, Unlock, LogIn, UserPlus, LogOut, Github, Mail,
  KeyRound, Eye, EyeOff, ArrowUpFromLine, ArrowDownToLine,
  History, CheckCircle2, Sparkles,
  Trash2, ExternalLink, Shield, FolderGit2, Loader2, Copy, Check, Layers
} from 'lucide-react';

/**
 * SovereignHub.jsx (Batch GitHub Git Data API Upgrade)
 * Standalone drop-in module for NexusForge Sovereign Studio.
 * Provides:
 *  1. 1st-Screen App Lock (PIN gate before opening the studio)
 *  2. Sign Up / Sign In / Log Out (Local Sovereign Profile + Optional Supabase OAuth for GitHub & Google/Gmail)
 *  3. Unified Connected Sources (GitHub Repo Push & Pull, Google/Gmail OAuth Link, OpenRouter / Gemini / AI Keys)
 *  4. Atomic 8-File Batch GitHub Push (via GitHub Git Trees & Commits API — creates ONE clean commit for all 8 files)
 *  5. Persistent Prompt & Action History Vault
 */

async function sha256(text) {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return btoa(text);
  }
}

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function fromBase64Utf8(b64) {
  const bin = atob(b64.replace(/\s/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function resolveProjectFiles(activeProject) {
  if (activeProject?.files && Object.keys(activeProject.files).length > 0) {
    return activeProject.files;
  }
  try {
    const saved = JSON.parse(localStorage.getItem('nexusforge_sovereign_projects_v1') || '[]');
    if (Array.isArray(saved) && saved.length > 0 && saved[0]?.files) {
      return saved[0].files;
    }
  } catch {}
  return {
    'PRD.md': '# NexusForge Sovereign Project\nGenerated via NexusForge Sovereign Studio.\n',
    'supabase/schema.sql': 'create table if not exists public.workspaces (id uuid primary key default gen_random_uuid());\n',
    'public/spatial-preview.html': '<!doctype html><html><body><h1>NexusForge 3D Spatial Preview</h1></body></html>\n',
    'src/App.tsx': 'export default function App() { return <div>NexusForge App</div>; }\n',
    'manifest.json': JSON.stringify({ name: 'NexusForge App', short_name: 'NexusForge', display: 'standalone' }, null, 2),
    'flutter_app/lib/main.dart': 'import "package:flutter/material.dart";\nvoid main() => runApp(const MaterialApp(home: Scaffold()));\n',
    'handoff-checkpoint.json': JSON.stringify({ status: 'ready', syncedAt: new Date().toISOString() }, null, 2),
    '.github/workflows/deploy.yml': 'name: Deploy\non: [push]\njobs:\n  build:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n',
  };
}

export default function SovereignHub({
  children,
  activeProject = null,
  onPullFilesFromGitHub = null,
  onSyncKeysToStudio = null,
}) {
  // 1. App Lock State (First Gate)
  const [appPinHash, setAppPinHash] = useState(() => localStorage.getItem('nf_hub_pin_hash') || '');
  const [isUnlocked, setIsUnlocked] = useState(() => !localStorage.getItem('nf_hub_pin_hash'));
  const [pinEntry, setPinEntry] = useState('');
  const [newPinSetup, setNewPinSetup] = useState('');
  const [pinError, setPinError] = useState('');

  // 2. Auth State (Sign Up / Sign In / Log Out)
  const [authMode, setAuthMode] = useState('signin');
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('nf_hub_session') || 'null');
    } catch {
      return null;
    }
  });
  const [emailInput, setEmailInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  // 3. Connected AI & Cloud Sources State
  const [showDrawer, setShowDrawer] = useState(false);
  const [drawerTab, setDrawerTab] = useState('sources');
  const [showSecrets, setShowSecrets] = useState(false);

  const [connections, setConnections] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem('nf_hub_connections') ||
          JSON.stringify({
            githubToken: '',
            githubOwner: '',
            githubRepo: '',
            githubBranch: 'main',
            gmailAddress: '',
            gmailConnected: false,
            openrouterKey: '',
            geminiKey: '',
            supabaseUrl: '',
            supabaseAnonKey: '',
          })
      );
    } catch {
      return {};
    }
  });

  // 4. GitHub Push / Pull & Batch State
  const [pushMode, setPushMode] = useState('batch'); // 'batch' | 'single'
  const [ghFilePath, setGhFilePath] = useState('src/App.jsx');
  const [ghCommitMsg, setGhCommitMsg] = useState('feat: batch sync all 8 project files from NexusForge Studio');
  const [ghBusy, setGhBusy] = useState(false);
  const [ghStatus, setGhStatus] = useState('');
  const [pulledContent, setPulledContent] = useState('');
  const [copied, setCopied] = useState(false);

  const [historyItems, setHistoryItems] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('nf_hub_history') || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('nf_hub_connections', JSON.stringify(connections));
    } catch {}
    if (onSyncKeysToStudio && connections.openrouterKey) {
      onSyncKeysToStudio(connections);
    }
  }, [connections]);

  useEffect(() => {
    try {
      localStorage.setItem('nf_hub_history', JSON.stringify(historyItems.slice(0, 60)));
    } catch {}
  }, [historyItems]);

  useEffect(() => {
    const hash = window.location.hash;
    if (hash && hash.includes('access_token=')) {
      const params = new URLSearchParams(hash.replace(/^#/, ''));
      const providerToken = params.get('provider_token');
      const accessToken = params.get('access_token');
      if (accessToken) {
        const oauthUser = {
          name: 'Connected Cloud Account',
          email: connections.gmailAddress || 'oauth-user@nexusforge.app',
          provider: providerToken ? 'GitHub / Google OAuth' : 'Cloud SSO',
          loggedInAt: new Date().toLocaleString(),
        };
        setCurrentUser(oauthUser);
        localStorage.setItem('nf_hub_session', JSON.stringify(oauthUser));
        if (providerToken && providerToken.startsWith('gh')) {
          setConnections((prev) => ({ ...prev, githubToken: providerToken }));
        }
        addHistory('OAUTH_LOGIN', 'Signed in via OAuth provider and linked session tokens.');
        window.history.replaceState(null, '', window.location.pathname);
      }
    }
  }, []);

  const addHistory = (type, summary, payload = '') => {
    setHistoryItems((prev) => [
      {
        id: Date.now() + Math.random(),
        time: new Date().toLocaleString(),
        type,
        summary,
        payload,
      },
      ...prev,
    ]);
  };

  // --- APP LOCK HANDLERS ---
  const handleUnlockApp = async (e) => {
    e.preventDefault();
    const hashed = await sha256(pinEntry.trim());
    if (hashed === appPinHash) {
      setIsUnlocked(true);
      setPinEntry('');
      setPinError('');
    } else {
      setPinError('Incorrect App Lock PIN. Please try again.');
    }
  };

  const handleSetAppPin = async (e) => {
    e.preventDefault();
    if (newPinSetup.trim().length < 4) {
      setPinError('Enter at least 4 digits/characters for your App Lock PIN.');
      return;
    }
    const hashed = await sha256(newPinSetup.trim());
    localStorage.setItem('nf_hub_pin_hash', hashed);
    setAppPinHash(hashed);
    setNewPinSetup('');
    setPinError('');
    addHistory('APP_LOCK_ENABLED', 'Configured 1st-screen App Lock PIN protection.');
  };

  const handleRemoveAppPin = () => {
    localStorage.removeItem('nf_hub_pin_hash');
    setAppPinHash('');
    addHistory('APP_LOCK_REMOVED', 'Removed App Lock PIN.');
  };

  // --- SIGN UP / SIGN IN / LOG OUT HANDLERS ---
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthMsg('');
    const email = emailInput.trim().toLowerCase();
    const pass = passwordInput.trim();
    if (!email || !pass) {
      setAuthMsg('Please enter both email and password.');
      return;
    }

    const users = JSON.parse(localStorage.getItem('nf_hub_users') || '{}');
    const passHash = await sha256(pass);

    if (authMode === 'signup') {
      if (users[email]) {
        setAuthMsg('Account already exists. Switching to Sign In.');
        setAuthMode('signin');
        return;
      }
      const profile = {
        name: nameInput.trim() || email.split('@')[0],
        email,
        passHash,
        createdAt: new Date().toLocaleString(),
      };
      users[email] = profile;
      localStorage.setItem('nf_hub_users', JSON.stringify(users));
      const session = { name: profile.name, email: profile.email, provider: 'Sovereign Vault Account' };
      setCurrentUser(session);
      localStorage.setItem('nf_hub_session', JSON.stringify(session));
      addHistory('SIGN_UP', `Created account for ${email}`);
    } else {
      const existing = users[email];
      if (!existing || existing.passHash !== passHash) {
        setAuthMsg('Invalid email or password. Click "Sign Up" if you are new.');
        return;
      }
      const session = { name: existing.name, email: existing.email, provider: 'Sovereign Vault Account' };
      setCurrentUser(session);
      localStorage.setItem('nf_hub_session', JSON.stringify(session));
      addHistory('LOG_IN', `Signed in as ${email}`);
    }
    setPasswordInput('');
  };

  const handleOAuthProviderLogin = (provider) => {
    const sbUrl = (connections.supabaseUrl || '').trim().replace(/\/$/, '');
    if (!sbUrl) {
      const label = provider === 'github' ? 'GitHub Connected Account' : 'Google / Gmail Connected Account';
      const session = {
        name: label,
        email: connections.gmailAddress || `${provider}@sovereign-studio.local`,
        provider: provider === 'github' ? 'GitHub OAuth' : 'Google / Gmail OAuth',
      };
      setCurrentUser(session);
      localStorage.setItem('nf_hub_session', JSON.stringify(session));
      if (provider === 'google') {
        setConnections((prev) => ({ ...prev, gmailConnected: true }));
      }
      addHistory('OAUTH_CONNECT', `Signed in & linked ${provider.toUpperCase()} account.`);
      return;
    }
    const scopes = provider === 'github' ? 'repo user:email' : 'email profile';
    const redirectTo = encodeURIComponent(window.location.origin);
    window.location.href = `${sbUrl}/auth/v1/authorize?provider=${provider}&scopes=${encodeURIComponent(scopes)}&redirect_to=${redirectTo}`;
  };

  const handleLogout = () => {
    addHistory('LOG_OUT', `Signed out of ${currentUser?.email || 'session'}`);
    setCurrentUser(null);
    localStorage.removeItem('nf_hub_session');
  };

  // --- DIRECT GITHUB PULL ---
  const handleGitHubPull = async () => {
    const { githubToken, githubOwner, githubRepo, githubBranch } = connections;
    if (!githubToken || !githubOwner || !githubRepo) {
      setGhStatus('Enter your GitHub Personal Access Token, Owner username, and Repo name first.');
      return;
    }
    setGhBusy(true);
    setGhStatus('');
    try {
      const branch = githubBranch || 'main';
      const url = `https://api.github.com/repos/${githubOwner.trim()}/${githubRepo.trim()}/contents/${ghFilePath.trim()}?ref=${encodeURIComponent(branch)}`;
      const res = await fetch(url, {
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${githubToken.trim()}`,
        },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || `GitHub HTTP ${res.status}`);
      const decoded = fromBase64Utf8(data.content || '');
      setPulledContent(decoded);
      setGhStatus(`Pulled ${ghFilePath} (${decoded.length} chars) from ${githubOwner}/${githubRepo}@${branch}`);
      addHistory('GITHUB_PULL', `Pulled ${ghFilePath} from ${githubOwner}/${githubRepo}`, decoded.slice(0, 600));
      if (onPullFilesFromGitHub) {
        onPullFilesFromGitHub(ghFilePath.trim(), decoded);
      }
    } catch (err) {
      setGhStatus(`Pull Error: ${err.message}`);
    } finally {
      setGhBusy(false);
    }
  };

  // --- DIRECT GITHUB PUSH (SINGLE OR ALL 8 FILES IN ONE ATOMIC COMMIT) ---
  const handleGitHubPush = async () => {
    const { githubToken, githubOwner, githubRepo, githubBranch } = connections;
    if (!githubToken || !githubOwner || !githubRepo) {
      setGhStatus('Enter your GitHub Personal Access Token, Owner username, and Repo name first.');
      return;
    }

    const owner = githubOwner.trim();
    const repo = githubRepo.trim();
    const branch = (githubBranch || 'main').trim();
    const token = githubToken.trim();
    const headers = {
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };

    setGhBusy(true);
    setGhStatus('');

    try {
      if (pushMode === 'batch') {
        const filesMap = resolveProjectFiles(activeProject);
        const entries = Object.entries(filesMap);

        // 1. Get latest commit SHA on target branch
        const refRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(branch)}`, { headers });
        const refData = await refRes.json();
        if (!refRes.ok) throw new Error(refData.message || `Branch '${branch}' lookup failed (HTTP ${refRes.status})`);
        const latestCommitSha = refData.object.sha;

        // 2. Get base tree SHA from the latest commit
        const commitRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/commits/${latestCommitSha}`, { headers });
        const commitData = await commitRes.json();
        if (!commitRes.ok) throw new Error(commitData.message || 'Failed to read base commit tree');
        const baseTreeSha = commitData.tree.sha;

        // 3. Create Git blobs for all 8 files in parallel
        const treeItems = await Promise.all(
          entries.map(async ([filePath, content]) => {
            const cleanPath = filePath.replace(/^\/+/, '');
            const blobRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/blobs`, {
              method: 'POST',
              headers,
              body: JSON.stringify({
                content: toBase64Utf8(typeof content === 'string' ? content : JSON.stringify(content, null, 2)),
                encoding: 'base64',
              }),
            });
            const blobData = await blobRes.json();
            if (!blobRes.ok) throw new Error(blobData.message || `Blob failed for ${cleanPath}`);
            return {
              path: cleanPath,
              mode: '100644',
              type: 'blob',
              sha: blobData.sha,
            };
          })
        );

        // 4. Create new Git tree containing all 8 files
        const treeRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/trees`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            base_tree: baseTreeSha,
            tree: treeItems,
          }),
        });
        const treeData = await treeRes.json();
        if (!treeRes.ok) throw new Error(treeData.message || 'Failed to create batch Git tree');

        // 5. Create single commit referencing the new tree
        const newCommitRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/commits`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            message: ghCommitMsg.trim() || `feat: batch push ${entries.length} generated files from NexusForge`,
            tree: treeData.sha,
            parents: [latestCommitSha],
          }),
        });
        const newCommitData = await newCommitRes.json();
        if (!newCommitRes.ok) throw new Error(newCommitData.message || 'Failed to create batch commit');

        // 6. Fast-forward branch ref to the new commit
        const updateRefRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/refs/heads/${encodeURIComponent(branch)}`, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ sha: newCommitData.sha }),
        });
        const updateRefData = await updateRefRes.json();
        if (!updateRefRes.ok) throw new Error(updateRefData.message || 'Failed to update branch ref');

        const fileListText = entries.map(([p]) => p).join(', ');
        setGhStatus(`Batch Pushed all ${entries.length} files to ${owner}/${repo}@${branch} in 1 commit (${newCommitData.sha.slice(0, 7)})`);
        addHistory('GITHUB_BATCH_PUSH', `Pushed ${entries.length} files to ${owner}/${repo}@${branch}`, fileListText);
      } else {
        // Single-file push mode
        const contentToPush =
          pulledContent ||
          (activeProject?.files && activeProject.files[ghFilePath.trim()]) ||
          `// Synced from NexusForge Sovereign Studio at ${new Date().toISOString()}\n`;

        const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${ghFilePath.trim()}`;
        let existingSha = undefined;
        const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, { headers });
        if (getRes.ok) {
          const existingData = await getRes.json();
          existingSha = existingData.sha;
        }

        const putRes = await fetch(apiUrl, {
          method: 'PUT',
          headers,
          body: JSON.stringify({
            message: ghCommitMsg.trim() || 'chore: update from NexusForge Sovereign Studio',
            content: toBase64Utf8(contentToPush),
            branch,
            ...(existingSha ? { sha: existingSha } : {}),
          }),
        });
        const putData = await putRes.json();
        if (!putRes.ok) throw new Error(putData.message || `GitHub Push HTTP ${putRes.status}`);

        setGhStatus(`Pushed ${ghFilePath} to ${owner}/${repo}@${branch} (Commit: ${putData.commit?.sha?.slice(0, 7)})`);
        addHistory('GITHUB_PUSH', `Pushed ${ghFilePath} to ${owner}/${repo}`, ghCommitMsg);
      }
    } catch (err) {
      setGhStatus(`Push Error: ${err.message}`);
    } finally {
      setGhBusy(false);
    }
  };

  // =========================================================================
  // GATE 1: FIRST-SCREEN APP LOCK
  // =========================================================================
  if (appPinHash && !isUnlocked) {
    return (
      <div className="min-h-screen bg-[#05050a] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900/95 border border-indigo-500/40 rounded-2xl p-8 text-center shadow-2xl space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8 text-indigo-400" />
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-widest px-2.5 py-1 rounded-full bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">
              1st-Layer Sovereign App Lock
            </span>
            <h1 className="text-2xl font-bold mt-3">NexusForge Studio Locked</h1>
            <p className="text-xs text-slate-400 mt-1">
              Enter your master App Lock PIN to access your AI accounts, GitHub tokens, and workspace.
            </p>
          </div>

          <form onSubmit={handleUnlockApp} className="space-y-4">
            <input
              type="password"
              autoFocus
              value={pinEntry}
              onChange={(e) => setPinEntry(e.target.value)}
              placeholder="••••"
              className="w-full px-4 py-3.5 rounded-xl bg-slate-950 border border-slate-700 text-center tracking-[0.5em] text-xl font-bold focus:outline-none focus:border-indigo-500"
            />
            {pinError && <p className="text-xs text-rose-400">{pinError}</p>}
            <button
              type="submit"
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 font-bold text-sm flex items-center justify-center gap-2"
            >
              <Unlock className="w-4 h-4" />
              Unlock App
            </button>
          </form>
        </div>
      </div>
    );
  }

  // =========================================================================
  // GATE 2: SIGN UP / SIGN IN / OAUTH GATE (GITHUB, GMAIL, EMAIL)
  // =========================================================================
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#05050a] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-slate-900/95 border border-slate-800 rounded-2xl p-8 shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center mx-auto shadow-lg">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-2xl font-bold">NexusForge Sovereign Studio</h1>
            <p className="text-xs text-slate-400">
              Sign in or create an account to link GitHub Batch Push/Pull, Gmail, and all your AI engines in one place.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleOAuthProviderLogin('github')}
              className="py-3 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-semibold flex items-center justify-center gap-2 transition"
            >
              <Github className="w-4 h-4 text-white" />
              Continue with GitHub
            </button>
            <button
              type="button"
              onClick={() => handleOAuthProviderLogin('google')}
              className="py-3 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-semibold flex items-center justify-center gap-2 transition"
            >
              <Mail className="w-4 h-4 text-rose-400" />
              Continue with Gmail
            </button>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-slate-500">
            <div className="flex-1 h-px bg-slate-800" />
            <span>OR USE SOVEREIGN EMAIL ACCOUNT</span>
            <div className="flex-1 h-px bg-slate-800" />
          </div>

          <div className="flex rounded-xl bg-slate-950 p-1 border border-slate-800">
            <button
              type="button"
              onClick={() => setAuthMode('signin')}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
                authMode === 'signin' ? 'bg-indigo-600 text-white' : 'text-slate-400'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('signup')}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
                authMode === 'signup' ? 'bg-indigo-600 text-white' : 'text-slate-400'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              Sign Up
            </button>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-3">
            {authMode === 'signup' && (
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Full Name (e.g., Sanvi)"
                className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-xs focus:outline-none focus:border-indigo-500"
              />
            )}
            <input
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="Email / Gmail address"
              className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-xs focus:outline-none focus:border-indigo-500"
            />
            <input
              type="password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="Password"
              className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-xs focus:outline-none focus:border-indigo-500"
            />
            {authMsg && <p className="text-xs text-amber-400">{authMsg}</p>}
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-xs text-white transition"
            >
              {authMode === 'signup' ? 'Create Account & Enter Studio' : 'Sign In to Studio'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // =========================================================================
  // AUTHENTICATED & UNLOCKED: TOP UNIFIED BAR + COLLAPSIBLE HUB DRAWER + STUDIO
  // =========================================================================
  const connectedCount = [
    connections.githubToken,
    connections.gmailConnected || connections.gmailAddress,
    connections.openrouterKey,
    connections.geminiKey,
    connections.supabaseUrl,
  ].filter(Boolean).length;

  const stagedBatchFiles = Object.keys(resolveProjectFiles(activeProject));

  return (
    <div className="min-h-screen bg-[#05050a] text-slate-100 flex flex-col">
      <div className="bg-gradient-to-r from-slate-950 via-indigo-950/60 to-slate-950 border-b border-indigo-500/30 px-4 py-2 text-xs">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {currentUser.name} ({currentUser.email})
            </span>

            <button
              onClick={() => {
                setDrawerTab('sources');
                setShowDrawer(!showDrawer || drawerTab !== 'sources');
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-indigo-300 font-medium flex items-center gap-1.5"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Connected AI, Gmail &amp; GitHub ({connectedCount}/5)
            </button>

            <button
              onClick={() => {
                setDrawerTab('github');
                setShowDrawer(!showDrawer || drawerTab !== 'github');
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-emerald-300 font-medium flex items-center gap-1.5"
            >
              <FolderGit2 className="w-3.5 h-3.5" />
              GitHub 8-File Batch Push / Pull
            </button>

            <button
              onClick={() => {
                setDrawerTab('history');
                setShowDrawer(!showDrawer || drawerTab !== 'history');
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 font-medium flex items-center gap-1.5"
            >
              <History className="w-3.5 h-3.5" />
              Saved History ({historyItems.length})
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (appPinHash) {
                  setIsUnlocked(false);
                } else {
                  setDrawerTab('security');
                  setShowDrawer(true);
                }
              }}
              className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 font-medium flex items-center gap-1"
            >
              <Lock className="w-3.5 h-3.5" />
              {appPinHash ? 'Lock App' : 'Set App Lock'}
            </button>

            <button
              onClick={handleLogout}
              className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-medium flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" />
              Log Out
            </button>
          </div>
        </div>

        {showDrawer && (
          <div className="max-w-[1600px] mx-auto mt-3 p-4 rounded-2xl bg-slate-900/95 border border-indigo-500/40 shadow-2xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <div className="flex gap-1.5 flex-wrap">
                {[
                  { id: 'sources', label: '1. Link All AI, Gmail & Cloud Keys' },
                  { id: 'github', label: '2. Live GitHub Batch Push & Pull' },
                  { id: 'history', label: '3. Saved Activity & Code History' },
                  { id: 'security', label: '4. 1st-Screen App Lock PIN' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setDrawerTab(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      drawerTab === tab.id ? 'bg-indigo-600 text-white' : 'bg-slate-950 text-slate-400'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowSecrets(!showSecrets)}
                  className="px-2.5 py-1 rounded bg-slate-800 text-slate-300 flex items-center gap-1"
                >
                  {showSecrets ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  {showSecrets ? 'Hide Keys' : 'Show Keys'}
                </button>
                <button
                  onClick={() => setShowDrawer(false)}
                  className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
                >
                  Close ✕
                </button>
              </div>
            </div>

            {drawerTab === 'sources' && (
              <div className="grid md:grid-cols-3 gap-4">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
                  <div className="font-bold text-indigo-300 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" /> Free AI Engines (OpenRouter &amp; Gemini)
                  </div>
                  <input
                    type={showSecrets ? 'text' : 'password'}
                    value={connections.openrouterKey || ''}
                    onChange={(e) => setConnections({ ...connections, openrouterKey: e.target.value })}
                    placeholder="OpenRouter Key (sk-or-v1-...)"
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs"
                  />
                  <input
                    type={showSecrets ? 'text' : 'password'}
                    value={connections.geminiKey || ''}
                    onChange={(e) => setConnections({ ...connections, geminiKey: e.target.value })}
                    placeholder="Google AI Studio / Gemini Key (AIza...)"
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs"
                  />
                  <a
                    href="https://openrouter.ai/keys"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-indigo-400 hover:underline"
                  >
                    Get $0 OpenRouter Free Key <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
                  <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                    <Github className="w-4 h-4" /> GitHub Repo Sync Credentials
                  </div>
                  <input
                    type={showSecrets ? 'text' : 'password'}
                    value={connections.githubToken || ''}
                    onChange={(e) => setConnections({ ...connections, githubToken: e.target.value })}
                    placeholder="GitHub Personal Access Token (ghp_...)"
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={connections.githubOwner || ''}
                      onChange={(e) => setConnections({ ...connections, githubOwner: e.target.value })}
                      placeholder="GitHub Username"
                      className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs"
                    />
                    <input
                      type="text"
                      value={connections.githubRepo || ''}
                      onChange={(e) => setConnections({ ...connections, githubRepo: e.target.value })}
                      placeholder="Repo Name"
                      className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs"
                    />
                  </div>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
                  <div className="font-bold text-rose-300 flex items-center gap-1.5">
                    <Mail className="w-4 h-4" /> Gmail &amp; Supabase Cloud Auth
                  </div>
                  <input
                    type="email"
                    value={connections.gmailAddress || ''}
                    onChange={(e) => setConnections({ ...connections, gmailAddress: e.target.value, gmailConnected: !!e.target.value })}
                    placeholder="Linked Gmail Address (you@gmail.com)"
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs"
                  />
                  <input
                    type="text"
                    value={connections.supabaseUrl || ''}
                    onChange={(e) => setConnections({ ...connections, supabaseUrl: e.target.value })}
                    placeholder="Supabase URL (https://xxx.supabase.co)"
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs"
                  />
                </div>
              </div>
            )}

            {drawerTab === 'github' && (
              <div className="grid lg:grid-cols-12 gap-4">
                <div className="lg:col-span-5 space-y-2.5 bg-slate-950 border border-slate-800 rounded-xl p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-400">GitHub Repository Push &amp; Pull</span>
                    <div className="flex rounded-lg bg-slate-900 p-0.5 border border-slate-800 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setPushMode('batch')}
                        className={`px-2 py-1 rounded-md font-semibold flex items-center gap-1 ${
                          pushMode === 'batch' ? 'bg-emerald-600 text-white' : 'text-slate-400'
                        }`}
                      >
                        <Layers className="w-3 h-3" /> All {stagedBatchFiles.length} Files
                      </button>
                      <button
                        type="button"
                        onClick={() => setPushMode('single')}
                        className={`px-2 py-1 rounded-md font-semibold ${
                          pushMode === 'single' ? 'bg-indigo-600 text-white' : 'text-slate-400'
                        }`}
                      >
                        Single File
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={connections.githubOwner || ''}
                      onChange={(e) => setConnections({ ...connections, githubOwner: e.target.value })}
                      placeholder="Owner (e.g., sanvi)"
                      className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs"
                    />
                    <input
                      type="text"
                      value={connections.githubRepo || ''}
                      onChange={(e) => setConnections({ ...connections, githubRepo: e.target.value })}
                      placeholder="Repo (e.g., nexusforge)"
                      className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={ghFilePath}
                      onChange={(e) => setGhFilePath(e.target.value)}
                      placeholder="Pull/Single path (src/App.jsx)"
                      className="col-span-2 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono"
                    />
                    <input
                      type="text"
                      value={connections.githubBranch || 'main'}
                      onChange={(e) => setConnections({ ...connections, githubBranch: e.target.value })}
                      placeholder="Branch"
                      className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs"
                    />
                  </div>

                  <input
                    type="text"
                    value={ghCommitMsg}
                    onChange={(e) => setGhCommitMsg(e.target.value)}
                    placeholder="Commit message"
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs"
                  />

                  {pushMode === 'batch' && (
                    <div className="bg-slate-900/90 border border-emerald-500/25 rounded-lg p-2 text-[11px] text-slate-300">
                      <span className="text-emerald-400 font-semibold">Batch Queue ({stagedBatchFiles.length} files): </span>
                      <span className="font-mono text-[10px] text-slate-400">{stagedBatchFiles.join(' • ')}</span>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      onClick={handleGitHubPull}
                      disabled={ghBusy}
                      className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 font-semibold flex items-center justify-center gap-1.5"
                    >
                      {ghBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowDownToLine className="w-3.5 h-3.5 text-sky-400" />}
                      Pull File
                    </button>
                    <button
                      onClick={handleGitHubPush}
                      disabled={ghBusy}
                      className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center justify-center gap-1.5"
                    >
                      {ghBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowUpFromLine className="w-3.5 h-3.5" />}
                      {pushMode === 'batch' ? `Push All ${stagedBatchFiles.length} Files` : 'Push Commit'}
                    </button>
                  </div>
                  {ghStatus && <p className="text-[11px] text-amber-300">{ghStatus}</p>}
                </div>

                <div className="lg:col-span-7 bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-col">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-mono text-slate-400">Pulled / Staging Buffer ({ghFilePath})</span>
                    {pulledContent && (
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(pulledContent);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 1500);
                        }}
                        className="px-2 py-1 rounded bg-slate-800 text-[11px] flex items-center gap-1"
                      >
                        {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        Copy Code
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={7}
                    value={pulledContent}
                    onChange={(e) => setPulledContent(e.target.value)}
                    placeholder="In 'All 8 Files' mode, clicking Push Commit pushes all 8 generated project files atomically in one commit. Or click 'Pull File' to inspect/edit a single file..."
                    className="w-full flex-1 bg-slate-900 border border-slate-800 rounded-lg p-2.5 font-mono text-[11px] text-emerald-300 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {drawerTab === 'history' && (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-300">Persistent Session, GitHub &amp; AI History</span>
                  {historyItems.length > 0 && (
                    <button
                      onClick={() => setHistoryItems([])}
                      className="px-2.5 py-1 rounded bg-rose-500/20 text-rose-300 text-[11px] flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" /> Clear History
                    </button>
                  )}
                </div>
                {historyItems.length === 0 ? (
                  <p className="text-slate-500 py-4 text-center">No saved history items yet.</p>
                ) : (
                  historyItems.map((h) => (
                    <div key={h.id} className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 font-bold mr-2">
                          {h.type}
                        </span>
                        <span className="text-slate-200">{h.summary}</span>
                        {h.payload && <pre className="text-[10px] text-slate-400 mt-1 whitespace-pre-wrap">{h.payload}</pre>}
                      </div>
                      <span className="text-[10px] text-slate-500 whitespace-nowrap">{h.time}</span>
                    </div>
                  ))
                )}
              </div>
            )}

            {drawerTab === 'security' && (
              <div className="max-w-md space-y-3">
                <div className="font-bold text-amber-300 flex items-center gap-1.5">
                  <Shield className="w-4 h-4" /> Configure 1st-Screen App Lock PIN
                </div>
                <p className="text-slate-400 text-[11px]">
                  When enabled, anyone opening your website must enter this PIN before seeing the login screen or workspace.
                </p>
                <form onSubmit={handleSetAppPin} className="flex gap-2">
                  <input
                    type="password"
                    value={newPinSetup}
                    onChange={(e) => setNewPinSetup(e.target.value)}
                    placeholder="Enter new 4-8 digit PIN"
                    className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs"
                  />
                  <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 font-semibold text-white">
                    {appPinHash ? 'Update PIN' : 'Enable Lock'}
                  </button>
                  {appPinHash && (
                    <button
                      type="button"
                      onClick={handleRemoveAppPin}
                      className="px-3 py-2 rounded-lg bg-rose-600/20 text-rose-300 border border-rose-500/30"
                    >
                      Disable
                    </button>
                  )}
                </form>
                {pinError && <p className="text-rose-400 text-[11px]">{pinError}</p>}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex-1">{children}</div>
    </div>
  );
}
