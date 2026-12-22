<?php
header('Content-Type: application/json');
require_once 'koneksi.php';

$produkList = [];
$queryProduk = mysqli_query($conn, "SELECT id_produk, kode_item, nama_item, kategori, harga_jual, stok FROM tbprodukservis ORDER BY nama_item ASC");
while ($row = mysqli_fetch_assoc($queryProduk)) {
    $produkList[] = $row;
}

$transaksiList = [];
$queryTransaksi = mysqli_query($conn, "
    SELECT t.id_transaksi, t.no_faktur, t.nama_pelanggan, t.plat_nomor, t.odometer_km, t.total_bayar, t.tgl_transaksi,
           p.km_prediksi_servis, p.tgl_prediksi_servis, p.rekomendasi_servis, p.status AS status_prediksi
    FROM tbtransaksi t
    LEFT JOIN tbprediksiservis p ON t.id_transaksi = p.id_transaksi
    ORDER BY t.id_transaksi DESC LIMIT 20
");

while ($row = mysqli_fetch_assoc($queryTransaksi)) {
    $idTrx = $row['id_transaksi'];
    $detailList = [];
    $queryDetail = mysqli_query($conn, "
        SELECT d.qty, d.harga_satuan, d.subtotal, pr.nama_item, pr.kategori
        FROM tbtransaksidetail d
        JOIN tbprodukservis pr ON d.id_produk = pr.id_produk
        WHERE d.id_transaksi = '$idTrx'
    ");
    while ($det = mysqli_fetch_assoc($queryDetail)) {
        $detailList[] = $det;
    }
    $row['detail'] = $detailList;
    $transaksiList[] = $row;
}

echo json_encode([
    "status" => "success",
    "produk" => $produkList,
    "transaksi" => $transaksiList
]);
?>
