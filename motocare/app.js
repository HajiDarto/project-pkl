let daftarProduk = [];
let daftarRiwayat = [];
let keranjang = JSON.parse(localStorage.getItem('motocare_cart_v2')) || [];

function formatRupiah(angka) {
    return 'Rp ' + Number(angka).toLocaleString('id-ID');
}

async function muatDataAwal() {
    try {
        const res = await fetch('api/get_data.php');
        const data = await res.json();

        if (data.status === 'success') {
            daftarProduk = data.produk;
            daftarRiwayat = data.transaksi;
            renderDropdownProduk();
            renderTabelRiwayat(daftarRiwayat);
        } else {
            alert('Error server: ' + (data.message || 'Gagal memuat data'));
        }
    } catch (err) {
        console.error('Gagal mengambil data:', err);
        alert('Gagal terhubung ke server PHP. Pastikan Apache di Laragon menyala.');
    }
}

function renderDropdownProduk() {
    const select = document.getElementById('selectProduk');
    select.innerHTML = '<option value="">-- Pilih Sparepart / Jasa --</option>';

    daftarProduk.forEach(item => {
        const isSparepart = item.kategori.toLowerCase() === 'sparepart';
        const infoStok = isSparepart ? ` | Stok: ${item.stok}` : ' | Jasa';
        const option = document.createElement('option');
        option.value = item.id_produk;
        option.textContent = `[${item.kode_item}] ${item.nama_item} (${formatRupiah(item.harga_jual)}${infoStok})`;
        select.appendChild(option);
    });
}

function renderKeranjang() {
    const tbody = document.getElementById('tabelKeranjang');
    const textTotal = document.getElementById('textTotalBayar');
    localStorage.setItem('motocare_cart_v2', JSON.stringify(keranjang));

    if (keranjang.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center">Belum ada item dipilih</td></tr>';
        textTotal.textContent = 'Rp 0';
        return;
    }

    tbody.innerHTML = '';
    let total = 0;

    keranjang.forEach((item, index) => {
        total += item.subtotal;
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${item.nama_item}</td>
            <td>${item.qty}</td>
            <td>${formatRupiah(item.subtotal)}</td>
            <td><button type="button" class="btn btn-danger" onclick="hapusItemKeranjang(${index})">Hapus</button></td>
        `;
        tbody.appendChild(tr);
    });

    textTotal.textContent = formatRupiah(total);
}

document.getElementById('btnTambahItem').addEventListener('click', () => {
    const idProduk = document.getElementById('selectProduk').value;
    const qty = parseInt(document.getElementById('inputQty').value);

    if (!idProduk || qty < 1) {
        alert('Pilih item dan masukkan jumlah yang valid!');
        return;
    }

    const produk = daftarProduk.find(p => p.id_produk == idProduk);
    if (!produk) return;

    if (produk.kategori.toLowerCase() === 'sparepart' && qty > parseInt(produk.stok)) {
        alert(`Stok tidak cukup! Sisa stok: ${produk.stok}`);
        return;
    }

    const harga = parseFloat(produk.harga_jual);
    const existing = keranjang.find(k => k.id_produk == idProduk);
    if (existing) {
        existing.qty += qty;
        existing.subtotal = existing.qty * harga;
    } else {
        keranjang.push({
            id_produk: produk.id_produk,
            nama_item: produk.nama_item,
            harga_satuan: harga,
            qty: qty,
            subtotal: qty * harga
        });
    }

    renderKeranjang();
    document.getElementById('inputQty').value = 1;
});

window.hapusItemKeranjang = function(index) {
    keranjang.splice(index, 1);
    renderKeranjang();
};

document.getElementById('odometerKm').addEventListener('input', (e) => {
    const km = parseInt(e.target.value);
    const spanPrediksi = document.getElementById('textPrediksiKm');
    if (km > 0) {
        spanPrediksi.textContent = `KM ${(km + 2000).toLocaleString('id-ID')} (atau ±60 hari lagi)`;
    } else {
        spanPrediksi.textContent = '-';
    }
});

document.getElementById('btnSimpanTransaksi').addEventListener('click', async () => {
    const nama = document.getElementById('namaPelanggan').value.trim();
    const plat = document.getElementById('platNomor').value.trim();
    const km   = parseInt(document.getElementById('odometerKm').value);

    if (!nama || !plat || !km) {
        alert('Nama pelanggan, plat nomor, dan odometer KM wajib diisi!');
        return;
    }

    if (keranjang.length === 0) {
        alert('Tambahkan minimal 1 sparepart atau jasa servis ke nota!');
        return;
    }

    const totalBayar = keranjang.reduce((sum, item) => sum + item.subtotal, 0);

    const payload = {
        nama_pelanggan: nama,
        plat_nomor: plat,
        odometer_km: km,
        total_bayar: totalBayar,
        items: keranjang
    };

    try {
        const res = await fetch('api/simpan_transaksi.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const hasil = await res.json();

        if (hasil.status === 'success') {
            alert(`${hasil.message}\nPrediksi Servis: ${hasil.tgl_prediksi} (KM ${hasil.km_prediksi.toLocaleString('id-ID')})`);
            
            document.getElementById('namaPelanggan').value = '';
            document.getElementById('platNomor').value = '';
            document.getElementById('odometerKm').value = '';
            document.getElementById('textPrediksiKm').textContent = '-';
            keranjang = [];
            renderKeranjang();

            muatDataAwal();
        } else {
            alert('Gagal: ' + hasil.message);
        }
    } catch (err) {
        console.error(err);
        alert('Terjadi kesalahan saat menyimpan transaksi.');
    }
});

function renderTabelRiwayat(data) {
    const tbody = document.getElementById('tabelRiwayat');
    if (data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center">Belum ada riwayat transaksi</td></tr>';
        return;
    }

    tbody.innerHTML = '';
    data.forEach(trx => {
        const infoPrediksi = trx.tgl_prediksi_servis 
            ? `${trx.tgl_prediksi_servis} (KM ${Number(trx.km_prediksi_servis).toLocaleString('id-ID')})` 
            : '-';
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><small>${trx.no_faktur}</small><br><strong>${trx.plat_nomor}</strong></td>
            <td>${trx.nama_pelanggan}</td>
            <td>${Number(trx.odometer_km).toLocaleString('id-ID')}</td>
            <td>${infoPrediksi}</td>
            <td>${formatRupiah(trx.total_bayar)}</td>
            <td><button type="button" class="btn btn-info" onclick="lihatDetail(${trx.id_transaksi})">Detail</button></td>
        `;
        tbody.appendChild(tr);
    });
}

document.getElementById('inputCari').addEventListener('input', (e) => {
    const keyword = e.target.value.toLowerCase();
    const hasilFilter = daftarRiwayat.filter(trx => 
        trx.plat_nomor.toLowerCase().includes(keyword) ||
        trx.nama_pelanggan.toLowerCase().includes(keyword) ||
        trx.no_faktur.toLowerCase().includes(keyword)
    );
    renderTabelRiwayat(hasilFilter);
});

window.lihatDetail = function(idTransaksi) {
    const trx = daftarRiwayat.find(t => t.id_transaksi == idTransaksi);
    if (!trx) return;

    let htmlItem = '<ul>';
    trx.detail.forEach(d => {
        htmlItem += `<li>${d.nama_item} (${d.qty}x @ ${formatRupiah(d.harga_satuan)}) = <strong>${formatRupiah(d.subtotal)}</strong></li>`;
    });
    htmlItem += '</ul>';

    document.getElementById('isiDetailModal').innerHTML = `
        <p><strong>No. Faktur:</strong> ${trx.no_faktur}</p>
        <p><strong>Pelanggan:</strong> ${trx.nama_pelanggan}</p>
        <p><strong>Plat Nomor:</strong> ${trx.plat_nomor}</p>
        <p><strong>Odometer Saat Servis:</strong> ${Number(trx.odometer_km).toLocaleString('id-ID')} KM</p>
        <hr>
        <p><strong>Prediksi Servis Berikutnya:</strong> ${trx.tgl_prediksi_servis || '-'} (Target: KM ${Number(trx.km_prediksi_servis || 0).toLocaleString('id-ID')})</p>
        <p><strong>Rekomendasi:</strong> ${trx.rekomendasi_servis || '-'}</p>
        <hr>
        <p><strong>Rincian Item:</strong></p>
        ${htmlItem}
        <hr>
        <p><strong>Total Bayar:</strong> ${formatRupiah(trx.total_bayar)}</p>
    `;

    document.getElementById('modalDetail').classList.remove('hidden');
};

document.getElementById('btnTutupModal').addEventListener('click', () => {
    document.getElementById('modalDetail').classList.add('hidden');
});

renderKeranjang();
muatDataAwal();
