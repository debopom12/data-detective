"""Build the self-contained dashboard; no external CSS, scripts or server needed."""
from pathlib import Path
root = Path(__file__).resolve().parent
html = (root / "index.html").read_text(encoding="utf-8")
css = (root / "style.css").read_text(encoding="utf-8")
js = (root / "offline.js").read_text(encoding="utf-8") + "\n" + (root / "ui.js").read_text(encoding="utf-8")
assert "</style" not in css.lower() and "</script" not in js.lower()
html = html.replace('<link rel="stylesheet" href="./style.css">', "<style>\n"+css+"\n</style>")
html = html.replace('<script src="./offline.js"></script><script src="./ui.js"></script>', "<script>\nwindow.DD_STANDALONE=true;\n"+js+"\n</script>")
assert '<script src=' not in html and 'rel="stylesheet"' not in html
(root / "Data-Detective.html").write_text(html,encoding="utf-8")

public = root / "web" / "public"
public.mkdir(parents=True, exist_ok=True)
(public / "analyzer.html").write_text(html.replace('data-theme="light"', 'data-theme="dark"', 1)
    .replace("No third-party uploads", "CSV stays in browser")
    .replace("Offline browser session", "Browser analysis"), encoding="utf-8")
