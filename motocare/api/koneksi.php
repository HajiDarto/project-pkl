<?php
$host = "127.0.0.1";
$port = 3306;
$user = "root";
$pass = "";
$db   = "db_motocare";

$conn = mysqli_connect($host, $user, $pass, $db, $port);

if (!$conn) {
    header('Content-Type: application/json');
    http_response_code(500);
    echo json_encode([
        "status" => "error",
        "message" => "Gagal terhubung ke database: " . mysqli_connect_error()
    ]);
    exit;
}
?>
