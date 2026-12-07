# Zero-Trust Security, Privacy & Intellectual Property Policy

1. **Zero Dummy Data & Strict Owner Isolation:** Workspaces initialize completely empty and isolate all saved projects per authenticated user ID (`auth.uid()`).
2. **Volatile RAM-Only Credential Handling:** API keys (`sk-or-...`, provider tokens) are stored exclusively in volatile memory and are never persisted to disk or committed to Git.
3. **Automated Secret & Sink Scanning:** Every workspace is scanned prior to export for leaked API tokens and unsafe `eval()` execution sinks.
4. **Proprietary Ownership:** 100% of generated code, 3D shaders, SQL schemas, and documentation belong solely to the workspace owner.
