"""Serve only the bundled app on the loopback address, with no upload endpoints."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
import webbrowser

page = Path(__file__).resolve().parent / 'Box Set.html'
if not page.exists():
    from build import build
    build(page)
body = page.read_bytes()

class Player(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path != '/' or self.headers.get('Host') != host:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header('Content-Type','text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Permissions-Policy','microphone=(), camera=(self)')
        self.send_header('X-Frame-Options','DENY')
        self.end_headers()
        self.wfile.write(body)

if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0),Player) as server:
        host = '127.0.0.1:' + str(server.server_port)
        url = 'http://' + host + '/'
        print('Box Set is available at ' + url, flush=True)
        print('Press Ctrl+C to stop the local server.', flush=True)
        if '--no-open' not in sys.argv:
            webbrowser.open_new_tab(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

