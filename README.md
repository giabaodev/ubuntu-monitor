# Ubuntu Monitor

Dashboard React 19, Vite, Tailwind CSS và các component theo cấu trúc shadcn/ui. API Node.js lấy mức sử dụng CPU từ `/proc/stat`, RAM từ `/proc/meminfo` và dung lượng hệ thống tệp từ `statfs`. Dashboard tự làm mới khoảng 3 giây một lần và lưu tối đa 5 phút số liệu biểu đồ trong tab đang mở.

## Chạy trên Ubuntu Server

Cần Node.js 22.12 trở lên và npm. Chép thư mục dự án lên mini PC, mở terminal trong thư mục đó và chạy:

```bash
npm ci
npm run build
HOST=0.0.0.0 npm start
```

Trên thiết bị cùng mạng nội bộ, mở `http://IP_CUA_MINI_PC:3000`. Dùng `hostname -I` trên Ubuntu để tìm địa chỉ IP nội bộ. Ứng dụng không có đăng nhập. Giữ cổng 3000 trong mạng nội bộ tin cậy và tránh chuyển tiếp cổng ra Internet.

| Biến môi trường | Mặc định | Mục đích |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Địa chỉ lắng nghe. Dùng `0.0.0.0` để truy cập từ thiết bị khác trong LAN. |
| `PORT` | `3000` | Cổng HTTP. |
| `STORAGE_PATH` | `/` | Đường dẫn thuộc hệ thống tệp cần theo dõi, ví dụ `/mnt/data`. |

## Chạy bằng Docker trên VPS Linux

Chép thư mục dự án lên VPS, rồi build image ngay trên VPS để Docker chọn đúng kiến trúc CPU:

```bash
docker build -t ubuntu-monitor:1.0.0 .
```

Tạo một thư mục rỗng trên phân vùng cần theo dõi. Container chỉ cần đọc thông tin hệ thống tệp của thư mục này. Ví dụ sau dùng `/var/lib`. Dùng `df -h /var/lib` để xác nhận phân vùng và đổi đường dẫn nếu cần.

```bash
sudo mkdir -p /var/lib/ubuntu-monitor-probe
docker run -d --name ubuntu-monitor --restart unless-stopped \
  -p 127.0.0.1:3000:3000 \
  --mount type=bind,source=/var/lib/ubuntu-monitor-probe,target=/host-storage,readonly \
  -e STORAGE_PATH=/host-storage \
  --hostname "$(hostname)" \
  ubuntu-monitor:1.0.0
curl -fsS http://127.0.0.1:3000/api/metrics
```

Trên macOS, mở đường hầm SSH đến VPS, rồi truy cập `http://localhost:3000` trong trình duyệt:

```bash
ssh -N -L 3000:127.0.0.1:3000 user@VPS_IP
```

Nếu build trên máy Mac để chuyển image sang VPS, chọn `linux/amd64` cho VPS x86_64 hoặc `linux/arm64` cho VPS aarch64. Kiểm tra kiến trúc bằng `uname -m` trên VPS.

```bash
docker buildx build --platform linux/amd64 --load -t ubuntu-monitor:1.0.0 .
docker save -o ubuntu-monitor.tar ubuntu-monitor:1.0.0
scp ubuntu-monitor.tar user@VPS_IP:~/
```

Trên VPS, chạy `docker load -i ~/ubuntu-monitor.tar`, rồi dùng lệnh `docker run` ở trên.

## Phát triển

Chạy `npm run api` và `npm run dev` ở hai terminal. Mở URL do Vite in ra. Vite chuyển tiếp `/api/metrics` đến API cục bộ ở cổng 3000. Backend cần Linux để lấy số liệu.

Chạy `npm test` để kiểm tra phép tính CPU và RAM.
