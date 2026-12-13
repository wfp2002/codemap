<p align="center">
  <img src="https://raw.githubusercontent.com/cytoscape/cytoscape.js/master/documentation/md/images/logo.png" alt="CodeMap Logo" width="120" height="120">
</p>

<h1 align="center">CodeMap</h1>

<p align="center">
  <strong>Interactive Source Code Analyzer & Visual Map Generator</strong>
</p>

<p align="center">
  <a href="#features">Features</a> •
  <a href="#demo">Demo</a> •
  <a href="#installation">Installation</a> •
  <a href="#usage">Usage</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#api">API</a> •
  <a href="#keyboard-shortcuts">Shortcuts</a> •
  <a href="#contributing">Contributing</a> •
  <a href="#license">License</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/node-%3E%3D18.x-brightgreen" alt="Node Version">
  <img src="https://img.shields.io/badge/license-MIT-blue" alt="License">
  <img src="https://img.shields.io/badge/version-1.0.0-orange" alt="Version">
  <img src="https://img.shields.io/badge/language-English-red" alt="Language">
</p>

---

## 🎯 Overview

CodeMap is an interactive source code analysis tool that parses JavaScript/TypeScript files and generates an interactive mind-map visualization showing:

- **Express Routes** (GET, POST, PUT, DELETE, PATCH, etc.)
- **Function declarations & expressions** (including arrow functions)
- **Function call hierarchies** (outgoing call chains)
- **Imports/Requires** (ES Modules & CommonJS)
- **Middleware chains**
- **Variable declarations**

Built with a **dark GitHub/VS Code-inspired theme**, CodeMap helps developers understand complex codebases at a glance.

---

## ✨ Features

### 📊 Interactive Visualization
- **6 Layout Algorithms**: CoSE (force-directed), Dagre (hierarchical), Concentric, Breadthfirst, Grid, Circle
- **Outgoing-only Highlighting**: Click any node to see only its outgoing call paths (depth-first, max 5 levels)
- **Configurable Thickness**: Real-time edge width and node border controls
- **Color-coded Elements**: Each element type has a distinct color preserved on selection

### 🎨 Visual Design
| Element | Shape | Color | Purpose |
|---------|-------|-------|---------|
| Route (GET) | Diamond | 🟢 Green | HTTP GET endpoints |
| Route (POST) | Diamond | 🟠 Orange | HTTP POST endpoints |
| Route (PUT/DELETE) | Diamond | 🔵 Blue/🔴 Red | Other HTTP methods |
| Function | Hexagon | 🟣 Purple | Local function declarations |
| Middleware | Tag | 🟡 Yellow | Express middleware |
| External Call | Octagon | 🟠 Orange | Built-ins & external libs |
| Import/Require | Ellipse | 🔵 Cyan | Module imports |

### 🎮 Interaction
- **Sidebar ↔ Graph Sync**: Click in sidebar → highlights in graph; click in graph → highlights in sidebar
- **Multi-level Highlighting**: Selected node (4px blue border) → direct calls (4px blue) → downstream (4px blue)
- **Dimmed Context**: Non-related nodes fade to 30% opacity, edges to 20%
- **Escape** to clear selection, **F** to fit view, **R** to reset, **1-7** for layouts

### 📋 Sidebar Panels
- **Routes**: All Express routes with method, path, handler, line number, middlewares
- **Functions**: All functions with type, params, line, and called functions
- **Imports**: All imports/requires with specifiers
- **Summary**: Statistics cards (routes, functions, calls, imports)

---

## 🚀 Demo

```
┌─────────────────────────────────────────────────────────────────┐
│  CodeMap                              [🔍] [🔄]                │
├──────────────────────┬──────────────────────────────────────────┤
│ Routes ▼ Functions ▼ │                                         │
│ Imports ▼ Summary    │    📄 index.js                           │
│                      │                                          │
│ POST /generateImage2 │    ┌─────────────┐                      │
│   ▸ f2pBodyParts     │    │ POST /gen.. │──────►│ f2pBodyParts │
│     ▸ TranslateDna   │    └─────────────┘       └──────┬──────┘
│   ▸ upFilePNG        │                               ▼       │
│     ▸ getContainer   │                          ┌──────────┐  │
│     ▸ getBlockBlob   │                          │TranslateD│  │
│     ▸ uploadFile     │                          └──────────┘  │
│                       │                               ▼       │
│ POST /equip           │                          ┌──────────┐  │
│   ▸ getTarray        │                          │getContainer│
│   ▸ generateNewTitan │                          └──────────┘  │
│   ▸ upFilePNG        │                               ▼       │
│   ▸ upFileGLB        │                          ┌──────────┐  │
│   ▸ bodyParts        │                          │getBlockBlob│
│                      │                          └──────────┘  │
│ [Layout: CoSE ▼]     │                               ▼       │
│ [Line: 2] [Border: 2]│                          ┌──────────┐  │
│ [🔍] [🏷️]            │                          │ uploadFile │
│                      │                          └──────────┘  │
│ Legend: █ Main █ Route █ Function █ Middleware █ Import █ Ext │
│ Status: Analysis complete: index.js                             │
└──────────────────────┴──────────────────────────────────────────┘
```

---

## 📦 Installation

### Requirements
- **Node.js** ≥ 18.x
- **npm** ≥ 9.x (or yarn/pnpm)

### Quick Start

```bash
# Clone the repository
git clone https://github.com/yourusername/codemap.git
cd codemap

# Install dependencies
cd app
npm install

# Start the server
npm start
# or for development
npm run dev
```

The server starts at **http://localhost:3000**

---

## 🎮 Usage

### 1. Select a File
- Use the dropdown to browse the workspace
- Directories shown with 📁, JS/TS files with 📄
- Supports `.js`, `.ts`, `.jsx`, `.tsx`, `.mjs`, `.cjs`

### 2. Analyze
- Click **"Analyze"** or press Enter
- Status bar shows progress: "Loading files..." → "Analyzing..." → "Analysis complete"

### 3. Explore
- **Click a route** in sidebar → see its outgoing call chain
- **Click a function** → see what it calls
- **Click a node in graph** → sidebar highlights corresponding item
- **Adjust thickness** controls for better visibility

### 4. Layouts
| Layout | Best For |
|--------|----------|
| **CoSE** | General purpose, force-directed |
| **Dagre** | Hierarchical, top-down flow |
| **Concentric** | Central node with rings |
| **Breadthfirst** | Tree-like structures |
| **Grid** | Aligned, organized view |
| **Circle** | Circular overview |

---

## 🏗 Architecture

```
codemap/
├── app/
│   ├── package.json          # Dependencies
│   ├── server.js             # Express API server
│   ├── analyzer.js           # AST analyzer (Acorn)
│   └── public/
│       ├── index.html        # Main UI (dark theme)
│       └── app.js            # Cytoscape.js frontend
└── README.md
```

### Backend (Node.js + Express)
- **`/api/files`** - Lists workspace files (recursive, filters JS/TS)
- **`/api/analyze`** - POST `{ filePath }` → returns analysis JSON
- **`/api/health`** - Health check endpoint

### Frontend (Vanilla JS + Cytoscape.js)
- **Single-page app** with sidebar + graph canvas
- **Cytoscape.js** for graph rendering & layouts
- **Cytoscape-Dagre** for hierarchical layout
- **Vanilla ES6** - no build step required

### AST Analysis (Acorn + Acorn-Walk)
- Parses ES2022+ syntax (modules, async/await, optional chaining, etc.)
- Handles both `module` and `script` source types
- Extracts routes, functions, calls, imports, variables
- Resolves anonymous route handlers to function bodies

---

## 🔌 API Reference

### GET `/api/files`
List workspace files
```json
{
  "files": [
    { "name": "index.js", "path": "index.js", "isDirectory": false, "extension": ".js" },
    { "name": "src", "path": "src", "isDirectory": true, "extension": null }
  ],
  "currentDir": "."
}
```

### POST `/api/analyze`
Analyze a JavaScript/TypeScript file
```json
// Request
{ "filePath": "src/routes/users.js" }

// Response
{
  "file": "/absolute/path/src/routes/users.js",
  "routes": [
    {
      "method": "POST",
      "path": "/users",
      "handler": "createUser",
      "params": ["req", "res"],
      "middlewares": ["auth", "validate"],
      "isAsync": true,
      "line": 42,
      "endLine": 67,
      "calls": ["validateInput", "db.insert", "sendEmail"]
    }
  ],
  "functions": [
    {
      "name": "createUser",
      "params": ["req", "res"],
      "calls": ["validateInput", "db.insert", "sendEmail"],
      "line": 10,
      "endLine": 30,
      "type": "declaration",
      "async": true
    }
  ],
  "functionCalls": [...],
  "imports": [...],
  "variables": [...],
  "summary": { "totalRoutes": 5, "totalFunctions": 12, "totalCalls": 45, "totalImports": 8 }
}
```

### GET `/api/health`
```json
{ "status": "ok", "timestamp": "2024-01-15T10:30:00.000Z" }
```

---

## ⌨ Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Escape` | Clear selection |
| `F` | Fit graph to view |
| `R` | Reset view (zoom 1, pan 0) |
| `1` | CoSE layout |
| `2` | Dagre layout |
| `3` | Concentric layout |
| `4` | Breadthfirst layout |
| `5` | Grid layout |
| `6` | Circle layout |
| `7` | fCoSE layout |
| `+`/`-` | Zoom in/out (via buttons) |

---

## 🔧 Configuration

### Thickness Controls (in UI)
| Setting | Default | Range | Description |
|---------|---------|-------|-------------|
| Line | 2px | 1-10 | Base edge thickness |
| Border | 2px | 1-10 | Base node border |
| Selected Line | +4px | Auto | Applied to selected + connected |
| Selected Border | +2px | Auto | Applied to selected + connected |

### Environment Variables
```bash
PORT=3000              # Server port (default: 3000)
WORKSPACE_ROOT=/path   # Workspace root (default: project root)
```

---

## 🛠 Development

```bash
# Install dependencies
cd app && npm install

# Run with auto-reload (requires nodemon)
npm run dev

# Run tests
npm test

# Lint
npm run lint
```

### Project Structure
```
app/
├── server.js          # Express server + API routes
├── analyzer.js        # AST analysis engine
├── package.json
└── public/
    ├── index.html     # Main HTML (embedded CSS)
    └── app.js         # Frontend logic (Cytoscape)
```

---

## 📝 Example Output

Analyzing a typical Express file yields:

```json
{
  "file": "/project/src/app.js",
  "summary": {
    "totalRoutes": 12,
    "totalFunctions": 8,
    "totalCalls": 45,
    "totalImports": 15
  },
  "routes": [
    { "method": "GET", "path": "/users", "handler": "getUsers", "calls": ["db.query", "formatUsers"] },
    { "method": "POST", "path": "/users", "handler": "createUser", "calls": ["validate", "hashPassword", "db.insert"] }
  ],
  "functions": [
    { "name": "getUsers", "calls": ["db.query", "formatUsers"], "type": "declaration" },
    { "name": "createUser", "calls": ["validate", "hashPassword", "db.insert"], "type": "arrow" }
  ]
}
```

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

### Code Style
- **ESLint** + **Prettier** configured
- **ES6+** syntax preferred
- **JSDoc** comments for public functions
- **Vanilla JS** - no framework dependencies

---

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

```
MIT License

Copyright (c) 2024 CodeMap Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 🙏 Acknowledgments

- **[Cytoscape.js](https://js.cytoscape.org/)** - Graph visualization library
- **[Cytoscape-Dagre](https://github.com/cytoscape/cytoscape.js-dagre)** - Hierarchical layout
- **[Acorn](https://acornjs.org/)** - JavaScript parser
- **[Acorn-Walk](https://github.com/acornjs/acorn-walk)** - AST walker
- **[Express](https://expressjs.com/)** - Web framework
- **Dagre** - Graph layout for hierarchical views

---

## 📞 Support

- **Issues**: [GitHub Issues](https://github.com/yourusername/codemap/issues)
- **Discussions**: [GitHub Discussions](https://github.com/yourusername/codemap/discussions)
- **Email**: your.email@example.com

---

<p align="center">
  Made with ❤️ for developers who want to understand their codebases better.
</p>

<p align="center">
  <a href="#top">Back to top ↑</a>
</p>