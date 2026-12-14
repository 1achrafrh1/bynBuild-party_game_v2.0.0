import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'dart:typed_data';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart' show rootBundle;

import 'draw.dart';
import 'mafia.dart';
import 'uno.dart';
import 'ludo.dart';
import 'models.dart';

class Slot {
  Slot(this.id, this.token);
  final String id;
  String token;
  String name = '';
  String? key;
  WebSocket? ws;
  bool isHost = false;
  int wins = 0, games = 0, points = 0;

  bool get joined => key != null;
  bool get online => ws != null;
  bool get ready => joined && name.trim().isNotEmpty;
}

abstract class Game {
  String get id;
  String get title;
  bool get isOver;

  /// Prepare a new match. Returns an error message or null.
  String? start();

  /// Personalised state sent to one player's web client.
  Map<String, dynamic> view(Slot s);

  /// An action coming from a player's web client.
  void action(Slot s, Map<String, dynamic> m);

  void dispose();
}

class Room extends ChangeNotifier {
  final _rnd = Random.secure();
  HttpServer? _server;
  int port = kPort;
  List<String> ips = [];
  String? ip;
  String? error;
  bool running = false;
  bool _dead = false;
  final _assets = <String, Uint8List>{};

  final slots = <Slot>[];
  int playerCount = 6, mafiaCount = 2, drawCycles = 1;
  bool revealDead = false, hostPlays = false;
  String gameId = 'mafia';
  Game? game;
  final history = <Map<String, dynamic>>[];

  // ------------------------------------------------------------------ setup

  int maxMafia(int n) => max(1, ((n - 1) / 2).floor());

  String _tok() => randStr(_rnd, 6);

  Future<void> start() async {
    for (var i = 0; i < playerCount; i++) {
      slots.add(Slot('p${i + 1}', _tok()));
    }
    await refreshIps();
    await _bind();
  }

  Future<void> _bind() async {
    try {
      final srv = await HttpServer.bind(InternetAddress.anyIPv4, kPort);
      if (_dead) {
        await srv.close(force: true);
        return;
      }
      _server = srv;
      port = kPort;
      running = true;
      error = null;
      srv.listen(_onRequest, onError: (_) {});
    } catch (_) {
      port = kPort;
      running = false;
      error = 'تعذر تشغيل الخادم على المنفذ الثابت $kPort. أغلق أي تطبيق يستعمله ثم أعد المحاولة.';
    }
    notifyListeners();
  }

  int _score(String a) => a.startsWith('192.168.') ? 3 : (a.startsWith('10.') || a.startsWith('172.') ? 2 : 1);

  Future<void> refreshIps() async {
    final found = <String>[];
    try {
      final ifs = await NetworkInterface.list(type: InternetAddressType.IPv4, includeLoopback: false);
      for (final i in ifs) {
        for (final a in i.addresses) {
          found.add(a.address);
        }
      }
    } catch (_) {}
    found.sort((a, b) => _score(b).compareTo(_score(a)));
    ips = found;
    if (ip == null || !ips.contains(ip)) ip = ips.isNotEmpty ? ips.first : null;
    if (!_dead) notifyListeners();
  }

  void selectIp(String v) {
    ip = v;
    notifyListeners();
  }

  Future<void> stop() async {
    _dead = true;
    game?.dispose();
    for (final s in slots) {
      try {
        s.ws?.close();
      } catch (_) {}
    }
    try {
      await _server?.close(force: true);
    } catch (_) {}
  }

  String joinUrl(Slot s) => 'http://${ip ?? ''}:$port/?s=${s.id}&t=${s.token}';
  String get roomUrl => 'http://${ip ?? ''}:$port/?room=1';
  String get hostSeatUrl => 'http://127.0.0.1:$port/?s=${slots[0].id}&t=${slots[0].token}';

  // ------------------------------------------------------------------ lobby settings

  bool get inLobby => game == null;
  int get minPlayers => gameId == 'mafia' ? 4 : 2;
  int get maxPlayers => gameId == 'ludo' ? 4 : 8;

  void setPlayerCount(int n) {
    if (!inLobby) return;
    n = n.clamp(minPlayers, maxPlayers).toInt();
    while (slots.length < n) {
      slots.add(Slot('p${slots.length + 1}', _tok()));
    }
    while (slots.length > n) {
      final s = slots.removeLast();
      try {
        s.ws?.close();
      } catch (_) {}
    }
    playerCount = n;
    mafiaCount = mafiaCount.clamp(1, maxMafia(n)).toInt();
    push();
  }

  void setMafia(int m) {
    if (!inLobby) return;
    mafiaCount = m.clamp(1, maxMafia(playerCount)).toInt();
    notifyListeners();
  }

  void setCycles(int v) {
    if (!inLobby) return;
    drawCycles = v.clamp(1, 3).toInt();
    notifyListeners();
  }

  void setRevealDead(bool v) {
    revealDead = v;
    notifyListeners();
  }

  void setHostPlays(bool v) {
    if (!inLobby || hostPlays == v) return;
    hostPlays = v;
    slots[0].isHost = v;
    rebind(slots[0]);
  }

  void selectGame(String id) {
    if (!inLobby) return;
    gameId = id;
    setPlayerCount(playerCount);
  }

  void rebind(Slot s) {
    try {
      s.ws?.close();
    } catch (_) {}
    s.ws = null;
    s.key = null;
    s.token = _tok();
    if (inLobby) s.name = '';
    push();
  }

  bool get allReady => slots.every((s) => s.ready);

  // ------------------------------------------------------------------ game flow

  String? startGame() {
    if (!allReady) return 'لازم كل اللاعبين يتصلو ويكتبو أسماءهم';
    Game g;
    switch (gameId) {
      case 'mafia':
        g = MafiaGame(this, mafiaCount: mafiaCount, revealDead: revealDead);
      case 'draw':
        g = DrawGame(this, cycles: drawCycles);
      case 'uno':
        g = UnoGame(this);
      case 'ludo':
        g = LudoGame(this);
      default:
        return 'هذه اللعبة غير متوفرة بعد';
    }
    final e = g.start();
    if (e != null) return e;
    game = g;
    push();
    return null;
  }

  void endGame() {
    game?.dispose();
    game = null;
    push();
  }

  void recordResult(Slot s, {required bool win, int points = 0}) {
    s.games++;
    if (win) s.wins++;
    s.points += points;
  }

  // ------------------------------------------------------------------ network

  Future<void> _onRequest(HttpRequest req) async {
    if (req.uri.path == '/ws' && WebSocketTransformer.isUpgradeRequest(req)) {
      WebSocket ws;
      try {
        ws = await WebSocketTransformer.upgrade(req);
      } catch (_) {
        return;
      }
      ws.pingInterval = const Duration(seconds: 5);
      Slot? bound;
      ws.listen((data) {
        try {
          final m = jsonDecode(data as String) as Map<String, dynamic>;
          if (m['t'] == 'join') {
            bound = _join(ws, m);
          } else {
            final b = bound;
            if (b != null) _handle(b, m);
          }
        } catch (_) {}
      }, onDone: () {
        final b = bound;
        if (b != null && b.ws == ws) {
          b.ws = null;
          // A visitor who leaves before submitting a name has not claimed a seat.
          // Release that temporary reservation so the next visitor gets the next free seat.
          if (b.name.trim().isEmpty && !b.isHost) {
            b.key = null;
            b.token = _tok();
          }
          if (!_dead) push();
        }
      }, onError: (_) {});
    } else {
      await _serve(req);
    }
  }

  Future<void> _serve(HttpRequest req) async {
    var p = req.uri.path;
    if (p == '/') p = '/index.html';
    final name = p.substring(1);
    try {
      if (name.isEmpty || name.contains('/') || name.contains('..')) throw 'bad';
      var bytes = _assets[name];
      if (bytes == null) {
        final d = await rootBundle.load('assets/web/$name');
        bytes = d.buffer.asUint8List(d.offsetInBytes, d.lengthInBytes);
        _assets[name] = bytes;
      }
      final type = name.endsWith('.html')
          ? 'text/html; charset=utf-8'
          : name.endsWith('.js')
              ? 'application/javascript; charset=utf-8'
              : name.endsWith('.css')
                  ? 'text/css; charset=utf-8'
                  : 'application/octet-stream';
      req.response.headers.set('content-type', type);
      req.response.headers.set('cache-control', 'no-store');
      req.response.add(bytes);
    } catch (_) {
      req.response.statusCode = 404;
      req.response.write('not found');
    }
    try {
      await req.response.close();
    } catch (_) {}
  }

  void _send(WebSocket ws, Map<String, dynamic> m) {
    try {
      ws.add(jsonEncode(m));
    } catch (_) {}
  }

  Slot? slotById(String? id) {
    for (final s in slots) {
      if (s.id == id) return s;
    }
    return null;
  }

  String nameOf(String? id) => slotById(id)?.name ?? '—';

  Slot? _join(WebSocket ws, Map<String, dynamic> m) {
    final key = m['key'] as String?;
    Slot? s;
    if (m['room'] == true) {
      if (key == null || key.length < 8 || key.length > 64) {
        _send(ws, {'t': 'err', 'msg': 'تعذر التعرف على الجهاز', 'fatal': true});
        ws.close();
        return null;
      }
      for (final candidate in slots) {
        if (candidate.key == key) { s = candidate; break; }
      }
      if (s == null) {
        for (final candidate in slots) {
          if (!candidate.isHost && candidate.key == null) {
            s = candidate;
            break;
          }
        }
      }
      if (s == null) {
        _send(ws, {'t': 'err', 'msg': 'الغرفة ممتلئة، اطلب من المسير زيادة عدد اللاعبين', 'fatal': true});
        ws.close();
        return null;
      }
      s.key = key;
    } else {
      s = slotById(m['slot'] as String?);
    }
    if (s == null || (m['room'] != true && s.token != m['tok'])) {
      _send(ws, {'t': 'err', 'msg': 'رمز غير صالح، اطلب من المسير رمزًا جديدًا', 'fatal': true});
      ws.close();
      return null;
    }
    if (s.key == null) {
      s.key = key;
    } else if (s.key != key) {
      _send(ws, {'t': 'err', 'msg': 'هذا الرمز مستعمل من هاتف آخر', 'fatal': true});
      ws.close();
      return null;
    }
    final old = s.ws;
    s.ws = ws;
    if (old != null && old != ws) {
      try {
        old.close();
      } catch (_) {}
    }
    _send(ws, {'t': 'joined', 'player': s.id, 'seat': slots.indexOf(s) + 1});
    push();
    return s;
  }

  void sendTo(Slot s, Map<String, dynamic> m) {
    final w = s.ws;
    if (w != null) _send(w, m);
  }

  void sendExcept(Slot? ex, Map<String, dynamic> m) {
    for (final s in slots) {
      if (s != ex) sendTo(s, m);
    }
  }

  void err(Slot s, String msg) {
    final w = s.ws;
    if (w != null) _send(w, {'t': 'err', 'msg': msg});
  }

  void _handle(Slot s, Map<String, dynamic> m) {
    switch (m['t']) {
      case 'ping':
        final w = s.ws;
        if (w != null) _send(w, {'t': 'pong'});
      case 'name':
        _setName(s, (m['name'] as String?) ?? '');
      case 'g':
        game?.action(s, m);
    }
  }

  void _setName(Slot s, String raw) {
    var n = raw.trim();
    if (n.length > 14) n = n.substring(0, 14);
    if (n.isEmpty) return err(s, 'اكتب اسمك');
    if (!inLobby && s.name.isNotEmpty) return err(s, 'ما يمكنش تبدل الاسم دابا');
    for (final o in slots) {
      if (o != s && o.name.toLowerCase() == n.toLowerCase()) return err(s, 'هذا الاسم مستعمل، اختر اسمًا آخر');
    }
    s.name = n;
    final w = s.ws;
    if (w != null) _send(w, {'t': 'named', 'player': s.id, 'seat': slots.indexOf(s) + 1});
    push();
  }

  Map<String, dynamic> stateFor(Slot s) {
    final g = game;
    return {
      't': 'state',
      'room': {
        'game': g?.id,
        'phase': g == null ? 'lobby' : 'play',
        'you': {'id': s.id, 'name': s.name},
        'players': [
          for (final p in slots) {'id': p.id, 'name': p.name, 'joined': p.joined, 'online': p.online}
        ],
      },
      if (g != null) 'g': g.view(s),
    };
  }

  void push() {
    for (final s in slots) {
      final w = s.ws;
      if (w != null) _send(w, stateFor(s));
    }
    if (!_dead) notifyListeners();
  }
}
