import sys, os, base64, subprocess, time, shutil, json
from playwright.sync_api import sync_playwright
import imageio_ffmpeg
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import story_audio

HERE = os.path.dirname(os.path.abspath(__file__))
PROJ = os.path.dirname(HERE)
OUT = os.path.join(PROJ, "stories")
FF = shutil.which("ffmpeg") or imageio_ffmpeg.get_ffmpeg_exe()
args = sys.argv[1:]
maxf = None
AT = None
if args and args[0].startswith("--at="):
    AT = [int(v) for v in args[0][5:].split(",")]; args = args[1:]
if args and args[0].startswith("--max="):
    maxf = int(args[0][6:]); args = args[1:]
STEP = int(os.environ.get("STEP", "1"))
days = [int(a) for a in args] or list(range(1, 16))
os.makedirs(OUT, exist_ok=True)
INIT = """
const _g=HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext=function(t,o){if(t==='webgl'||t==='webgl2'||t==='experimental-webgl'){o=Object.assign({},o||{},{preserveDrawingBuffer:true});}return _g.call(this,t,o);};
try{localStorage.setItem('sl_terrain','0');}catch(e){}
"""
JS = open(os.path.join(HERE, "story_page.js"), encoding="utf-8").read()

def ensure_server():
    """Serve the repo on 127.0.0.1:8765 if nothing is listening there yet."""
    import socket
    try:
        socket.create_connection(("127.0.0.1", 8765), timeout=1).close(); return
    except OSError:
        pass
    subprocess.Popen([sys.executable, "-m", "http.server", "8765", "--bind", "127.0.0.1"], cwd=PROJ,
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    for _ in range(40):
        try:
            socket.create_connection(("127.0.0.1", 8765), timeout=1).close(); return
        except OSError:
            time.sleep(0.25)


ensure_server()
with sync_playwright() as p:
    exe = os.environ.get("CHROME_PATH")
    b = p.chromium.launch(executable_path=exe or None, headless=True, args=["--no-sandbox", "--use-angle=swiftshader", "--use-gl=angle", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    pg = b.new_page(viewport={"width": 540, "height": 960}, device_scale_factor=float(os.environ.get("DSF", "2")))
    pg.add_init_script(INIT)
    pg.on("console", lambda m: print("[console]", m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: print("[pageerror]", e))
    pg.goto("http://127.0.0.1:8765/index.html")
    pg.wait_for_function("typeof mapReady!=='undefined' && mapReady", timeout=60000)
    pg.evaluate("begin(true)")
    time.sleep(2)
    pg.evaluate(f"window.__STEP={STEP}")
    if os.environ.get("MAPSOFT"): pg.evaluate("window.__MAPSOFT=true")
    pg.evaluate(JS)
    for d in days:
        info = pg.evaluate(f"__S.plan({d})")
        total = info["total"] if not maxf else min(maxf, info["total"])
        print("dia", d, info, flush=True)
        tmp = os.path.join(HERE, f"frames_{d}")
        shutil.rmtree(tmp, ignore_errors=True); os.makedirs(tmp)
        t0 = time.time()
        if AT:
            pg.evaluate('window.__SLOW=true')
            for f in AT:
                if f < 0: f = info["total"] + f
                if f < info["total"]:
                    url = pg.evaluate(f"__S.frame({f})")
                    open(os.path.join(HERE, f"test_d{d}_f{f}.jpg"), "wb").write(base64.b64decode(url.split(",", 1)[1]))
            continue
        for f in range(0, total, STEP):
            url = pg.evaluate(f"__S.frame({f})")
            with open(os.path.join(tmp, f"{f // STEP:04d}.jpg"), "wb") as fh:
                fh.write(base64.b64decode(url.split(",", 1)[1]))
        print(f"  {total} frames em {time.time()-t0:.0f}s", flush=True)
        if maxf:
            continue
        out = os.path.join(OUT, f"dia-{d:02d}.mp4")
        wav = os.path.join(tmp, "audio.wav"); story_audio.make(info, 30, wav)
        subprocess.run([FF, "-y", "-loglevel", "error", "-framerate", str(30 // STEP), "-i", os.path.join(tmp, "%04d.jpg"), "-i", wav, "-c:a", "aac", "-b:a", "128k", "-shortest", "-vf", ("minterpolate=fps=30:mi_mode=blend,format=yuv420p" if STEP > 1 else "format=yuv420p"), "-r", "30",
                        "-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p", "-crf", "23", "-maxrate", "3400k", "-bufsize", "6800k", "-preset", "slow",
                        "-movflags", "+faststart", out], check=True)
        print("  ->", out, round(os.path.getsize(out) / 1e6, 1), "MB", flush=True)
        shutil.rmtree(tmp, ignore_errors=True)
    b.close()
