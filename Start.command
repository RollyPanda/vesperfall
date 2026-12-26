#!/bin/sh
# Serve one in-memory page on this computer. The HTML also works by itself.
set -eu
CDPATH='' cd "$(dirname "$0")"
page=Vesperfall.html
if [ -f dist/Vesperfall.html ] && [ ! -L dist ]; then
  page=dist/Vesperfall.html
fi
if [ ! -f "$page" ] || [ -L "$page" ] || [ ! -s "$page" ]; then
  echo "Missing Vesperfall.html. Extract the complete game folder first." >&2
  exit 1
fi

os=$(uname -s)
launch=no
if [ "$os" = Darwin ] && [ "${1:-}" != --no-open ]; then
  launch=yes
fi

# Use the macOS runtime first. Chrome may open idle connections before its GET.
if [ "$os" = Darwin ] && [ -x /usr/bin/perl ] && /usr/bin/perl -MIO::Socket::INET -e 1 2>/dev/null; then
  exec /usr/bin/perl - "$page" "$launch" <<'PERL'
use strict;
use warnings;
use IO::Socket::INET;

my ($file, $launch) = @ARGV;
open my $fh, '<:raw', $file or die "Cannot open Vesperfall.html ($!).\n";
my $game = do { local $/; <$fh> };
close $fh;
my ($host, $port) = ('127.0.0.1', 8137);
my $url = "http://$host:$port/";
my $server = IO::Socket::INET->new(
    LocalAddr => $host, LocalPort => $port, Proto => 'tcp', Listen => 8, ReuseAddr => 1
) or die "Cannot start Vesperfall at $url ($!). Check for another game window.\n";
$| = 1;
print "Vesperfall is running at $url  Press Control+C to stop.\n";
if ($launch eq 'yes') {
    system('/usr/bin/open', '-a', 'Google Chrome', $url) == 0 or system('/usr/bin/open', $url);
}
$SIG{CHLD} = 'IGNORE';
$SIG{PIPE} = 'IGNORE';
while (my $client = $server->accept) {
    my $pid = fork;
    next unless defined $pid && $pid == 0;
    close $server;
    alarm 8;
    my $request = '';
    while (index($request, "\r\n\r\n") < 0) {
        my $bytes = sysread($client, $request, 4096, length $request);
        exit if !$bytes || length($request) > 16384;
    }
    my ($headers) = split /\r\n\r\n/, $request, 2;
    my ($line, @fields) = split /\r\n/, $headers;
    my @hosts = grep { /^Host:/i } @fields;
    my ($method) = $line =~ m{^(GET|HEAD) /(?:Vesperfall\.html)?(?:\?[^ ]*)? HTTP/1\.[01]$};
    my $ok = $method && @hosts == 1 && $hosts[0] =~ /^Host:\s*\Q$host:$port\E$/i;
    my $status = $ok ? '200 OK' : '404 Not Found';
    my $size = $ok ? length $game : 0;
    print $client "HTTP/1.1 $status\r\nContent-Type: text/html; charset=utf-8\r\n",
        "Content-Length: $size\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n",
        "Connection: close\r\n\r\n";
    print $client $game if $ok && $method eq 'GET';
    close $client;
    exit;
}
PERL
fi

# Never run the macOS developer-tools installer stub.
python=$(command -v python3 || true)
if [ "$os" = Darwin ] && [ "$python" = /usr/bin/python3 ]; then
  developer=$(/usr/bin/xcode-select -p 2>/dev/null || true)
  python="${developer:+$developer/usr/bin/python3}"
fi
if [ ! -x "$python" ]; then
  echo "Open Vesperfall.html directly in Chrome to play without a local server." >&2
  exit 1
fi
exec "$python" -I - "$page" "$launch" <<'PY'
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import sys

game = Path(sys.argv[1]).read_bytes()
host, port = "127.0.0.1", 8137
address = f"{host}:{port}"
url = f"http://{address}/"

class Game(BaseHTTPRequestHandler):
    timeout = 8

    def log_message(self, *args):
        pass

    def do_HEAD(self):
        path = self.path.partition("?")[0]
        if self.headers.get_all("Host") != [address] or path not in ("/", "/Vesperfall.html"):
            return self.send_error(404)
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(game)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        if self.command == "GET":
            self.wfile.write(game)

    do_GET = do_HEAD

try:
    with ThreadingHTTPServer((host, port), Game) as server:
        print("Vesperfall is running at", url, " Press Control+C to stop.", flush=True)
        if sys.argv[2] == "yes":
            if subprocess.call(["/usr/bin/open", "-a", "Google Chrome", url]):
                subprocess.call(["/usr/bin/open", url])
        server.serve_forever()
except KeyboardInterrupt:
    pass
except OSError as error:
    raise SystemExit(f"Cannot start Vesperfall at {url} ({error}). Check for another game window.")
PY
