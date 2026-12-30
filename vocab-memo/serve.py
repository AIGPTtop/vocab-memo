"""Zero-dependency local static server for VocabMemo.
- Guarantees correct JS/SVG/manifest MIME types on Windows.
- Binds strictly to 127.0.0.1.
- Provides a zero-storage localhost-only POST /api/llm-proxy endpoint so
  third-party LLM relay stations without browser CORS headers work cleanly.
"""
import ipaddress
import json
import mimetypes
import sys
import urllib.error
import urllib.parse
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

mimetypes.add_type('application/javascript', '.js')
mimetypes.add_type('application/javascript', '.mjs')
mimetypes.add_type('image/svg+xml', '.svg')
mimetypes.add_type('application/manifest+json', '.json')

MAX_BODY_BYTES = 1024 * 1024  # 1 MB
BLOCKED_HOSTS = {'localhost', '127.0.0.1', '::1', '0.0.0.0'}


def validate_target_url(raw_url: str) -> str:
    parsed = urllib.parse.urlparse(str(raw_url or '').strip())
    if parsed.scheme.lower() != 'https' or not parsed.hostname:
        raise ValueError('仅允许代理 HTTPS 接口地址')
    host = parsed.hostname.lower().strip('[]')
    if host in BLOCKED_HOSTS:
        raise ValueError('不允许代理本机回环地址')
    try:
        ip = ipaddress.ip_address(host)
        if ip.is_loopback or ip.is_private or ip.is_link_local or ip.is_unspecified:
            raise ValueError('不允许代理内网或回环 IP 地址')
    except ValueError as err:
        # Hostname is a domain name (not a literal IP) unless raised by our explicit guard above
        if '不允许' in str(err):
            raise
    return parsed.geturl()


class VocabMemoHandler(SimpleHTTPRequestHandler):
    def _send_json(self, status: int, body_bytes: bytes) -> None:
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body_bytes)))
        self.end_headers()
        self.wfile.write(body_bytes)

    def do_POST(self) -> None:
        if urllib.parse.urlparse(self.path).path != '/api/llm-proxy':
            self._send_json(404, json.dumps({'error': {'message': 'Not Found'}}).encode('utf-8'))
            return

        try:
            length = int(self.headers.get('Content-Length', '0'))
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_BODY_BYTES:
            self._send_json(400, json.dumps({'error': {'message': '请求体大小无效'}}).encode('utf-8'))
            return

        try:
            raw_body = self.rfile.read(length)
            data = json.loads(raw_body.decode('utf-8'))
            target_url = validate_target_url(data.get('targetUrl', ''))
            payload = data.get('payload')
            if not isinstance(payload, dict):
                raise ValueError('缺少有效的 payload 对象')
        except Exception as err:
            msg = str(err) or '代理请求参数无效'
            self._send_json(400, json.dumps({'error': {'message': msg}}).encode('utf-8'))
            return

        auth_header = self.headers.get('Authorization', '').strip()
        upstream_headers = {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'User-Agent': 'VocabMemo/1.0',
        }
        if auth_header:
            upstream_headers['Authorization'] = auth_header

        req = urllib.request.Request(
            target_url,
            data=json.dumps(payload).encode('utf-8'),
            headers=upstream_headers,
            method='POST',
        )

        try:
            with urllib.request.urlopen(req, timeout=45) as resp:
                resp_bytes = resp.read()
                self._send_json(resp.status, resp_bytes)
        except urllib.error.HTTPError as err:
            err_bytes = err.read() or json.dumps({'error': {'message': f'上游返回 HTTP {err.code}'}}).encode('utf-8')
            self._send_json(err.code, err_bytes)
        except Exception as err:
            msg = f'本机代理转发失败：{err}'
            self._send_json(502, json.dumps({'error': {'message': msg}}).encode('utf-8'))

    def log_message(self, format: str, *args) -> None:
        # Never log Authorization headers or request bodies
        super().log_message(format, *args)


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8080

if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1', port), VocabMemoHandler)
    print(f'VocabMemo serving at http://localhost:{port} (local CORS proxy enabled at /api/llm-proxy)')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print('\nServer stopped.')
