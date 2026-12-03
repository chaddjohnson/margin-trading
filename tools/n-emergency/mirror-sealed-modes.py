# N/emergency integration — give the isolated worktree the 0444 mode of every tracked file that is 0444 in the live
# checkout AND byte-identical here (git does not keep modes; several door guards refuse writable seals). Reads the live
# checkout only. The D1GEP study's own seals are deliberately NOT touched (absent from the live checkout): its S1 door
# test expects them writable in a fresh checkout.
#   python3 -I tools/n-emergency/mirror-sealed-modes.py <live checkout> <worktree>
import filecmp, os, stat, subprocess, sys
M, W = sys.argv[1:3]
n = bad = 0
for f in subprocess.run(['git', '-C', M, 'ls-files', '-z'], capture_output=True, check=True).stdout.split(b'\0'):
    if not f:
        continue
    f = f.decode()
    p = os.path.join(M, f)
    try:
        st = os.lstat(p)
    except FileNotFoundError:
        continue
    if stat.S_ISREG(st.st_mode) and (st.st_mode & 0o777) == 0o444:
        q = os.path.join(W, f)
        if os.path.isfile(q) and filecmp.cmp(p, q, shallow=False):
            os.chmod(q, 0o444); n += 1
        else:
            bad += 1
print('0444 mirrored', n, 'not mirrored (absent or differing here)', bad)
