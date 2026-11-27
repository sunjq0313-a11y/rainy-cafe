#!/usr/bin/env python3
"""本地预览：禁用一切缓存 + 正确的 MIME，避免改了代码浏览器还跑旧版本。
   用法：python3 tools/serve.py [port] [--lan]
"""
import sys, os, functools
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

port = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 8791
lan = '--lan' in sys.argv
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

class H(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()
    def guess_type(self, path):
        if path.endswith('.js') or path.endswith('.mjs'): return 'text/javascript'
        if path.endswith('.glb'): return 'model/gltf-binary'
        return super().guess_type(path)

handler = functools.partial(H, directory=root)
addr = ('0.0.0.0' if lan else '127.0.0.1', port)
print(f'serving {root} on http://{"127.0.0.1" if not lan else "0.0.0.0"}:{port}/index.html (no-cache)', flush=True)
ThreadingHTTPServer(addr, handler).serve_forever()
