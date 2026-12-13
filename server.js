const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { analyzeFile } = require('./analyzer');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// API endpoint to analyze a file
app.post('/api/analyze', (req, res) => {
  try {
    const { filePath } = req.body;
    
    if (!filePath) {
      return res.status(400).json({ error: 'filePath is required' });
    }

    // Resolve the file path - allow relative paths from the workspace root
    const workspaceRoot = path.resolve(__dirname, '..');
    const fullPath = path.isAbsolute(filePath) 
      ? filePath 
      : path.resolve(workspaceRoot, filePath);

    // Security check - ensure the file is within the workspace
    if (!fullPath.startsWith(workspaceRoot)) {
      return res.status(403).json({ error: 'Access denied: file must be within workspace' });
    }

    // Check if file exists
    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: `File not found: ${filePath}` });
    }

    // Check if it's a JavaScript/TypeScript file
    const ext = path.extname(fullPath).toLowerCase();
    if (!['.js', '.ts', '.jsx', '.tsx', '.mjs', '.cjs'].includes(ext)) {
      return res.status(400).json({ error: 'Only JavaScript/TypeScript files are supported' });
    }

    // Analyze the file
    const result = analyzeFile(fullPath);
    res.json(result);
  } catch (error) {
    console.error('Analysis error:', error);
    res.status(500).json({ error: error.message });
  }
});

// API endpoint to list files in workspace (for file picker)
app.get('/api/files', (req, res) => {
  try {
    const workspaceRoot = path.resolve(__dirname, '..');
    const { dir } = req.query;
    
    const targetDir = dir ? path.resolve(workspaceRoot, dir) : workspaceRoot;
    
    // Security check
    if (!targetDir.startsWith(workspaceRoot)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (!fs.existsSync(targetDir)) {
      return res.status(404).json({ error: 'Directory not found' });
    }

    const items = fs.readdirSync(targetDir, { withFileTypes: true })
      .filter(item => !item.name.startsWith('.') && item.name !== 'node_modules')
      .map(item => ({
        name: item.name,
        path: path.relative(workspaceRoot, path.join(targetDir, item.name)),
        isDirectory: item.isDirectory(),
        extension: item.isFile() ? path.extname(item.name) : null
      }))
      .sort((a, b) => {
        // Directories first
        if (a.isDirectory !== b.isDirectory) {
          return a.isDirectory ? -1 : 1;
        }
        return a.name.localeCompare(b.name);
      });

    res.json({ files: items, currentDir: path.relative(workspaceRoot, targetDir) || '.' });
  } catch (error) {
    console.error('File listing error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Serve the main HTML for all other routes (SPA)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`CodeMap Analyzer running on http://localhost:${PORT}`);
  console.log(`Workspace: ${path.resolve(__dirname, '..')}`);
});