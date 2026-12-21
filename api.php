<?php declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function out(int $status, array $v): never
{
    http_response_code($status);
    echo json_encode($v, JSON_UNESCAPED_UNICODE);
    exit;
}

$action = $_GET['action'] ?? '';
$allowed = ['register', 'login', 'score', 'leaderboard', 'rooms', 'createRoom', 'joinRoom', 'room', 'move', 'leave'];
if (!in_array($action, $allowed, true))
    out(400, ['error' => 'Invalid action']);
if (!in_array($action, ['rooms', 'room', 'leaderboard'], true) && ($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST')
    out(405, ['error' => 'POST required']);
$input = json_decode(file_get_contents('php://input'), true);
if (!is_array($input))
    $input = [];
$file = __DIR__ . '/data/store.json';
$fh = fopen($file, 'c+');
if (!$fh || !flock($fh, LOCK_EX))
    out(500, ['error' => 'Storage unavailable']);
rewind($fh);
$db = json_decode(stream_get_contents($fh) ?: '{}', true);
if (!is_array($db))
    $db = [];
$db += ['users' => [], 'rooms' => []];

function finish(array $data, int $status = 200, bool $write = false): never
{
    global $fh, $db;
    if ($write) {
        rewind($fh);
        ftruncate($fh, 0);
        fwrite($fh, json_encode($db, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
        fflush($fh);
    }
    flock($fh, LOCK_UN);
    fclose($fh);
    out($status, $data);
}

function user(): string
{
    global $db, $input;
    $name = trim((string) ($input['name'] ?? ''));
    $token = (string) ($input['token'] ?? '');
    if (!isset($db['users'][$name]) || !hash_equals($db['users'][$name]['hash'], hash('sha256', $token)))
        finish(['error' => 'Sesi tidak valid. Masuk kembali dari browser asal.'], 401);
    return $name;
}

function roomData(array $r): array
{
    unset($r['created']);
    return $r;
}

function win(array $b, string $game): string
{
    if ($game === 'ttt') {
        $lines = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
        foreach ($lines as $l)
            if ($b[$l[0]] !== '' && $b[$l[0]] === $b[$l[1]] && $b[$l[1]] === $b[$l[2]])
                return $b[$l[0]];
        return in_array('', $b, true) ? '' : 'draw';
    }
    for ($row = 0; $row < 6; $row++)
        for ($col = 0; $col < 7; $col++) {
            $v = $b[$row * 7 + $col];
            if ($v === '')
                continue;
            foreach ([[1, 0], [0, 1], [1, 1], [1, -1]] as [$dr, $dc]) {
                $ok = true;
                for ($k = 1; $k < 4; $k++) {
                    $rr = $row + $dr * $k;
                    $cc = $col + $dc * $k;
                    if ($rr < 0 || $rr >= 6 || $cc < 0 || $cc >= 7 || $b[$rr * 7 + $cc] !== $v) {
                        $ok = false;
                        break;
                    }
                }
                if ($ok)
                    return $v;
            }
        }
    return in_array('', $b, true) ? '' : 'draw';
}

if ($action === 'register') {
    $name = trim((string) ($input['name'] ?? ''));
    if (!preg_match('/^[a-zA-Z0-9_ -]{2,20}$/D', $name))
        finish(['error' => 'Username 2-20 karakter (huruf, angka, spasi, _ atau -).'], 400);
    if (isset($db['users'][$name]))
        finish(['error' => 'Username sudah dipakai.'], 409);
    $token = bin2hex(random_bytes(24));
    $db['users'][$name] = ['hash' => hash('sha256', $token), 'scores' => []];
    finish(['name' => $name, 'token' => $token], 200, true);
}
if ($action === 'login') {
    $name = user();
    finish(['name' => $name, 'scores' => $db['users'][$name]['scores']]);
}
if ($action === 'score') {
    $name = user();
    $game = (string) ($input['game'] ?? '');
    if (!in_array($game, ['2048', 'snake', 'flappy', 'memory', 'tetris'], true))
        finish(['error' => 'Game invalid'], 400);
    $value = $input['value'] ?? null;
    $moves = $input['moves'] ?? 0;
    if (!is_int($value) || $value < 0 || $value > 1000000 || !is_int($moves) || $moves < 0 || $moves > 1000000)
        finish(['error' => 'Score invalid'], 400);
    $old = $db['users'][$name]['scores'][$game] ?? null;
    $better = $old === null || ($game === 'memory' ? ($value < $old['value'] || ($value === $old['value'] && $moves < $old['moves'])) : ($value > $old['value'] || ($value === $old['value'] && $moves < $old['moves'])));
    if ($better)
        $db['users'][$name]['scores'][$game] = ['value' => $value, 'moves' => $moves];
    finish(['best' => $db['users'][$name]['scores'][$game]], 200, true);
}
if ($action === 'leaderboard') {
    $game = (string) ($_GET['game'] ?? '2048');
    if (!in_array($game, ['2048', 'snake', 'flappy', 'memory', 'tetris', 'ttt', 'connect'], true))
        finish(['error' => 'Invalid game'], 400);
    $rows = [];
    foreach ($db['users'] as $name => $u) {
        if (in_array($game, ['ttt', 'connect'], true)) {
            $value = (int) ($u['scores'][$game]['value'] ?? 0);
            $rows[] = ['name' => $name, 'value' => $value, 'moves' => 0];
        } elseif (isset($u['scores'][$game]))
            $rows[] = ['name' => $name] + $u['scores'][$game];
    }
    usort($rows, fn($a, $b) => ($game === 'memory' ? ($a['value'] <=> $b['value']) : ($b['value'] <=> $a['value'])) ?: ($a['moves'] <=> $b['moves']));
    finish(['rows' => array_slice($rows, 0, 100)]);
}
if ($action === 'rooms') {
    $rows = [];
    foreach ($db['rooms'] as $id => $r)
        if ($r['status'] === 'waiting' && count($r['players']) === 1)
            $rows[] = ['id' => $id, 'game' => $r['game'], 'host' => $r['players'][0]];
    finish(['rooms' => array_slice($rows, 0, 50)]);
}
if ($action === 'createRoom') {
    $name = user();
    $game = (string) ($input['game'] ?? '');
    if (!in_array($game, ['ttt', 'connect'], true))
        finish(['error' => 'Invalid game'], 400);
    $id = strtoupper(bin2hex(random_bytes(3)));
    $db['rooms'][$id] = ['id' => $id, 'game' => $game, 'players' => [$name], 'board' => array_fill(0, $game === 'ttt' ? 9 : 42, ''), 'turn' => 0, 'winner' => '', 'status' => 'waiting', 'version' => 1, 'created' => time()];
    finish(['room' => roomData($db['rooms'][$id])], 200, true);
}
$id = strtoupper(trim((string) ($input['id'] ?? ($_GET['id'] ?? ''))));
if (!isset($db['rooms'][$id]))
    finish(['error' => 'Room tidak ditemukan.'], 404);
$r = &$db['rooms'][$id];
if ($action === 'room')
    finish(['room' => roomData($r)]);
$name = user();
if ($action === 'joinRoom') {
    if (isset($input['game']) && $input['game'] !== $r['game'])
        finish(['error' => 'Room untuk game lain.'], 409);
    if (!in_array($name, $r['players'], true)) {
        if ($r['status'] !== 'waiting' || count($r['players']) !== 1)
            finish(['error' => 'Room sudah penuh.'], 409);
        $r['players'][] = $name;
        $r['status'] = 'playing';
        $r['version']++;
    }
    finish(['room' => roomData($r)], 200, true);
}
if (!in_array($name, $r['players'], true))
    finish(['error' => 'Anda bukan pemain room ini.'], 403);
if ($action === 'leave') {
    $r['status'] = 'finished';
    $r['winner'] = ($r['players'][0] === $name ? ($r['players'][1] ?? '') : $r['players'][0]);
    $r['version']++;
    finish(['room' => roomData($r)], 200, true);
}
if ($action === 'move') {
    if ($r['status'] !== 'playing')
        finish(['error' => 'Game belum berjalan atau sudah selesai.'], 409);
    $p = array_search($name, $r['players'], true);
    if ($p !== $r['turn'])
        finish(['error' => 'Belum giliran Anda.'], 409);
    $index = $input['index'] ?? null;
    if (!is_int($index))
        finish(['error' => 'Move invalid'], 400);
    if ($r['game'] === 'ttt') {
        $target = $index;
        if ($target < 0 || $target >= 9 || $r['board'][$target] !== '')
            finish(['error' => 'Kotak tidak tersedia.'], 409);
    } else {
        if ($index < 0 || $index > 6)
            finish(['error' => 'Kolom invalid'], 400);
        $target = -1;
        for ($row = 5; $row >= 0; $row--)
            if ($r['board'][$row * 7 + $index] === '') {
                $target = $row * 7 + $index;
                break;
            }
        if ($target < 0)
            finish(['error' => 'Kolom penuh.'], 409);
    }
    $r['board'][$target] = $p === 0 ? 'X' : 'O';
    $result = win($r['board'], $r['game']);
    $r['turn'] = 1 - $p;
    $r['version']++;
    if ($result !== '') {
        $r['status'] = 'finished';
        $r['winner'] = $result === 'draw' ? 'draw' : $r['players'][$result === 'X' ? 0 : 1];
        if ($result !== 'draw') {
            $g = $r['game'];
            $winner = $r['winner'];
            $db['users'][$winner]['scores'][$g]['value'] = ($db['users'][$winner]['scores'][$g]['value'] ?? 0) + 1;
        }
    }
    finish(['room' => roomData($r)], 200, true);
}
finish(['error' => 'Invalid action'], 400);
