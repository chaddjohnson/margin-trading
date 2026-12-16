"""Stdlib-only static check (no linter is installed): syntax, unused imports, names used but never bound anywhere
in the module (excluding builtins), duplicate top-level definitions, bare `except:`."""
import ast, builtins, sys

def check(path):
    src = open(path).read()
    tree = ast.parse(src, path)
    out = []
    imported = {}
    for n in ast.walk(tree):
        if isinstance(n, ast.Import):
            for a in n.names:
                imported[(a.asname or a.name).split('.')[0]] = n.lineno
        elif isinstance(n, ast.ImportFrom):
            for a in n.names:
                imported[a.asname or a.name] = n.lineno
    used = {n.id for n in ast.walk(tree) if isinstance(n, ast.Name)} | \
           {n.value.id for n in ast.walk(tree) if isinstance(n, ast.Attribute) and isinstance(n.value, ast.Name)}
    allx = set()
    for n in tree.body:
        if isinstance(n, ast.Assign) and any(isinstance(t, ast.Name) and t.id == '__all__' for t in n.targets):
            allx = {e.value for e in n.value.elts}
    for name, ln in imported.items():
        if name not in used and name not in allx and name != '*':
            out.append(f'{path}:{ln}: unused import {name}')
    bound = set(dir(builtins)) | set(imported) | {'__file__', '__name__', '__doc__'}
    for n in ast.walk(tree):
        if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            bound.add(n.name)
            if not isinstance(n, ast.ClassDef):
                a = n.args
                for x in a.args + a.kwonlyargs + a.posonlyargs + ([a.vararg] if a.vararg else []) + ([a.kwarg] if a.kwarg else []):
                    bound.add(x.arg)
        elif isinstance(n, ast.Name) and isinstance(n.ctx, (ast.Store, ast.Del)):
            bound.add(n.id)
        elif isinstance(n, ast.ExceptHandler):
            if n.name:
                bound.add(n.name)
            if n.type is None:
                out.append(f'{path}:{n.lineno}: bare except')
        elif isinstance(n, ast.arg):
            bound.add(n.arg)
        elif isinstance(n, (ast.Global, ast.Nonlocal)):
            bound.update(n.names)
        elif isinstance(n, ast.alias):
            pass
        elif isinstance(n, ast.MatchAs) and n.name:
            bound.add(n.name)
    for n in ast.walk(tree):
        if isinstance(n, ast.Name) and isinstance(n.ctx, ast.Load) and n.id not in bound:
            out.append(f'{path}:{n.lineno}: undefined name {n.id}')
    seen = {}
    for n in tree.body:
        if isinstance(n, (ast.FunctionDef, ast.ClassDef)):
            if n.name in seen:
                out.append(f'{path}:{n.lineno}: {n.name} redefined (first at {seen[n.name]})')
            seen[n.name] = n.lineno
    return out

probs = []
for p in sys.argv[1:]:
    probs += check(p)
print('\n'.join(probs) if probs else 'no findings')
print(f'{len(sys.argv) - 1} files, {len(probs)} findings')
sys.exit(1 if probs else 0)
