# NARA 1.0 • Laporan perjalanan dinas

Ekstrak dan unggah isi folder ini langsung ke root repositori NARA. Aktifkan GitHub Pages dari branch main dan folder /(root). Pastikan index.html sejajar dengan app.js, vendor dan theme.css. Simpan data pegawai, SPT dan master internal di luar repositori.

## Membuat laporan

1. Pilih A4 atau F4, unggah satu PDF SPT resmi atau gunakan input manual. Periksa nomor, tanggal, tujuan, tugas dan seluruh pelaksana. Klik tanggal terbit untuk mengoreksi. Konfirmasi sebelum membuat dokumen.
2. Pada Hasil, masukkan narasi. Tombol prompt menyiapkan teks untuk disalin ke layanan AI pilihan pengguna. Hapus informasi rahasia sebelum membagikannya. Narasi juga bisa diketik sepenuhnya secara manual.
3. Pada Dokumentasi, tambahkan minimal satu foto, atur tata letak, nama file serta penandatangan. Periksa PDF Final lalu cetak atau unduh PDF atau Word. Jika cetak browser tidak terbuka, cetak PDF yang diunduh.

Setelan disimpan melalui tombol Simpan di browser. Selesaikan laporan sebelum refresh. Narasi, foto dan draf aktif tidak dipulihkan dari SPT terakhir. OCR untuk PDF pindai memerlukan internet. Koreksi manual jika data kurang tepat.

## NARA 1.0 dan VAYO 1.1

Gunakan dua repo terpisah bernama persis NARA dan VAYO pada akun GitHub Pages yang sama. Buka alamat dengan akhiran /NARA/ dan /VAYO/ di profil browser yang sama. Jika memakai server sendiri, tempatkan kedua folder sejajar pada origin yang sama. Membuka file secara langsung dari disk tidak mendukung integrasi.

Unggah SPT resmi sekali di aplikasi pertama. Koreksi, lalu klik ikon aplikasi tujuan untuk membuka tab baru. Jika sudah mencetak atau mengunduh, tombol SPT terakhir juga dapat memuat data itu di aplikasi tujuan. Untuk mengirim revisi lanjutan, klik kembali ikon tujuan setelah mengedit. Pada tab lama, gunakan Periksa pembaruan. Data tidak ditimpa secara langsung saat mengetik. Saat berpindah ke SPT lain, selesaikan pekerjaan sebelumnya.

Tombol pengingat berdenyut setelah permintaan cetak atau unduh dokumen berisi data. Di VAYO, menutup pratinjau cetak isian dengan × juga menyalakan pengingat. Batal dan formulir kosong tidak memicunya. Browser tidak memberi kepastian kertas telah tercetak. Klik ikon untuk meneruskan. Setelah keluaran keduanya dipicu untuk data yang sama, pengingat berhenti. VAYO menampung paling banyak lima pelaksana per formulir.

Struktur bersama arc.perdin.v1 di localStorage memuat satu rekaman versi 1. Data berisi no, issued, start, end, to, purpose, people. Metadata mencakup rev, time, from, done dan seen. Hanya token revisi masuk fragmen URL. PDF sumber, foto, narasi, rekening, pemetaan koordinat dan setelan tidak dikirim ke aplikasi lain.

Data termasuk NIP tersimpan lokal tanpa enkripsi dan dapat dibaca aplikasi lain di origin yang sama. Gunakan profil kerja tepercaya. Klik × di sebelah SPT terakhir untuk menghapus rekaman bersama setelah selesai. Reset sesi berbeda dari penghapusan rekaman bersama. Tidak ada sinkronisasi antarperangkat.
