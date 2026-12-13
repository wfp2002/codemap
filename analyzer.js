const fs = require('fs');
const path = require('path');
const acorn = require('acorn');
const walk = require('acorn-walk');

/**
 * Analyzes a JavaScript file and extracts:
 * - Express routes (GET, POST, PUT, DELETE, PATCH, etc.)
 * - Function declarations and expressions
 * - Function calls and their relationships
 * - Variable declarations
 * - Import/require statements
 */
class CodeAnalyzer {
  constructor() {
    this.routes = [];
    this.functions = new Map(); // name -> { name, params, calls, line, type, async }
    this.functionCalls = []; // { from, to, line }
    this.imports = [];
    this.variables = [];
    this.currentFunction = null;
    this.filePath = null;
    this.sourceCode = null;
    this.ast = null;
  }

  /**
   * Analyze a JavaScript file
   * @param {string} filePath - Path to the JavaScript file
   * @returns {Object} Analysis results
   */
  analyze(filePath) {
    this.filePath = filePath;
    this.sourceCode = fs.readFileSync(filePath, 'utf-8');
    this.reset();

    try {
      this.ast = acorn.parse(this.sourceCode, {
        ecmaVersion: 'latest',
        sourceType: 'module',
        allowImportExportEverywhere: true,
        allowAwaitOutsideFunction: true,
        locations: true,
        ranges: true
      });
    } catch (e) {
      // Try parsing as script if module fails
      try {
        this.ast = acorn.parse(this.sourceCode, {
          ecmaVersion: 'latest',
          sourceType: 'script',
          allowImportExportEverywhere: true,
          allowAwaitOutsideFunction: true,
          locations: true,
          ranges: true
        });
      } catch (e2) {
        throw new Error(`Failed to parse file: ${e2.message}`);
      }
    }

    this.walkAST(this.ast);
    this.resolveFunctionCalls();

    return this.getResults();
  }

  reset() {
    this.routes = [];
    this.functions.clear();
    this.functionCalls = [];
    this.imports = [];
    this.variables = [];
    this.currentFunction = null;
  }

  walkAST(node) {
    // Use walk.simple with a base visitor that handles all node types
    // The key is to return true from all handlers to continue traversal
    // Also add handlers for structural nodes
    const baseVisitor = {
      // Structural nodes - just continue traversal
      Program: () => true,
      BlockStatement: () => true,
      IfStatement: () => true,
      ForStatement: () => true,
      WhileStatement: () => true,
      DoWhileStatement: () => true,
      ForInStatement: () => true,
      ForOfStatement: () => true,
      TryStatement: () => true,
      CatchClause: () => true,
      SwitchStatement: () => true,
      SwitchCase: () => true,
      LabeledStatement: () => true,
      WithStatement: () => true,
      ReturnStatement: () => true,
      ThrowStatement: () => true,
      BreakStatement: () => true,
      ContinueStatement: () => true,
      DebuggerStatement: () => true,
      VariableDeclaration: () => true,
      ExportNamedDeclaration: () => true,
      ExportDefaultDeclaration: () => true,
      ExportAllDeclaration: () => true,
      ClassBody: () => true,
      ClassProperty: () => true,
      MethodDefinition: () => true,
      Property: () => true,
      ArrayExpression: () => true,
      ObjectExpression: () => true,
      TemplateLiteral: () => true,
      TaggedTemplateExpression: () => true,
      // Handlers for nodes we care about
      ImportDeclaration: (node) => { this.handleImport(node); return true; },
      CallExpression: (node) => { this.handleCallExpression(node); return true; },
      FunctionDeclaration: (node) => { this.handleFunctionDeclaration(node); return true; },
      VariableDeclarator: (node) => { this.handleVariableDeclarator(node); return true; },
      ArrowFunctionExpression: (node) => { this.handleArrowFunction(node); return true; },
      ClassDeclaration: (node) => { this.handleClassDeclaration(node); return true; },
      ExpressionStatement: (node) => { this.handleExpressionStatement(node); return true; }
    };
    
    // Use simple walk - return true from all handlers to continue traversal
    walk.simple(this.ast, baseVisitor);
  }

  handleImport(node) {
    const source = node.source.value;
    const specifiers = node.specifiers.map(s => ({
      type: s.type,
      local: s.local.name,
      imported: s.imported?.name || s.local.name
    }));
    this.imports.push({ source, specifiers, line: node.loc.start.line });
  }

  handleCallExpression(node) {
    // Check for require() calls
    if (node.callee.type === 'Identifier' && node.callee.name === 'require') {
      if (node.arguments.length > 0 && node.arguments[0].type === 'Literal') {
        this.imports.push({
          source: node.arguments[0].value,
          specifiers: [{ type: 'ImportDefaultSpecifier', local: 'require', imported: node.arguments[0].value }],
          line: node.loc.start.line,
          isRequire: true
        });
      }
    }

    // Check for Express route methods: app.get, app.post, router.get, etc.
    if (node.callee.type === 'MemberExpression') {
      const methodName = node.callee.property?.name;
      const httpMethods = ['get', 'post', 'put', 'delete', 'patch', 'head', 'options', 'all', 'use'];
      
      if (httpMethods.includes(methodName)) {
        this.handleRouteCall(node, methodName.toUpperCase());
      }
    }

    // Track function calls for call graph - we'll resolve the containing function later
    // This handles ALL call expressions: direct calls (func()), method calls (obj.method()), etc.
    const calledFunction = this.getCalledFunctionName(node);
    if (calledFunction) {
      this.functionCalls.push({
        from: null, // Will be resolved later based on line number
        to: calledFunction,
        line: node.loc.start.line,
        callee: node.callee
      });
    }
  }

  getCalledFunctionName(node) {
    // Direct function call: funcName()
    if (node.callee.type === 'Identifier') {
      return node.callee.name;
    }
    // Method call: obj.method()
    if (node.callee.type === 'MemberExpression') {
      return node.callee.property?.name;
    }
    // Call on a variable: variable()
    if (node.callee.type === 'CallExpression') {
      return this.getCalledFunctionName(node.callee);
    }
    return null;
  }

  handleRouteCall(node, method) {
    let routePath = '';
    let handlerName = 'anonymous';
    let handlerParams = [];
    let isAsync = false;

    // First argument is the route path
    if (node.arguments.length > 0) {
      const pathArg = node.arguments[0];
      if (pathArg.type === 'Literal') {
        routePath = pathArg.value;
      } else if (pathArg.type === 'TemplateLiteral') {
        routePath = this.resolveTemplateLiteral(pathArg);
      }
    }

    // Find the handler function (usually 2nd argument)
    if (node.arguments.length > 1) {
      const handler = node.arguments[1];
      if (handler.type === 'FunctionExpression' || handler.type === 'ArrowFunctionExpression') {
        handlerParams = handler.params.map(p => p.name);
        isAsync = handler.async || false;
        handlerName = this.extractFunctionName(handler) || 'anonymous';
      } else if (handler.type === 'Identifier') {
        handlerName = handler.name;
        // We'll resolve params later when we find the function declaration
      }
    }

    // Also check for middleware array: app.get('/path', middleware1, middleware2, handler)
    const middlewares = [];
    let handlerEndLine = node.loc.start.line;
    
    if (node.arguments.length > 2) {
      for (let i = 1; i < node.arguments.length - 1; i++) {
        const mw = node.arguments[i];
        if (mw.type === 'Identifier') {
          middlewares.push(mw.name);
        } else if (mw.type === 'FunctionExpression' || mw.type === 'ArrowFunctionExpression') {
          middlewares.push(this.extractFunctionName(mw) || 'anonymous');
        }
      }
      // Last argument is the handler
      const handler = node.arguments[node.arguments.length - 1];
      if (handler.loc && handler.loc.end) {
        handlerEndLine = handler.loc.end.line;
      }
    } else if (node.arguments.length > 1) {
      // Second argument is the handler
      const handler = node.arguments[1];
      if (handler.loc && handler.loc.end) {
        handlerEndLine = handler.loc.end.line;
      }
    }

    this.routes.push({
      method,
      path: routePath,
      handler: handlerName,
      params: handlerParams,
      middlewares,
      isAsync,
      line: node.loc.start.line,
      endLine: handlerEndLine,
      file: this.filePath,
      calls: [] // Functions called within this route handler
    });
  }

  resolveTemplateLiteral(node) {
    let result = '';
    for (const part of node.quasis) {
      result += part.value.raw;
    }
    // Note: expressions inside template literals can't be resolved statically
    return result;
  }

  extractFunctionName(node) {
    // For named function expressions
    if (node.id && node.id.name) {
      return node.id.name;
    }
    // For arrow functions assigned to variables, we'd need parent context
    return null;
  }

  handleFunctionDeclaration(node) {
    const funcName = node.id?.name || 'anonymous';
    const params = node.params.map(p => this.extractParamName(p));
    const isAsync = node.async || false;

    this.registerFunction(funcName, params, node.loc.start.line, 'declaration', isAsync, node.loc.end.line);
    // The main walk will handle CallExpression nodes inside this function
  }

  handleVariableDeclarator(node) {
    const varName = node.id?.name;
    if (!varName) return;

    const init = node.init;
    if (!init) return;

    // Check for function expressions
    if (init.type === 'FunctionExpression') {
      const params = init.params.map(p => this.extractParamName(p));
      const isAsync = init.async || false;
      this.registerFunction(varName, params, node.loc.start.line, 'expression', isAsync, init.loc?.end?.line);
    }
    // Check for arrow functions
    else if (init.type === 'ArrowFunctionExpression') {
      const params = init.params.map(p => this.extractParamName(p));
      const isAsync = init.async || false;
      this.registerFunction(varName, params, node.loc.start.line, 'arrow', isAsync, init.loc?.end?.line);
    }
    // Regular variable
    else {
      this.variables.push({
        name: varName,
        type: this.inferType(init),
        line: node.loc.start.line
      });
    }
  }

  handleArrowFunction(node) {
    // Standalone arrow functions (not assigned)
    // These are usually callbacks, we track them if they have a name context
  }

  handleMethodDefinition(node) {
    const methodName = node.key?.name || (node.key?.value || 'unknown');
    const isStatic = node.static || false;
    const params = node.value?.params?.map(p => this.extractParamName(p)) || [];
    const isAsync = node.value?.async || false;

    this.registerFunction(methodName, params, node.loc.start.line, `method${isStatic ? ' (static)' : ''}`, isAsync, node.value?.loc?.end?.line);
    // The main walk will handle CallExpression nodes inside this method
  }

  handleClassDeclaration(node) {
    const className = node.id?.name || 'AnonymousClass';
    // Class body is handled by MethodDefinition visitor
  }

  handleExpressionStatement(node) {
    // Could be standalone function calls or other expressions
    if (node.expression.type === 'CallExpression') {
      // This is a top-level call
    }
  }

  extractParamName(param) {
    if (param.type === 'Identifier') return param.name;
    if (param.type === 'RestElement') return '...' + param.argument.name;
    if (param.type === 'AssignmentPattern') return param.left.name + '=default';
    if (param.type === 'ObjectPattern') return '{...}';
    if (param.type === 'ArrayPattern') return '[...]';
    return 'param';
  }

  inferType(node) {
    switch (node.type) {
      case 'Literal': return typeof node.value;
      case 'ArrayExpression': return 'array';
      case 'ObjectExpression': return 'object';
      case 'FunctionExpression':
      case 'ArrowFunctionExpression': return 'function';
      case 'NewExpression': return 'instance';
      case 'CallExpression': return 'call';
      case 'BinaryExpression': return 'expression';
      default: return node.type;
    }
  }

  registerFunction(name, params, line, type, isAsync, endLine = null) {
    if (!this.functions.has(name)) {
      this.functions.set(name, {
        name,
        params,
        calls: [],
        line,
        endLine,
        type,
        async: isAsync
      });
    }
  }

  resolveFunctionCalls() {
    // First, find the containing function for each call based on line numbers
    for (const call of this.functionCalls) {
      let containingFunc = null;
      let bestMatch = null;
      
      // Find the function whose range contains the call line
      for (const [name, func] of this.functions) {
        const startLine = func.line;
        const endLine = func.endLine || Infinity;
        
        if (call.line >= startLine && call.line <= endLine) {
          // This function contains the call
          // Prefer the most specific (innermost) function - the one with the latest start line
          if (!bestMatch || startLine > bestMatch.line) {
            bestMatch = func;
            containingFunc = name;
          }
        }
      }
      
      if (containingFunc) {
        call.from = containingFunc;
        const func = this.functions.get(containingFunc);
        if (func) {
          func.calls.push(call.to);
        }
      } else {
        // Check if the call is within a route handler (for anonymous handlers)
        for (const route of this.routes) {
          const routeStart = route.line;
          const routeEnd = route.endLine || Infinity;
          
          if (call.line >= routeStart && call.line <= routeEnd) {
            // This route handler contains the call
            route.calls.push(call.to);
            break; // A call belongs to only one route
          }
        }
      }
    }

    // Filter route calls to only include known functions (defined in file or imports)
    const knownFunctions = new Set();
    // Add all defined functions
    for (const [name] of this.functions) {
      knownFunctions.add(name);
    }
    // Add import specifiers
    for (const imp of this.imports) {
      for (const spec of imp.specifiers) {
        knownFunctions.add(spec.local);
      }
    }
    // Add variable names that are functions
    for (const v of this.variables) {
      if (v.type === 'function' || v.type === 'call') {
        knownFunctions.add(v.name);
      }
    }

    // Common built-in methods to exclude
    const builtInMethods = new Set([
      'log', 'error', 'warn', 'info', 'debug',
      'push', 'pop', 'shift', 'unshift', 'slice', 'splice', 'map', 'filter', 'reduce', 'forEach', 'find', 'findIndex', 'includes', 'indexOf', 'join', 'split', 'concat', 'sort', 'reverse',
      'toString', 'toFixed', 'toPrecision', 'valueOf',
      'parseInt', 'parseFloat', 'isNaN', 'isFinite',
      'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval',
      'Promise', 'then', 'catch', 'finally',
      'JSON', 'parse', 'stringify',
      'Object', 'keys', 'values', 'entries', 'assign', 'create', 'freeze', 'seal',
      'Array', 'isArray', 'from', 'of',
      'Math', 'random', 'floor', 'ceil', 'round', 'max', 'min', 'abs', 'pow', 'sqrt',
      'Date', 'now', 'getTime', 'getFullYear', 'getMonth', 'getDate', 'getHours', 'getMinutes', 'getSeconds',
      'console', 'require', 'module', 'exports', 'global', 'process',
      'Buffer', 'from', 'alloc', 'concat',
      'path', 'resolve', 'join', 'dirname', 'basename', 'extname', 'relative',
      'fs', 'readFileSync', 'writeFileSync', 'existsSync', 'mkdirSync', 'readdirSync',
      'set', 'get', 'status', 'send', 'json', 'sendStatus', 'end', 'write', 'pipe',
      'headers', 'params', 'query', 'body', 'cookies', 'session',
      'use', 'listen', 'get', 'post', 'put', 'delete', 'patch', 'head', 'options', 'all',
      'static', 'urlencoded', 'text', 'raw',
      'startsWith', 'endsWith', 'replace', 'replaceAll', 'trim', 'toLowerCase', 'toUpperCase',
      'arrayBuffer', 'blob', 'formData', 'text', 'from', 'composite', 'png', 'toFile', 'extract', 'resize', 'unlinkSync'
    ]);

    // Filter route calls
    for (const route of this.routes) {
      if (route.calls && route.calls.length > 0) {
        route.calls = route.calls.filter(callName => {
          // Keep if it's a known function or not a built-in
          return knownFunctions.has(callName) || !builtInMethods.has(callName);
        });
      }
    }

    // Also filter function calls
    for (const [name, func] of this.functions) {
      if (func.calls && func.calls.length > 0) {
        func.calls = func.calls.filter(callName => {
          return knownFunctions.has(callName) || !builtInMethods.has(callName);
        });
      }
    }

    // Also resolve route handlers to their function definitions
    for (const route of this.routes) {
      const func = this.functions.get(route.handler);
      if (func && route.params.length === 0) {
        route.params = func.params;
        route.isAsync = func.async;
      }
    }
  }

  getResults() {
    return {
      file: this.filePath,
      routes: this.routes,
      functions: Array.from(this.functions.values()),
      functionCalls: this.functionCalls,
      imports: this.imports,
      variables: this.variables,
      summary: {
        totalRoutes: this.routes.length,
        totalFunctions: this.functions.size,
        totalCalls: this.functionCalls.length,
        totalImports: this.imports.length
      }
    };
  }
}

/**
 * Analyze a file and return results
 * @param {string} filePath 
 * @returns {Object}
 */
function analyzeFile(filePath) {
  const analyzer = new CodeAnalyzer();
  return analyzer.analyze(filePath);
}

module.exports = { CodeAnalyzer, analyzeFile };