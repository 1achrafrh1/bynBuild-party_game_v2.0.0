import 'dart:math';

import 'room.dart';

class LudoGame extends Game {
  LudoGame(this.room);
  final Room room;
  final Random _rnd = Random.secure();

  static const colors = ['red', 'green', 'yellow', 'blue'];
  static const safe = {0, 8, 13, 21, 26, 34, 39, 47};
  List<String> order = [];
  final Map<String, List<int>> pieces = {};
  final Map<String, int> colorIndex = {};
  List<int>? dice;
  final List<bool> used = [false, false];
  int turn = 0;
  bool bonus = false;
  String phase = 'ready';
  String last = 'المسير يجهز اللعبة';
  String? winner;
  int seq = 0;

  @override
  String get id => 'ludo';
  @override
  String get title => 'Ludo';
  @override
  bool get isOver => phase == 'over';
  String get curId => order[turn];
  String get curName => room.nameOf(curId);

  @override
  String? start() {
    if (room.slots.length < 2 || room.slots.length > 4) return 'لعبة Ludo كتحتاج من 2 حتى 4 لاعبين';
    order = [for (final s in room.slots) s.id];
    final palette = order.length == 2 ? [0, 2] : (order.length == 3 ? [0, 1, 2] : [0, 1, 2, 3]);
    colorIndex..clear()..addEntries([for (var i = 0; i < order.length; i++) MapEntry(order[i], palette[i])]);
    pieces
      ..clear()
      ..addEntries(order.map((id) => MapEntry(id, List<int>.filled(4, -1))));
    turn = 0;
    dice = null;
    used[0] = used[1] = true;
    bonus = false;
    winner = null;
    phase = 'ready';
    last = 'اضغط على ابدأ اللعبة';
    seq++;
    return null;
  }

  @override
  void dispose() {}

  void begin() {
    if (phase != 'ready' && phase != 'over') return;
    if (phase == 'over') {
      for (final id in order) { pieces[id] = List<int>.filled(4, -1); }
      turn = 0;
      winner = null;
    }
    phase = 'play';
    dice = null;
    used[0] = used[1] = true;
    bonus = false;
    last = 'الدور على ${curName}';
    seq++;
    room.push();
  }

  bool get canRoll => phase == 'play' && curId.isNotEmpty && (dice == null || used.every((v) => v));

  void roll(Slot s) {
    if (phase != 'play' || s.id != curId || !canRoll) return;
    dice = [_rnd.nextInt(6) + 1, _rnd.nextInt(6) + 1];
    used[0] = used[1] = false;
    bonus = dice!.contains(6);
    last = '${room.nameOf(s.id)} رمى النرد: ${dice![0]} و ${dice![1]}';
    seq++;
    _skipImpossible();
    room.push();
  }

  bool _canMove(String id, int piece, int die) {
    final p = pieces[id]![piece];
    if (p == 58) return false;
    if (p == -1) return die == 6;
    return p + die <= 58;
  }

  void _skipImpossible() {
    if (dice == null) return;
    for (var d = 0; d < 2; d++) {
      if (used[d]) continue;
      if (!List.generate(4, (i) => i).any((i) => _canMove(curId, i, dice![d]))) used[d] = true;
    }
    if (used.every((v) => v)) _nextTurn();
  }

  void move(Slot s, int piece, int die) {
    if (phase != 'play' || s.id != curId || dice == null || piece < 0 || piece > 3 || die < 0 || die > 1 || used[die]) return;
    if (!_canMove(s.id, piece, dice![die])) return room.err(s, 'ما يمكنش تحرك هاد القطعة بهاد النرد');
    final val = dice![die];
    var p = pieces[s.id]![piece];
    p = p == -1 ? 0 : p + val;
    pieces[s.id]![piece] = p;
    used[die] = true;
    final captured = p < 52 && _capture(s.id, (colorIndex[s.id]! * 13 + p) % 52);
    if (captured) bonus = true;
    last = captured
        ? '${room.nameOf(s.id)} أكل قطعة من الخصم وحصل على دور إضافي'
        : '${room.nameOf(s.id)} حرّك القطعة ${piece + 1} بـ $val';
    seq++;
    if (pieces[s.id]!.every((v) => v == 58)) {
      winner = s.id;
      phase = 'over';
      room.recordResult(s, win: true, points: 20);
      for (final other in room.slots) { if (other.id != s.id) room.recordResult(other, win: false); }
      room.history.add({'game': 'Ludo', 'title': 'الفائز: ${s.name}', 'rounds': seq, 'log': ['🏆 ${s.name} فاز بلعبة Ludo']});
    } else {
      _skipImpossible();
    }
    room.push();
  }

  bool _capture(String movingId, int global) {
    if (safe.contains(global)) return false;
    var captured = false;
    for (final id in order) {
      if (id == movingId) continue;
      final start = colorIndex[id]! * 13;
      for (var i = 0; i < 4; i++) {
        final p = pieces[id]![i];
        if (p >= 0 && p < 52 && (start + p) % 52 == global) {
          pieces[id]![i] = -1;
          captured = true;
        }
      }
    }
    return captured;
  }

  void _nextTurn() {
    final gotSix = bonus;
    turn = gotSix ? turn : (turn + 1) % order.length;
    dice = null;
    used[0] = used[1] = true;
    bonus = false;
    last = gotSix ? 'حصل ${curName} على دور إضافي بسبب الرقم 6' : 'الدور الآن على ${curName}';
    seq++;
  }

  void skipTurn() {
    if (phase != 'play') return;
    if (dice != null) _nextTurn();
    room.push();
  }

  void endNow() {
    if (phase != 'play') return;
    phase = 'over';
    winner = null;
    last = 'أنهى المسير اللعبة';
    seq++;
    room.push();
  }

  @override
  void action(Slot s, Map<String, dynamic> m) {
    switch (m['a']) {
      case 'begin': if (s.isHost) begin();
      case 'end': if (s.isHost) endNow();
      case 'roll': roll(s);
      case 'move': move(s, ((m['piece'] as num?) ?? -1).toInt(), ((m['die'] as num?) ?? -1).toInt());
    }
  }

  @override
  Map<String, dynamic> view(Slot s) => {
    'phase': phase,
    'order': order,
    'cur': phase == 'over' ? winner : curId,
    'myTurn': phase == 'play' && curId == s.id,
    'pieces': {for (final id in order) id: pieces[id]},
    'dice': dice,
    'used': used,
    'bonus': bonus,
    'canRoll': canRoll && curId == s.id,
    'last': last,
    'seq': seq,
    'winner': winner,
    'colorIndex': colorIndex,
  };
}
