// CodeMap Frontend Application
class CodeMapApp {
  constructor() {
    this.cy = null;
    this.currentData = null;
    this.selectedNodeId = null;
    this.showEdges = true;
    this.showLabels = true;
    this.currentLayout = 'cose';
    this.edgeThickness = 2;
    this.selectedEdgeThickness = 6;
    this.borderThickness = 2;
    this.selectedBorderThickness = 4;

    this.initElements();
    this.initEventListeners();

    try {
      this.initCytoscape();
    } catch (e) {
      console.error('Cytoscape init error:', e);
      this.setStatus('error', 'Failed to initialize graph');
    }

    this.loadFileList().catch(e => {
      console.error('loadFileList error:', e);
      this.setStatus('error', 'Failed to load files');
    });
  }

  initElements() {
    this.fileSelect = document.getElementById('fileSelect');
    this.analyzeBtn = document.getElementById('analyzeBtn');
    this.refreshBtn = document.getElementById('refreshBtn');
    this.tabButtons = document.querySelectorAll('.sidebar-tab button');
    this.panels = document.querySelectorAll('.panel');
    this.routesList = document.getElementById('routesList');
    this.functionsList = document.getElementById('functionsList');
    this.importsList = document.getElementById('importsList');
    this.summaryContent = document.getElementById('summaryContent');
    this.zoomInBtn = document.getElementById('zoomIn');
    this.zoomOutBtn = document.getElementById('zoomOut');
    this.fitViewBtn = document.getElementById('fitView');
    this.resetViewBtn = document.getElementById('resetView');
    this.layoutSelect = document.getElementById('layoutSelect');
    this.toggleEdgesBtn = document.getElementById('toggleEdges');
    this.toggleLabelsBtn = document.getElementById('toggleLabels');
    this.edgeThicknessInput = document.getElementById('edgeThickness');
    this.borderThicknessInput = document.getElementById('borderThickness');
    this.statusDot = document.getElementById('statusDot');
    this.statusText = document.getElementById('statusText');
    this.fileInfo = document.getElementById('fileInfo');
    this.statsInfo = document.getElementById('statsInfo');
    this.loadingOverlay = document.getElementById('loadingOverlay');
    this.loadingText = document.getElementById('loadingText');
  }

  initEventListeners() {
    this.fileSelect.addEventListener('change', () => this.onFileSelect());
    this.analyzeBtn.addEventListener('click', () => this.analyzeFile());
    this.refreshBtn.addEventListener('click', () => this.loadFileList());
    this.tabButtons.forEach(btn => {
      btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
    });
    this.zoomInBtn.addEventListener('click', () => this.cy.zoom(this.cy.zoom() * 1.2));
    this.zoomOutBtn.addEventListener('click', () => this.cy.zoom(this.cy.zoom() / 1.2));
    this.fitViewBtn.addEventListener('click', () => this.cy.fit(null, 50));
    this.resetViewBtn.addEventListener('click', () => this.resetView());
    this.layoutSelect.addEventListener('change', () => this.changeLayout());
    this.toggleEdgesBtn.addEventListener('click', () => this.toggleEdges());
    this.toggleLabelsBtn.addEventListener('click', () => this.toggleLabels());
    this.edgeThicknessInput.addEventListener('change', () => this.updateThickness());
    this.edgeThicknessInput.addEventListener('input', () => this.updateThickness());
    this.borderThicknessInput.addEventListener('change', () => this.updateThickness());
    this.borderThicknessInput.addEventListener('input', () => this.updateThickness());
    this.edgeThickness = parseFloat(this.edgeThicknessInput.value) || 2;
    this.borderThickness = parseFloat(this.borderThicknessInput.value) || 2;
    this.selectedEdgeThickness = this.edgeThickness + 4;
    this.selectedBorderThickness = this.borderThickness + 2;
    document.addEventListener('keydown', (e) => this.handleKeyboard(e));
  }

  initCytoscape() {
    this.cy = cytoscape({
      container: document.getElementById('cy'),
      boxSelectionEnabled: true,
      autoungrabify: false,
      autounselectify: false,
      headless: false,
      style: this.getStylesheet(),
      layout: {
        name: this.currentLayout,
        animate: true,
        animationDuration: 500,
        ...this.getLayoutOptions(this.currentLayout)
      }
    });

    this.cy.on('tap', 'node', (e) => this.onNodeTap(e.target));
    this.cy.on('tap', (e) => {
      if (e.target === this.cy) {
        this.clearSelection();
      }
    });
    this.cy.on('mouseover', 'node', (e) => this.onNodeHover(e.target, true));
    this.cy.on('mouseout', 'node', (e) => this.onNodeHover(e.target, false));
    this.cy.on('cxttap', 'node', (e) => this.showContextMenu(e));
    document.getElementById('cy').addEventListener('contextmenu', (e) => e.preventDefault());
  }

  getStylesheet() {
    return [
      {
        selector: 'node',
        style: {
          'label': 'data(label)',
          'font-size': '11px',
          'font-family': '-apple-system, BlinkMacSystemFont, Segoe UI, sans-serif',
          'font-weight': 500,
          'color': '#e6edf3',
          'text-outline-width': 2,
          'text-outline-color': '#0d1117',
          'text-valign': 'center',
          'text-halign': 'center',
          'text-wrap': 'wrap',
          'text-max-width': '120px',
          'background-color': 'data(color)',
          'border-width': 2,
          'border-color': '#30363d',
          'border-opacity': 1,
          'width': 'data(size)',
          'height': 'data(size)',
          'min-zoomed-font-size': 8,
          'overlay-padding': '6px',
          'z-index': 10
        }
      },
      {
        selector: 'edge',
        style: {
          'width': 1.5,
          'line-color': '#30363d',
          'target-arrow-color': '#30363d',
          'target-arrow-shape': 'triangle',
          'curve-style': 'bezier',
          'opacity': 0.7,
          'label': 'data(label)',
          'font-size': '8px',
          'color': '#8b949e',
          'text-outline-width': 1,
          'text-outline-color': '#0d1117',
          'edge-text-rotation': 'autorotate',
          'z-index': 1
        }
      },
      {
        selector: 'node.dimmed',
        style: {
          'opacity': 0.3,
          'border-color': '#30363d',
          'border-width': 2,
          'background-color': '#161b22',
          'color': '#484f58',
          'text-outline-color': '#0d1117',
          'text-outline-width': 1
        }
      },
      {
        selector: 'edge.dimmed',
        style: {
          'opacity': 0.2,
          'line-color': '#30363d',
          'target-arrow-color': '#30363d',
          'width': 1.5
        }
      },
      {
        selector: 'node.selected',
        style: {
          'border-color': '#58a6ff',
          'border-width': 4,
          'border-opacity': 1,
          'text-outline-color': '#58a6ff',
          'text-outline-width': 4,
          'background-color': '#1a3a5c',
          'box-shadow': '0 0 20px #58a6ff',
          'shadow-color': '#58a6ff',
          'shadow-blur': 15,
          'shadow-opacity': 0.8,
          'width': 'calc(data(size) * 1.3)',
          'height': 'calc(data(size) * 1.3)',
          'font-size': '13px',
          'font-weight': 700,
          'z-index': 9999
        }
      },
      {
        selector: 'node.highlighted',
        style: {
          'border-color': '#3fb950',
          'border-width': 3,
          'background-color': '#1a3a2e',
          'box-shadow': '0 0 15px #3fb950',
          'shadow-color': '#3fb950',
          'shadow-blur': 10,
          'shadow-opacity': 0.6
        }
      },
      {
        selector: 'node.connected-to-selected',
        style: {
          'border-color': '#58a6ff',
          'border-width': 4,
          'opacity': 1,
          'background-color': '#1a3a5c',
          'box-shadow': '0 0 15px #58a6ff',
          'shadow-color': '#58a6ff',
          'shadow-blur': 10,
          'shadow-opacity': 0.6,
          'z-index': 8000
        }
      },
      {
        selector: 'edge.connected-to-selected',
        style: {
          'line-color': '#58a6ff',
          'target-arrow-color': '#58a6ff',
          'width': 5.5,
          'opacity': 1,
          'z-index': 5000
        }
      },
      {
        selector: 'node.file-root',
        style: {
          'shape': 'round-rectangle',
          'padding': '10px',
          'font-weight': 700,
          'font-size': '13px'
        }
      },
      {
        selector: 'node.route',
        style: {
          'shape': 'diamond',
          'font-size': '10px'
        }
      },
      {
        selector: 'node.function',
        style: {
          'shape': 'hexagon',
          'font-size': '10px'
        }
      },
      {
        selector: 'node.middleware',
        style: {
          'shape': 'tag',
          'font-size': '9px'
        }
      },
      {
        selector: 'node.import',
        style: {
          'shape': 'ellipse',
          'font-size': '9px'
        }
      },
      {
        selector: 'node.variable',
        style: {
          'shape': 'rectangle',
          'font-size': '9px'
        }
      },
      {
        selector: 'node.class',
        style: {
          'shape': 'round-rectangle',
          'font-size': '10px'
        }
      },
      {
        selector: 'edge',
        style: {
          'width': 1.5,
          'line-color': '#30363d',
          'target-arrow-color': '#30363d',
          'target-arrow-shape': 'triangle',
          'curve-style': 'bezier',
          'opacity': 0.7,
          'label': 'data(label)',
          'font-size': '8px',
          'color': '#8b949e',
          'text-outline-width': 1,
          'text-outline-color': '#0d1117',
          'edge-text-rotation': 'autorotate',
          'z-index': 1
        }
      },
      {
        selector: 'edge.calls',
        style: {
          'line-color': '#39c5cf',
          'target-arrow-color': '#39c5cf',
          'line-style': 'solid'
        }
      },
      {
        selector: 'edge.route-handler',
        style: {
          'line-color': '#58a6ff',
          'target-arrow-color': '#58a6ff',
          'line-style': 'dashed'
        }
      },
      {
        selector: 'edge.middleware',
        style: {
          'line-color': '#d29922',
          'target-arrow-color': '#d29922',
          'line-style': 'dotted'
        }
      },
      {
        selector: 'edge.import',
        style: {
          'line-color': '#a371f7',
          'target-arrow-color': '#a371f7',
          'line-style': 'solid'
        }
      },
      {
        selector: 'edge.route-calls',
        style: {
          'line-color': '#f85149',
          'target-arrow-color': '#f85149',
          'line-style': 'solid',
          'width': 2
        }
      },
      {
        selector: 'node.external-call',
        style: {
          'shape': 'octagon',
          'font-size': '9px',
          'border-width': 2,
          'border-color': '#ff9f43',
          'background-color': '#2d1f0a'
        }
      },
      {
        selector: 'edge.external-call',
        style: {
          'line-color': '#ff9f43',
          'target-arrow-color': '#ff9f43',
          'line-style': 'dashed',
          'width': 1.5
        }
      },
      {
        selector: 'edge:selected',
        style: {
          'line-color': '#58a6ff',
          'target-arrow-color': '#58a6ff',
          'width': 3,
          'opacity': 1
        }
      },
      {
        selector: '.hidden-edge',
        style: {
          'display': 'none'
        }
      },
      {
        selector: '.hidden-label',
        style: {
          'label': ''
        }
      }
    ];
  }

  getLayoutOptions(name) {
    const options = {
      fcose: {
        name: 'fcose',
        quality: 'proof',
        randomize: true,
        animate: true,
        animationDuration: 800,
        nodeRepulsion: 4500,
        idealEdgeLength: 150,
        edgeElasticity: 0.45,
        nestingFactor: 0.1,
        gravity: 0.25,
        numIter: 2500,
        tile: true,
        tilingPaddingVertical: 20,
        tilingPaddingHorizontal: 20
      },
      cose: {
        name: 'cose',
        animate: true,
        animationDuration: 500,
        nodeRepulsion: 4000,
        idealEdgeLength: 100,
        edgeElasticity: 0.5,
        nestingFactor: 0.1,
        gravity: 0.25,
        numIter: 1000
      },
      dagre: {
        name: 'dagre',
        animate: true,
        animationDuration: 500,
        rankDir: 'TB',
        ranker: 'longest-path',
        nodeSep: 80,
        edgeSep: 30,
        rankSep: 100
      },
      concentric: {
        name: 'concentric',
        animate: true,
        animationDuration: 500,
        minNodeSpacing: 50,
        boundingBox: undefined,
        avoidOverlap: true,
        height: undefined,
        width: undefined,
        concentric: (node) => node.degree()
      },
      breadthfirst: {
        name: 'breadthfirst',
        animate: true,
        animationDuration: 500,
        directed: true,
        roots: '#file-root',
        maximal: false
      },
      grid: {
        name: 'grid',
        animate: true,
        animationDuration: 500,
        fit: true,
        padding: 50,
        avoidOverlap: true
      },
      circle: {
        name: 'circle',
        animate: true,
        animationDuration: 500,
        fit: true,
        padding: 50,
        avoidOverlap: true,
        radius: undefined,
        startAngle: 3/2 * Math.PI,
        counterclockwise: false
      }
    };
    return options[name] || options.fcose;
  }

  async loadFileList() {
    try {
      this.setStatus('loading', 'Loading files...');
      const response = await fetch('/api/files');
      const data = await response.json();
      this.populateFileSelect(data.files);
      this.setStatus('ready', 'Ready to analyze');
    } catch (error) {
      console.error('Error loading files:', error);
      this.setStatus('error', 'Failed to load files');
    }
  }

  populateFileSelect(files) {
    const jsFiles = files.filter(f =>
      !f.isDirectory && ['.js', '.ts', '.jsx', '.tsx', '.mjs', '.cjs'].includes(f.extension)
    );
    const dirs = files.filter(f => f.isDirectory);
    this.fileSelect.innerHTML = '<option value="">Select a file to analyze...</option>';
    if (dirs.length > 0) {
      const dirGroup = document.createElement('optgroup');
      dirGroup.label = 'Directories';
      dirs.forEach(dir => {
        const opt = document.createElement('option');
        opt.value = dir.path;
        opt.textContent = dir.name + '/';
        dirGroup.appendChild(opt);
      });
      this.fileSelect.appendChild(dirGroup);
    }
    if (jsFiles.length > 0) {
      const fileGroup = document.createElement('optgroup');
      fileGroup.label = 'JavaScript/TypeScript Files';
      jsFiles.forEach(file => {
        const opt = document.createElement('option');
        opt.value = file.path;
        opt.textContent = file.name;
        fileGroup.appendChild(opt);
      });
      this.fileSelect.appendChild(fileGroup);
    }
    this.fileSelect.disabled = false;
    this.analyzeBtn.disabled = true;
  }

  onFileSelect() {
    this.analyzeBtn.disabled = !this.fileSelect.value;
  }

  async analyzeFile() {
    const filePath = this.fileSelect.value;
    if (!filePath) return;

    this.showLoading(true, 'Analyzing ' + filePath + '...');
    this.setStatus('analyzing', 'Analyzing ' + filePath + '...');

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filePath })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Analysis error');
      }

      this.currentData = data;
      this.buildGraph(data);
      this.updateSidebar(data);
      this.updateStatusBar(data);

      this.setStatus('ready', 'Analysis complete: ' + filePath);
      this.showLoading(false);
    } catch (error) {
      console.error('Analysis error:', error);
      this.setStatus('error', 'Error: ' + error.message);
      this.showLoading(false);
      alert('Error analyzing file: ' + error.message);
    }
  }

  buildGraph(data) {
    const elements = [];

    data.routes.forEach((route, index) => {
      if (route.method === 'USE') return;

      const routeId = 'route-' + index;
      const methodClass = route.method.toLowerCase();
      const color = this.getMethodColor(route.method);

      elements.push({
        group: 'nodes',
        data: {
          id: routeId,
          label: route.method + ' ' + route.path,
          type: 'route',
          color: color,
          size: 45,
          method: route.method,
          path: route.path,
          handler: route.handler,
          line: route.line,
          middlewares: route.middlewares,
          isAsync: route.isAsync,
          params: route.params
        },
        classes: 'route ' + methodClass
      });

      if (route.handler && route.handler !== 'anonymous') {
        const handlerId = this.findFunctionNodeId(route.handler, data.functions);
        if (handlerId) {
          elements.push({
            group: 'edges',
            data: {
              id: 'edge-route-' + routeId + '-' + handlerId,
              source: routeId,
              target: handlerId,
              type: 'route-handler',
              label: 'handler'
            },
            classes: 'route-handler'
          });
        }
      }

      route.middlewares.forEach((mw, mi) => {
        const mwId = 'middleware-' + index + '-' + mi;
        elements.push({
          group: 'nodes',
          data: {
            id: mwId,
            label: mw,
            type: 'middleware',
            color: '#d29922',
            size: 35,
            name: mw
          },
          classes: 'middleware'
        });

        elements.push({
          group: 'edges',
          data: {
            id: 'edge-route-' + routeId + '-' + mwId,
            source: routeId,
            target: mwId,
            type: 'middleware',
            label: 'middleware'
          },
          classes: 'middleware'
        });
      });

      if (route.calls && route.calls.length > 0) {
        route.calls.forEach(calledName => {
          const targetId = this.findFunctionNodeId(calledName, data.functions);
          if (targetId) {
            elements.push({
              group: 'edges',
              data: {
                id: 'edge-route-call-' + routeId + '-' + targetId,
                source: routeId,
                target: targetId,
                type: 'route-calls',
                label: 'call'
              },
              classes: 'route-calls'
            });
          }
        });
      }
    });

    data.functions.forEach((func, index) => {
      const funcId = 'func-' + index;
      elements.push({
        group: 'nodes',
        data: {
          id: funcId,
          label: func.name,
          type: 'function',
          color: '#a371f7',
          size: 40,
          name: func.name,
          params: func.params,
          line: func.line,
          funcType: func.type,
          isAsync: func.async,
          calls: func.calls
        },
        classes: 'function'
      });

      func.calls.forEach(calledName => {
        const targetId = this.findFunctionNodeId(calledName, data.functions);
        if (targetId) {
          elements.push({
            group: 'edges',
            data: {
              id: 'edge-call-' + funcId + '-' + targetId,
              source: funcId,
              target: targetId,
              type: 'calls',
              label: 'call'
            },
            classes: 'calls'
          });
        } else {
          const extId = 'ext-' + calledName.replace(/[^a-zA-Z0-9]/g, '_') + '-' + funcId;
          const existingExt = elements.find(e => e.data && e.data.id === extId);
          if (!existingExt) {
            elements.push({
              group: 'nodes',
              data: {
                id: extId,
                label: calledName,
                type: 'external-call',
                color: '#ff9f43',
                size: 30,
                name: calledName,
                isExternal: true
              },
              classes: 'external-call'
            });
          }
          elements.push({
            group: 'edges',
            data: {
              id: 'edge-call-' + funcId + '-' + extId,
              source: funcId,
              target: extId,
              type: 'external-call',
              label: 'call'
            },
            classes: 'external-call'
          });
        }
      });
    });

    this.cy.elements().remove();
    this.cy.add(elements);
    this.applyLayout();
    setTimeout(() => this.cy.fit(null, 50), 100);
  }

  findFunctionNodeId(name, functions) {
    const index = functions.findIndex(f => f.name === name);
    return index !== -1 ? 'func-' + index : null;
  }

  getMethodColor(method) {
    const colors = {
      'GET': '#3fb950',
      'POST': '#d29922',
      'PUT': '#58a6ff',
      'DELETE': '#f85149',
      'PATCH': '#a371f7',
      'HEAD': '#8b949e',
      'OPTIONS': '#8b949e',
      'ALL': '#f85149',
      'USE': '#8b949e'
    };
    return colors[method] || '#58a6ff';
  }

  applyLayout() {
    const layoutName = this.layoutSelect.value;
    const options = this.getLayoutOptions(layoutName);
    const layout = this.cy.layout({ ...options, name: layoutName });
    layout.run();
  }

  changeLayout() {
    this.applyLayout();
  }

  resetView() {
    this.cy.animate({
      zoom: 1,
      pan: { x: 0, y: 0 }
    }, { duration: 300 });
  }

  toggleEdges() {
    this.showEdges = !this.showEdges;
    this.toggleEdgesBtn.classList.toggle('active', this.showEdges);
    if (this.showEdges) {
      this.cy.edges().removeClass('hidden-edge');
    } else {
      this.cy.edges().addClass('hidden-edge');
    }
  }

  toggleLabels() {
    this.showLabels = !this.showLabels;
    this.toggleLabelsBtn.classList.toggle('active', this.showLabels);
    if (this.showLabels) {
      this.cy.nodes().removeClass('hidden-label');
      this.cy.edges().removeClass('hidden-label');
    } else {
      this.cy.nodes().addClass('hidden-label');
      this.cy.edges().addClass('hidden-label');
    }
  }

  onNodeTap(node) {
    this.cy.nodes().removeClass('selected dimmed');
    this.cy.edges().removeClass('dimmed');
    this.cy.edges().forEach(edge => {
      edge.style({
        'width': this.edgeThickness,
        'opacity': 0.7
      });
    });
    node.addClass('selected');
    this.selectedNodeId = node.id();
    this.cy.nodes().not(node).addClass('dimmed');
    this.cy.edges().addClass('dimmed');
    this.cy.edges().forEach(edge => {
      if (edge.hasClass('dimmed')) {
        edge.style({
          'width': this.edgeThickness * 0.5,
          'opacity': 0.2
        });
      }
    });
    this.highlightConnections(node);
    this.updateSidebarSelection(node);
  }

  onNodeHover(node, isHover) {
    if (isHover) {
      node.addClass('highlighted');
      this.highlightConnections(node);
    } else {
      node.removeClass('highlighted');
      if (this.selectedNodeId) {
        const selected = this.cy.$id(this.selectedNodeId);
        if (selected.length) {
          this.highlightConnections(selected);
        }
      } else {
        this.cy.nodes().removeClass('highlighted connected-to-selected dimmed');
        this.cy.edges().removeClass('connected-to-selected dimmed');
        this.cy.edges().forEach(edge => {
          edge.style({
            'width': this.edgeThickness,
            'opacity': 0.7
          });
        });
      }
    }
  }

  highlightConnections(node) {
    this.cy.nodes().removeClass('highlighted connected-to-selected');
    this.cy.edges().removeClass('connected-to-selected');

    const visited = new Set();
    visited.add(node.id());

    const followOutgoing = (currentNode, depth = 0) => {
      if (depth > 5) return;
      const outgoingEdges = currentNode.outgoers('edge');
      outgoingEdges.forEach(edge => {
        edge.removeClass('dimmed');
        edge.addClass('connected-to-selected');
        edge.style({
          'width': this.selectedEdgeThickness,
          'opacity': 1,
          'z-index': 5000
        });
        const targetNode = edge.target();
        if (!visited.has(targetNode.id())) {
          visited.add(targetNode.id());
          targetNode.addClass('connected-to-selected');
          followOutgoing(targetNode, depth + 1);
        }
      });
    };

    followOutgoing(node);
  }

  clearSelection() {
    this.cy.edges().forEach(edge => {
      edge.style({
        'width': this.edgeThickness,
        'opacity': 0.7
      });
    });
    this.cy.nodes().removeClass('selected highlighted connected-to-selected dimmed');
    this.cy.edges().removeClass('connected-to-selected dimmed');
    this.selectedNodeId = null;
    this.clearSidebarSelection();
  }

  updateThickness() {
    this.edgeThickness = parseFloat(this.edgeThicknessInput.value) || 2;
    this.borderThickness = parseFloat(this.borderThicknessInput.value) || 2;
    this.selectedEdgeThickness = this.edgeThickness + 4;
    this.selectedBorderThickness = this.borderThickness + 2;

    this.cy.edges().forEach(edge => {
      if (edge.hasClass('connected-to-selected')) {
        edge.style('width', this.selectedEdgeThickness);
      } else if (edge.hasClass('dimmed')) {
        edge.style('width', this.edgeThickness * 0.5);
      } else {
        edge.style('width', this.edgeThickness);
      }
    });
    this.cy.nodes().forEach(node => {
      if (node.hasClass('selected')) {
        node.style('border-width', this.selectedBorderThickness);
      } else if (node.hasClass('connected-to-selected')) {
        node.style('border-width', this.selectedBorderThickness);
      } else if (node.hasClass('dimmed')) {
        node.style('border-width', this.borderThickness);
      } else {
        node.style('border-width', this.borderThickness);
      }
    });
  }

  updateSidebar(data) {
    this.renderRoutes(data.routes);
    this.renderFunctions(data.functions, data.functionCalls);
    this.renderImports(data.imports);
    this.renderSummary(data);
  }

  renderRoutes(routes) {
    if (routes.length === 0) {
      this.routesList.innerHTML = `
        <div class="empty-state" style="padding: 20px;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M21 12V7H5V6H21"></path>
            <path d="M3 5v14h18"></path>
            <path d="M18 12a2 2 0 0 0 0-4 2 2 0 0 0 0 4Z"></path>
          </svg>
          <h3>No routes found</h3>
          <p>This file contains no Express routes (app.get, app.post, etc.)</p>
        </div>
      `;
      return;
    }
    this.routesList.innerHTML = routes.map((route, index) => `
      <div class="route-item" data-route-index="${index}" data-node-id="route-${index}">
        <span class="route-method ${route.method.toLowerCase()}">${route.method}</span>
        <div class="route-info">
          <div class="route-path">${route.path || '/'}</div>
          <div class="route-handler">Handler: ${route.handler}${route.isAsync ? ' (async)' : ''}</div>
          <div class="route-line">Line ${route.line}${route.middlewares.length ? ' \u2022 ' + route.middlewares.length + ' middleware(s)' : ''}</div>
        </div>
      </div>
    `).join('');
    this.routesList.querySelectorAll('.route-item').forEach(item => {
      item.addEventListener('click', () => {
        const nodeId = item.dataset.nodeId;
        const node = this.cy.$id(nodeId);
        if (node.length) {
          this.onNodeTap(node);
          this.cy.center(node);
        }
      });
    });
  }

  renderFunctions(functions, functionCalls) {
    if (functions.length === 0) {
      this.functionsList.innerHTML = `
        <div class="empty-state" style="padding: 20px;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
            <path d="M8 21h8"></path>
            <path d="M12 17v4"></path>
          </svg>
          <h3>No functions found</h3>
          <p>This file contains no detectable function declarations</p>
        </div>
      `;
      return;
    }
    this.functionsList.innerHTML = functions.map((func, index) => `
      <div class="function-item" data-func-index="${index}" data-node-id="func-${index}">
        <div class="function-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
            <path d="M8 21h8"></path>
            <path d="M12 17v4"></path>
          </svg>
        </div>
        <div class="function-info">
          <div class="function-name">${func.name}${func.isAsync ? ' (async)' : ''}</div>
          <div class="function-meta">
            <span class="function-tag">${func.type}</span>
            <span class="function-tag">Line ${func.line}</span>
            <span class="function-tag">Params: ${func.params.join(', ') || 'none'}</span>
          </div>
          ${func.calls.length > 0 ? `
            <div class="function-calls">
              ${func.calls.map(call => '<div class="call-item">' + call + '</div>').join('')}
            </div>
          ` : ''}
        </div>
      </div>
    `).join('');
    this.functionsList.querySelectorAll('.function-item').forEach(item => {
      item.addEventListener('click', () => {
        const nodeId = item.dataset.nodeId;
        const node = this.cy.$id(nodeId);
        if (node.length) {
          this.onNodeTap(node);
          this.cy.center(node);
        }
      });
    });
  }

  renderImports(imports) {
    if (imports.length === 0) {
      this.importsList.innerHTML = `
        <div class="empty-state" style="padding: 20px;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="17 8 12 3 7 8"></polyline>
            <line x1="12" y1="3" x2="12" y2="15"></line>
          </svg>
          <h3>No imports found</h3>
          <p>This file contains no import/require declarations</p>
        </div>
      `;
      return;
    }
    this.importsList.innerHTML = imports.map(imp => `
      <div class="import-item">
        <div class="import-source">${imp.isRequire ? 'require' : 'import'} <strong>'${imp.source}'</strong></div>
        <div class="import-specifiers">
          ${imp.specifiers.map(s => '<code>' + s.local + '</code>').join(', ')}
        </div>
      </div>
    `).join('');
  }

  renderSummary(data) {
    const summary = data.summary;
    this.summaryContent.innerHTML = `
      <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px;">
        <div class="stat-card" style="background: var(--bg-tertiary); border: 1px solid var(--border-color); border-radius: 6px; padding: 16px;">
          <div style="font-size: 2rem; font-weight: 700; color: #58a6ff;">${summary.totalRoutes}</div>
          <div style="font-size: 0.8rem; color: var(--text-secondary);">Express Routes</div>
        </div>
        <div class="stat-card" style="background: var(--bg-tertiary); border: 1px solid var(--border-color); border-radius: 6px; padding: 16px;">
          <div style="font-size: 2rem; font-weight: 700; color: #a371f7;">${summary.totalFunctions}</div>
          <div style="font-size: 0.8rem; color: var(--text-secondary);">Functions</div>
        </div>
        <div class="stat-card" style="background: var(--bg-tertiary); border: 1px solid var(--border-color); border-radius: 6px; padding: 16px;">
          <div style="font-size: 2rem; font-weight: 700; color: #39c5cf;">${summary.totalCalls}</div>
          <div style="font-size: 0.8rem; color: var(--text-secondary);">Function Calls</div>
        </div>
        <div class="stat-card" style="background: var(--bg-tertiary); border: 1px solid var(--border-color); border-radius: 6px; padding: 16px;">
          <div style="font-size: 2rem; font-weight: 700; color: #3fb950;">${summary.totalImports}</div>
          <div style="font-size: 0.8rem; color: var(--text-secondary);">Imports/Requires</div>
        </div>
      </div>
      <div style="margin-top: 16px; padding: 12px; background: var(--bg-tertiary); border: 1px solid var(--border-color); border-radius: 6px;">
        <div style="font-weight: 600; margin-bottom: 8px;">Analyzed file:</div>
        <div style="font-family: monospace; font-size: 0.8rem; color: var(--text-secondary); word-break: break-all;">${data.file}</div>
      </div>
    `;
  }

  updateSidebarSelection(node) {
    document.querySelectorAll('.route-item.selected, .function-item.selected').forEach(el => {
      el.classList.remove('selected');
    });
    const nodeId = node.id();
    const selector = '[data-node-id="' + nodeId + '"]';
    const item = document.querySelector(selector);
    if (item) {
      item.classList.add('selected');
      item.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  clearSidebarSelection() {
    document.querySelectorAll('.route-item.selected, .function-item.selected').forEach(el => {
      el.classList.remove('selected');
    });
  }

  switchTab(tabName) {
    this.tabButtons.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    this.panels.forEach(panel => {
      panel.classList.toggle('active', panel.id === 'panel-' + tabName);
    });
  }

  updateStatusBar(data) {
    const summary = data.summary;
    this.fileInfo.textContent = data.file.split('/').pop() || data.file;
    this.statsInfo.textContent = 'Routes: ' + summary.totalRoutes + ' \u2022 Functions: ' + summary.totalFunctions + ' \u2022 Calls: ' + summary.totalCalls + ' \u2022 Imports: ' + summary.totalImports;
  }

  setStatus(type, text) {
    this.statusText.textContent = text;
    this.statusDot.className = 'status-dot';
    if (type === 'ready') this.statusDot.classList.add('connected');
    else if (type === 'analyzing') this.statusDot.classList.add('analyzing');
    else if (type === 'loading') this.statusDot.classList.add('analyzing');
    else if (type === 'error') this.statusDot.style.background = '#f85149';
  }

  showLoading(show, text) {
    this.loadingOverlay.classList.toggle('hidden', !show);
    this.loadingText.textContent = text;
  }

  showContextMenu(event) {
    event.preventDefault();
  }

  handleKeyboard(e) {
    if (e.key === 'Escape') {
      this.clearSelection();
    }
    if (e.key >= '1' && e.key <= '7' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const layouts = ['cose', 'dagre', 'concentric', 'breadthfirst', 'grid', 'circle'];
      const idx = parseInt(e.key) - 1;
      if (layouts[idx]) {
        this.layoutSelect.value = layouts[idx];
        this.changeLayout();
      }
    }
    if (e.key === 'f' || e.key === 'F') {
      this.cy.fit(null, 50);
    }
    if (e.key === 'r' || e.key === 'R') {
      this.resetView();
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.app = new CodeMapApp();
});