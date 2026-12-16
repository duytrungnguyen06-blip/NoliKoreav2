# Kế hoạch phát triển NoliKorea

Repo chính: duytrungnguyen06-blip/NoliKoreav2. Mốc trước chuyển đổi: 42d99a04b0177fb9bc5d4368775ecc0f0bc41735. Giữ nguyên repo NoliKorea cũ để đối chiếu.

## Thứ tự và điều kiện nghiệm thu

1. **P0 — Đóng băng bản gốc.** Giữ lại lịch sử và gói triển khai. Ghi riêng phiên bản giao diện (8.0.0) và gói nội dung (Update 05). Không kết luận bản đang chạy đã nhận bản vá từ nhãn giao diện.
2. **P0 — Khôi phục.** Dựng lại site theo thứ tự V7 → âm thanh 03 → nội dung 04 → bản vá 05. Yêu cầu khớp toàn bộ 2.485 đường dẫn và SHA-256 của Update 05. Xác định rõ phần nào chỉ có bản đã build.
3. **P0 — Mã nguồn.** Đưa JS, CSS, HTML và dữ liệu ứng dụng vào Git ở dạng chỉnh sửa được. Tách tài nguyên tĩnh. Chuẩn hóa lệnh build, test, tài liệu và phiên bản. Giữ đường dẫn tương đối, tên khóa và định dạng dữ liệu người học.
4. **P0 — Triển khai.** Kiểm tra PR trước khi hợp nhất. Tách kiểm tra khỏi quyền xuất bản. Chỉ triển khai từ main. Không thay đổi website chính trong quá trình chuyển đổi. Khi cần quay lại, hoàn tác commit hợp nhất và chạy lại workflow Pages cũ trên main.
5. **P0 — Nghiệm thu.** Kiểm tra mở ứng dụng dưới /NoliKoreav2/, đủ bài và nội dung, bắt đầu học, tìm kiếm, Workbook, audio, tiến độ sau tải lại, AI khi thiếu khóa và khi giả lập phản hồi. Kiểm tra thêm PWA, nâng cấp cache, điện thoại và AI thật trước khi phát hành rộng rãi. Không dùng dữ liệu học thật trong test.

## Sau chuyển đổi

- **P1 — Độ tin cậy.** Kiểm thử xuất/nhập tiến độ khứ hồi, nâng cấp từ dữ liệu cũ, mất mạng khi học, lỗi audio và chế độ nhiều tab. Ưu tiên lỗi gây mất dữ liệu hoặc cản trở học. Đạt khi khôi phục đúng tiến độ và hoàn thành được một phiên học sau khi mất mạng với tài nguyên đã lưu.
- **P1 — Luồng học Seoul 1A.** Rà từng liên kết bài → luyện nghe → Workbook → sổ lỗi → ôn tập. Mỗi câu sai phải mở lại được đúng nội dung và có lịch ôn phù hợp. Đo bằng kịch bản học thử đủ 8 bài.
- **P2 — Mở rộng.** Tách dữ liệu giáo trình khỏi giao diện, bổ sung kiểm tra trùng ID, thiếu audio và tham chiếu hỏng trước khi thêm giáo trình mới. Thử một bài mẫu trước khi mở rộng. AI luôn có phương án học thay thế khi không có khóa hoặc mạng.

Mỗi thay đổi sau chuyển đổi đi qua PR nhỏ kèm kiểm thử hồi quy, ghi chú phát hành, tác động dữ liệu và cách hoàn tác.
