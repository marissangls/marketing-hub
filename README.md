# Marketing Hub, AIESEC in BINUS

Website di folder `web`. Database, login, dan aturan akses ada di project Supabase `marketing-hub`.

## Pertama kali
1. Buat akun superadmin: Supabase > Authentication > Users > Add user > Create new user. Isi email dan password, centang Auto Confirm User.
2. Buka Supabase > SQL Editor, tempel isi `supabase/3_first_superadmin.sql`, ganti emailnya, lalu Run.
3. Buka `web/index.html`, login, lalu klik **Load starter data**.
4. Import file Excel lewat **Setup > Import Excel**.
5. Supabase > Authentication > Sign In / Providers: matikan **Allow new users to sign up**.

## Taruh online
Import repo ini di Vercel lalu klik Deploy. Pengaturannya sudah ada di `vercel.json`. Setiap push ke `main` otomatis memperbarui website. Semua orang bisa membuka halaman login, tapi datanya hanya terbuka setelah login. Isi folder `supabase` tidak ikut ter-deploy lewat Git.

## Akun
Menu Team > New account. VP membuat akun Staff dan MB di fungsinya sendiri. Superadmin mengatur semua orang, termasuk VP. Password sementara hanya muncul sekali dan wajib diganti saat login pertama.

## Instagram
Social media > Connect Instagram (superadmin saja). Tempel token dari Meta di form itu, jangan di chat atau file. Setelah tersambung, data diperbarui tiap hari sekitar 06.17 WIB, atau klik Update now. Judul dan produk yang diedit manual di halaman Content tidak ditimpa.

## Isi folder
- `web/config.js`: alamat project dan publishable key. Jangan pernah isi secret atau service_role key di sini.
- `web/index.html`, `app.js`, `cloud.js`: tampilan, logika, dan koneksi ke Supabase.
- `web/starter.js`: produk, template pesan, dan angka 26.27, tanpa data pribadi.
- `supabase/1_schema.sql` dan `supabase/functions/accounts`: sudah terpasang. Disimpan untuk dokumentasi atau pindah project.
- `supabase/4_instagram.sql` dan `supabase/functions/instagram`: sudah terpasang, untuk sinkron Instagram.
- `supabase/2_starter_data.sql`: isi awal versi SQL, dipakai kalau tidak lewat tombol.

## Tiap ganti kepengurusan
Unduh backup di Setup, buat superadmin baru, arsipkan akun lama, dan pindahkan kepemilikan organisasi Supabase.

Project gratis Supabase bisa di-pause kalau seminggu hampir tidak dipakai. Datanya tidak hilang, buka dashboard Supabase lalu Restore.
