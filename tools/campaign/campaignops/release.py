"""Version identity of the tool: a content-addressed, read-only snapshot under <root>/.tools/<digest16>/.

A campaign pins the snapshot it was initialized with; its supervisor and the watchdog run from snapshots, never from a
checkout, so a later branch switch or tool change cannot alter a running campaign's supervisor.
"""
import hashlib
import os
import shutil

from .util import sha256_file


def source_dir():
    """The directory holding campaign.py (tools/campaign in the repository, or a snapshot directory)."""
    return os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def tool_files(src=None):
    """[(path inside a snapshot, absolute source path)] — the CLI, the package, the storage policy helper and (policy
    2.2.0) the storage maintenance engine."""
    src = src or source_dir()
    out = [('campaign.py', os.path.join(src, 'campaign.py'))]
    pkg = os.path.join(src, 'campaignops')
    for name in sorted(os.listdir(pkg)):
        if name.endswith('.py'):
            out.append((f'campaignops/{name}', os.path.join(pkg, name)))
    sp = os.path.join(src, 'storage_preflight.py')
    if not os.path.exists(sp):
        sp = os.path.join(os.path.dirname(src), 'storage', 'storage_preflight.py')
    out.append(('storage_preflight.py', sp))
    sm = os.path.join(src, 'storage_maintenance.py')  # policy 2.2.0: the storage maintenance engine
    if not os.path.exists(sm):
        sm = os.path.join(os.path.dirname(src), 'storage', 'storage_maintenance.py')
    if os.path.exists(sm):  # absent from snapshots made before 2.2.0 (their digest never included it)
        out.append(('storage_maintenance.py', sm))
    return out


def digest(src=None):
    h = hashlib.sha256()
    for rel, path in tool_files(src):
        h.update(f'{rel}\0{sha256_file(path)}\n'.encode())
    return h.hexdigest()


def install(root, src=None):
    """Install (once) the snapshot of the current tool; returns (digest, directory). An existing snapshot is verified,
    never overwritten."""
    d = digest(src)
    target = os.path.join(root, '.tools', d[:16])
    if os.path.exists(target):
        if verify(target) != d:
            raise RuntimeError(f'tool snapshot {target} does not match its digest: refusing to use or overwrite it')
        return d, target
    tmp = target + f'.tmp-{os.getpid()}'
    os.makedirs(os.path.join(tmp, 'campaignops'), exist_ok=True)
    for rel, path in tool_files(src):
        shutil.copyfile(path, os.path.join(tmp, rel))
        os.chmod(os.path.join(tmp, rel), 0o444)
    if digest(tmp) != d:
        shutil.rmtree(tmp)
        raise RuntimeError('tool snapshot copy did not verify')
    os.rename(tmp, target)
    return d, target


def verify(target):
    return digest(target)
