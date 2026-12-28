#!/usr/bin/env python3
"""Free local HTTP server for S3R1AL Host (Python 3 standard library only).

Serves on all LAN interfaces so a PS4 on the same network can open the site,
and sends the correct MIME type for the AppCache manifest so legacy PS4
browsers can cache the interface for offline use with the PC turned off.
"""

import os
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PORT = int(os.environ.get("S3R1AL_PORT", "8000"))
HOST = os.environ.get("S3R1AL_HOST", "0.0.0.0")


class S3R1ALHandler(SimpleHTTPRequestHandler):
    extensions_map = dict(SimpleHTTPRequestHandler.extensions_map)
    extensions_map[".manifest"] = "text/cache-manifest"
    extensions_map[".appcache"] = "text/cache-manifest"
    extensions_map[".json"] = "application/json"

    def end_headers(self):
        # Local development server: always revalidate so visual/cache updates
        # reach the PS4 immediately instead of being served from HTTP cache.
        self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
        SimpleHTTPRequestHandler.end_headers(self)

    def log_message(self, fmt, *args):
        sys.stdout.write("%s - %s\n" % (self.address_string(), fmt % args))
        sys.stdout.flush()


if __name__ == "__main__":
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    server = ThreadingHTTPServer((HOST, PORT), S3R1ALHandler)
    print("S3R1AL Host serving on http://0.0.0.0:%d" % PORT)
    print("Open on this PC: http://127.0.0.1:%d" % PORT)
    print("Open on PS4:     http://<YOUR-PC-IP>:%d" % PORT)
    print("Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
    finally:
        server.server_close()
