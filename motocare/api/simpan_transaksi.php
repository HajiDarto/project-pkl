<?php
header('Content-Type: application/json');
require_once 'koneksi.php';

$input = json_decode(file_get_contents('php://input'), true);

if (!$input) {
    echo json_encode(["status" => "error", "message" => "Data tidak valid."]);
    exit;
}

$resUser = mysqli_query($conn, "SELECT id_user FROM tbmasteruser ORDER BY id_user ASC LIMIT 1");
$rowUser = mysqli_fetch_assoc($resUser);
if (!$rowUser) {
    echo json_encode(["status" => "error", "message" => "Tabel tbmasteruser masih kosong! Tambahkan minimal 1 user di HeidiSQL dulu."]);
    exit;
}
$idUser = (int) $rowUser['id_user'];

$noFaktur   = "INV-" . date("Ymd-His");
$nama       = mysqli_real_escape_string($conn, $input['nama_pelanggan']);
$platNomor  = mysqli_real_escape_string($conn, strtoupper($input['plat_nomor']));
$kmSaatIni  = (int) $input['odometer_km'];
$totalBayar = (float) $input['total_bayar'];
$items      = $input['items'];
$tglSekarang = date('Y-m-d H:i:s');

$kmPrediksi  = $kmSaatIni + 2000;
$tglPrediksi = date('Y-m-d', strtotime('+60 days'));
$rekomendasi = "Ganti oli rutin & cek kondisi kampas rem / CVT pada KM " . number_format($kmPrediksi, 0, ',', '.');

mysqli_begin_transaction($conn);

try {
    $sqlTrx = "INSERT INTO tbtransaksi 
               (no_faktur, id_user, nama_pelanggan, plat_nomor, odometer_km, total_bayar, tgl_transaksi) 
               VALUES 
               ('$noFaktur', '$idUser', '$nama', '$platNomor', '$kmSaatIni', '$totalBayar', '$tglSekarang')";
    
    if (!mysqli_query($conn, $sqlTrx)) {
        throw new Exception("Gagal menyimpan transaksi: " . mysqli_error($conn));
    }

    $idTransaksiBaru = mysqli_insert_id($conn);

    foreach ($items as $item) {
        $idProduk    = (int) $item['id_produk'];
        $qty         = (int) $item['qty'];
        $hargaSatuan = (float) $item['harga_satuan'];
        $subtotal    = (float) $item['subtotal'];

        $sqlDetail = "INSERT INTO tbtransaksidetail (id_transaksi, id_produk, qty, harga_satuan, subtotal) 
                      VALUES ('$idTransaksiBaru', '$idProduk', '$qty', '$hargaSatuan', '$subtotal')";
        
        if (!mysqli_query($conn, $sqlDetail)) {
            throw new Exception("Gagal menyimpan detail item: " . mysqli_error($conn));
        }

        $sqlStok = "UPDATE tbprodukservis SET stok = stok - $qty 
                    WHERE id_produk = '$idProduk' AND LOWER(kategori) = 'sparepart'";
        mysqli_query($conn, $sqlStok);
    }

    $rekomendasiEsc = mysqli_real_escape_string($conn, $rekomendasi);
    $sqlPrediksi = "INSERT INTO tbprediksiservis 
                    (id_transaksi, plat_nomor, km_terakhir, km_prediksi_servis, tgl_prediksi_servis, rekomendasi_servis, status) 
                    VALUES 
                    ('$idTransaksiBaru', '$platNomor', '$kmSaatIni', '$kmPrediksi', '$tglPrediksi', '$rekomendasiEsc', 'menunggu')";
    
    if (!mysqli_query($conn, $sqlPrediksi)) {
        throw new Exception("Gagal menyimpan prediksi servis: " . mysqli_error($conn));
    }

    mysqli_commit($conn);

    echo json_encode([
        "status" => "success",
        "message" => "Transaksi ($noFaktur) berhasil disimpan!",
        "tgl_prediksi" => $tglPrediksi,
        "km_prediksi" => $kmPrediksi
    ]);

} catch (Exception $e) {
    mysqli_rollback($conn);
    echo json_encode([
        "status" => "error",
        "message" => $e->getMessage()
    ]);
}
?>
