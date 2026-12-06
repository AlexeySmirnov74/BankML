<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
if (!in_array($_SERVER['REQUEST_METHOD'] ?? 'GET', ['GET', 'HEAD'], true)) {
    http_response_code(405);
    header('Allow: GET, HEAD');
    exit;
}
$path = dirname(__DIR__) . '/data/build-info.json';
$build = is_file($path) ? json_decode((string) file_get_contents($path), true) : null;
if (!is_array($build) || ($build['brand'] ?? '') !== 'BankML') {
    http_response_code(503);
    echo json_encode(['status' => 'unavailable', 'app' => 'BankML']);
    exit;
}
echo json_encode([
    'status' => 'ok',
    'app' => 'BankML',
    'release' => $build['release'],
    'contentVersion' => $build['contentVersion'],
    'projects' => $build['projects'],
], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
