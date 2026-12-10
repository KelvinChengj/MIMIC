"""把 web/dist 打包成單一 HTML（JS、CSS、favicon 全部內嵌），給 claude.ai Artifact 展示頁使用。

用法（在 web/ 底下）：
    VITE_HASH=1 npx vite build --base ./
    python3 scripts/build-single.py dist/mimic-demo.html
或直接 `npm run build:single`。
VITE_HASH=1 會改用 HashRouter（網址為 #/p/...），單一檔案沒有伺服器可以處理路徑。
"""
import base64, pathlib, re, sys

dist = pathlib.Path(__file__).resolve().parent.parent / 'dist'
out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else dist / 'mimic-demo.html')
html = (dist / 'index.html').read_text(encoding='utf-8')

def js(m):
    code = (dist / m.group(1)).read_text(encoding='utf-8').replace('</script', '<\\/script')
    return f'<script type="module">{code}</script>'

def css(m):
    return f'<style>{(dist / m.group(1)).read_text(encoding="utf-8")}</style>'

html = re.sub(r'<script type="module" crossorigin src="\./([^"]+)"></script>', js, html)
html = re.sub(r'<link rel="stylesheet" crossorigin href="\./([^"]+)">', css, html)
icon = base64.b64encode((dist / 'favicon.svg').read_bytes()).decode()
html = html.replace('href="./favicon.svg"', f'href="data:image/svg+xml;base64,{icon}"')
assert './assets/' not in html, '還有沒內嵌的資源（vite 輸出格式變了？）'
out.write_text(html, encoding='utf-8')
print(f'{out}  {out.stat().st_size // 1024} KB')
