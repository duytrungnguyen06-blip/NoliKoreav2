# Đối chiếu bản chuyển đổi V8

## Nguồn và phạm vi

Mốc cũ là commit `42d99a04b0177fb9bc5d4368775ecc0f0bc41735`. Khôi phục các tệp trình duyệt thực sự sử dụng từ bản phân phối Update 05. Một số tệp là sản phẩm tạo sẵn. Chưa khôi phục được toàn bộ công cụ biên soạn ban đầu từ các gói phát hành.

Khi dựng thử tại máy, dùng 7 gói lớn từ bản sao trong Thư viện và gói Update 05 từ GitHub. Dùng danh sách SHA-256 bên trong Update 05 làm chuẩn. Dựng bằng cách giải nén chồng cả thư mục có thể kéo theo 17 tệp thừa từ bản cũ. Bản chuyển đổi chỉ lấy mã trong web/ và tài nguyên đã xác minh.

- 73 tệp có thể chỉnh sửa gồm 52 JS, 18 CSS, 2 JSON và 1 HTML.
- 2.380 MP3 gồm 89 track giáo trình, 25 track Workbook và hai bộ giọng đọc, mỗi bộ 1.133 file.
- 32 hình gồm 27 WebP và 5 PNG.

Giữ các ZIP V7 Part 1–2, Update 03 Part 1–2 và Update 04 Part 1–3 cho audio và hình. Update 05 chỉ cung cấp bảng mã kiểm tra. Không cập nhật ứng dụng bằng cách đưa thêm ZIP. Nếu thay bộ media, cần cập nhật danh sách và mã kiểm tra đã ghim trong tools/build.py.

## Nghiệm thu tại mốc chuyển đổi

Tại lần chuyển đổi, cả 2.485 tệp khớp SHA-256. FFmpeg giải mã đủ 2.380 MP3 không báo lỗi. Kết quả này không đánh giá phát âm hoặc sự phù hợp ngữ nghĩa của từng đoạn thu. Để đối chiếu lại mốc gốc trên Linux, chạy từ gốc repo trước khi chỉnh sửa nội dung.

```sh
npm run build
(cd site && unzip -p ../NoliKorea_V8_Update_05.zip site-sha256.txt | sha256sum --quiet -c -)
find site -type f | wc -l
```

Sau khi phát triển thêm, mã trong web/ có thể khác bản gốc. Khi đó dùng `npm test` để kiểm tra các ràng buộc và đối chiếu riêng những thay đổi dự kiến.

Kiểm thử Node dùng dữ liệu tạm để lưu và mở lại tiến độ, xuất và nhập dữ liệu, phát hiện ghi đè giữa hai phiên. Kiểm tra Gemini qua mô phỏng thiếu khóa, trả lời thành công và quá hạn mức. Chưa gọi API thật. Trước khi phát hành cần thử thêm trên điện thoại thật, kiểm tra chuyển cache của PWA đã cài và sao lưu dữ liệu trên thiết bị. Không xóa dữ liệu trình duyệt để nhận bản cập nhật.

## Hoàn tác

Nếu phát hành gặp sự cố, hoàn tác PR chuyển đổi trên main và chạy thủ công workflow Pages cũ ở main. Các gói gốc vẫn được giữ lại. Hoàn tác website không thay thế việc khôi phục bản sao dữ liệu cá nhân.
