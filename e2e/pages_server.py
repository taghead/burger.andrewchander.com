"""Serves a GitHub Pages build the way GitHub Pages does, for tests.

- Files are served under an optional sub-path (like username.github.io/repo/).
- Unknown paths get 404.html with HTTP status 404 (Pages' SPA fallback).
- No custom headers: the page's own <meta> CSP is all the protection it gets.

Usage: python e2e/pages_server.py DIST_DIR [--prefix /repo/] [--port 8090]
"""
import argparse
import mimetypes
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlparse

ap = argparse.ArgumentParser()
ap.add_argument("dist")
ap.add_argument("--prefix", default="/")
ap.add_argument("--port", type=int, default=8090)
args = ap.parse_args()
ROOT = os.path.realpath(args.dist)
PREFIX = "/" + args.prefix.strip("/") + "/" if args.prefix.strip("/") else "/"


class Pages(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def send_file(self, path, status=200):
        ctype = mimetypes.guess_type(path)[0] or "application/octet-stream"
        with open(path, "rb") as f:
            data = f.read()
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def do_GET(self):
        path = unquote(urlparse(self.path).path)
        if path + "/" == PREFIX:
            self.send_response(301)
            self.send_header("Location", PREFIX)
            self.end_headers()
            return
        if path.startswith(PREFIX):
            rel = path[len(PREFIX):] or "index.html"
            if rel.endswith("/"):
                rel += "index.html"
            full = os.path.realpath(os.path.join(ROOT, rel))
            if full.startswith(ROOT + os.sep) and os.path.isfile(full):
                return self.send_file(full)
        self.send_file(os.path.join(ROOT, "404.html"), 404)

    do_HEAD = do_GET


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", args.port), Pages).serve_forever()
