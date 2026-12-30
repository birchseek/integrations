set -eu
repo=$PWD; S=~/.fleet/scratch/birchseek-hx; mkdir -p $S
[ -x $S/hx/hx ] || { mkdir -p $S/hx; curl -fsSL https://github.com/helix-editor/helix/releases/download/25.07.1/helix-25.07.1-x86_64-linux.tar.xz | tar xJ --strip-components=1 -C $S/hx; }
work=$(mktemp -d); trap 'rm -rf $work' EXIT
for name in checks language-server; do (cd $repo/$name && npm pack --silent --ignore-scripts --pack-destination $work >/dev/null); done
mkdir $work/npm; cd $work/npm; echo '{"private":true}' >package.json; npm install --silent --no-audit --no-fund $work/*.tgz
cp -r $repo/vscode/test/site $work/site; cd $work/site; git init -q
mkdir -p $work/config/helix; awk '/^```toml/ { on = 1; next } /^```/ { on = 0 } on' $repo/language-server/README.md >$work/config/helix/languages.toml
cat $work/config/helix/languages.toml
export PATH=$work/npm/node_modules/.bin:$PATH XDG_CONFIG_HOME=$work/config XDG_CACHE_HOME=$work/cache HELIX_RUNTIME=$S/hx/runtime TERM=xterm-256color
uv run -q --with pyte python - $S/hx/hx <<'P'
import pty, os, sys, time, select, pyte, fcntl, termios, struct
screen=pyte.Screen(150,45); stream=pyte.ByteStream(screen)
pid,fd=pty.fork()
if pid==0: os.execv(sys.argv[1],["hx","content/blog/desk-height.md:11"])
fcntl.ioctl(fd,termios.TIOCSWINSZ,struct.pack("HHHH",45,150,0,0))
def wait(t):
    end=time.time()+t
    while time.time()<end:
        if select.select([fd],[],[],0.1)[0]:
            try: data=os.read(fd,65536)
            except OSError: return
            stream.feed(data)
def show(a,b): print("\n".join(l.rstrip() for l in screen.display[a:b])); print("-----")
wait(5); show(0,45)
os.write(fd,b" a"); wait(2); show(8,18)
os.write(fd,b"\r"); wait(2); show(8,14)
os.write(fd,b":w\r"); wait(1)
os.write(fd,b":o content/blog/standing-desks.mdx\r"); wait(3); show(0,12)
os.write(fd,b":o docs/notes.md\r"); wait(2); os.write(fd,b":lsp-workspace-command birchseekSeo.checkFile\r"); wait(2); show(0,5); show(43,45)
os.write(fd,b":qa!\r"); wait(1)
P
tail -5 $work/cache/helix/helix.log
