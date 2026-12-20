# VNTalk — Từ vựng tiếng Anh Embedded & IT

Web app cài được lên màn hình chính điện thoại (PWA) để học khoảng 400 từ vựng chuyên ngành Embedded / IT, chia 13 chủ đề (vi điều khiển, điện tử, giao thức, bộ nhớ, RTOS, firmware & C, gỡ lỗi, mạng & IoT, kỹ thuật phần mềm, giao tiếp công việc, Linux nhúng, ô tô & công nghiệp, cảm biến & động cơ & nguồn).

- **Hôm nay**: thẻ ghi nhớ theo lặp lại ngắt quãng (kiểu Anki). Mỗi ngày ôn các từ đến hạn, cộng thêm một số từ mới (mặc định 10).
- **Luyện tập**: 5 dạng bài — Anh→Việt, Việt→Anh, định nghĩa→từ, điền vào câu, nghe & gõ.
- **Luyện nói**: nghe giọng mẫu, đọc to từ và 2 câu ví dụ, xem máy nghe ra từ nào, rồi nghe lại giọng mình.
- **Từ điển**: tìm kiếm có dấu hoặc không dấu, lọc theo chủ đề và trạng thái.
- Mỗi từ có IPA, nghĩa tiếng Việt, định nghĩa tiếng Anh, cụm từ hay đi kèm, một câu kỹ thuật và một câu giao tiếp công việc.
- Dùng được khi offline (trừ chấm phát âm). Tiến độ lưu trên máy; chuyển sang máy khác bằng cách xuất/nhập file.

## Chạy trên máy tính

Cần Node.js 20 trở lên.

```bash
npm install
npm run dev        # mở http://localhost:5173
npm test           # chạy test, đồng thời kiểm tra vocab/vocab.csv
npm run build      # build ra thư mục dist/
```

Micro chỉ dùng được trên `localhost` hoặc HTTPS. Vì vậy muốn thử trên điện thoại thì cần deploy lên GitHub Pages (mục dưới), không mở được qua địa chỉ IP trong mạng LAN.

## Sửa danh sách từ vựng

Toàn bộ từ vựng nằm trong [vocab/vocab.csv](vocab/vocab.csv). Có thể mở file bằng Excel, Google Sheets hoặc LibreOffice.

| Cột | Bắt buộc | Ghi chú |
| --- | --- | --- |
| chủ đề | ✓ | Thứ tự chủ đề trong app theo thứ tự xuất hiện lần đầu trong file |
| từ | ✓ | Mã của từ được tạo từ cột này. **Đổi chữ ở cột này thì tiến độ của từ đó bị mất** |
| IPA | | Ví dụ `/pəˈrɪfərəl/` |
| loại từ | | danh từ, động từ, … |
| nghĩa tiếng Việt | ✓ | |
| định nghĩa tiếng Anh | | Với từ viết tắt, đặt dạng đầy đủ ở đầu câu |
| cụm từ đi kèm | | Ngăn cách bằng `; ` |
| câu kỹ thuật, dịch câu kỹ thuật | | Câu phải chứa từ đó (chấp nhận dạng số nhiều, -ed, -ing) |
| câu giao tiếp, dịch câu giao tiếp | | Như trên |
| cấp độ | | 1, 2 hoặc 3; để trống thì là 1. Từ mới được đưa vào theo cấp độ từ thấp đến cao, xen kẽ các chủ đề |

Khi lưu từ Excel, chọn **CSV UTF-8**. File lưu bằng dấu `;` (Excel cài tiếng Việt) cũng đọc được. Sau khi sửa, chạy `npm test`: nếu có lỗi (thiếu nghĩa, câu ví dụ không chứa từ, từ bị trùng, …), test báo cụ thể dòng nào. Danh sách lỗi cũng hiện trong **Cài đặt → Dữ liệu từ vựng**.

## Deploy lên GitHub Pages

1. Tạo repo trên GitHub rồi push code lên nhánh `main`.
2. Trong repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Mỗi lần push lên `main`, workflow [.github/workflows/deploy.yml](.github/workflows/deploy.yml) chạy test, build rồi deploy. Nếu file từ vựng có lỗi, deploy sẽ dừng.
4. App chạy tại `https://<tên-tài-khoản>.github.io/<tên-repo>/`.

## Cài lên điện thoại

- **Android (Chrome)**: mở link → menu ⋮ → *Thêm vào màn hình chính* (hoặc *Cài đặt ứng dụng*).
- **iPhone (Safari)**: mở link → nút Chia sẻ → *Thêm vào MH chính*.

Lần đầu nên vào **Cài đặt → Kiểm tra micro & nhận dạng giọng nói** để xem máy có hỗ trợ đủ không.

## Đồng bộ giữa hai máy

Tiến độ chỉ nằm trên từng máy. Muốn chuyển sang máy khác:

1. Ở máy cũ, vào **Cài đặt → Xuất file** (hoặc **Gửi file…** để gửi thẳng qua Zalo / Drive).
2. Ở máy mới, vào **Cài đặt → Nhập file**.

Nhập file sẽ **thay thế** toàn bộ tiến độ trên máy nhận, không gộp hai bên lại.

## Chấm phát âm hoạt động thế nào

App dùng nhận dạng giọng nói có sẵn trong trình duyệt (miễn phí, cần mạng). Máy nghe bạn đọc, chuyển thành chữ, rồi so với câu mẫu. Từ nào máy nghe đúng hiện màu xanh, từ nào sai hiện màu đỏ.

- Cách này đo xem **máy có hiểu đúng không**, chưa chấm được từng âm. Nói rõ ràng mà sai trọng âm vẫn có thể được điểm cao.
- Từ viết tắt (UART, I2C, GPIO, …) đã được xử lý để chấp nhận cả cách đọc từng chữ cái lẫn cách đọc quen thuộc ("you art", "I squared C").
- Nếu trên điện thoại báo lỗi micro khi chấm, hãy tắt **Ghi âm để nghe lại** trong Cài đặt: một số máy không cho vừa ghi âm vừa nhận dạng cùng lúc.
- Phần chấm điểm được thiết kế để sau này cắm thêm Azure Pronunciation Assessment (chấm từng âm, cần key riêng) mà không phải sửa giao diện ([src/speech/scorer.ts](src/speech/scorer.ts)).

## Cấu trúc thư mục

```
vocab/vocab.csv         danh sách từ vựng (nguồn duy nhất)
src/lib/                CSV, lặp lại ngắt quãng (srs.ts), phiên học, bài tập, lưu tiến độ
src/speech/             giọng đọc mẫu, ghi âm, nhận dạng giọng nói, chấm điểm
src/data/spoken.ts      cách đọc và cách máy nghe các từ viết tắt
src/pages/              các màn hình
public/                 manifest, service worker (offline), biểu tượng
```
