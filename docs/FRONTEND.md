# Giao diện (apps/web)

React 19 + TypeScript + Vite + MUI v9 (Material Design) + TanStack Query + React Router. Ngôn ngữ thiết kế nằm ở `docs/DESIGN.md`, hợp đồng dữ liệu ở `packages/shared/src/types.ts`, endpoint ở `docs/API.md`.

## Cấu trúc

```
src/
  api/        client.ts (Facade `api.*`, `ApiError`, khóa cache `qk`), hooks.ts
  auth/       AuthProvider: useAuth(), RequireRole
  cart/       CartProvider: useCart() (giỏ lưu localStorage, mỗi giỏ một quán, BR03)
  location/   LocationProvider: useDeliveryArea() (khu vực giao đang chọn)
  live/       LiveProvider: nhận SSE, tự làm mới cache và hiện thông báo; useLiveConnected()
  components/ dùng chung: Bits, States, Dialogs, OrderViews, Ticket, DishArt, Logo, Toast
  layouts/    PortalLayout (khung quán, shipper, quản trị)
  lib/        format.ts (formatVnd, formatDateTime, timeAgo...), labels.ts (STATUS_STYLE, roleHome)
  theme/      tokens.ts, theme.ts
  features/   customer/  restaurant/  shipper/  admin/   (mỗi cổng một thư mục, `index.tsx` export default)
```

## Quy ước

1. **Chỉ gọi API qua `api.*`** và đặt khóa cache bằng `qk.*`. Chưa có hàm cần dùng thì thêm vào `api/client.ts` (một dòng, đúng kiểu từ `@dta/shared`), không `fetch` trực tiếp trong component.
2. **Đọc dữ liệu bằng `useQuery`**, bọc bằng `<QueryBoundary query={q} isEmpty={...} empty={<EmptyState .../>}>` để có đủ ba trạng thái tải, lỗi, trống. **Ghi dữ liệu bằng `useMutation`**, `onError: (e) => toast.error(e.message)` (thông báo lỗi từ máy chủ đã là tiếng Việt đọc được), `onSuccess` làm mới cache liên quan và `toast.success('...')`.
3. **Nút hành động trên đơn lấy từ `order.allowedActions`** qua `<OrderActions order={order} />`. Không tự suy luận "trạng thái nào được bấm gì" trong giao diện.
4. **Cập nhật trực tiếp**: `LiveProvider` đã làm mới `['orders']`, `['order']`, `['pool']` và vài khóa khác khi có sự kiện SSE. Trang chỉ cần dùng `useQuery` bình thường, không tự `setInterval` để tải lại (trừ đồng hồ đếm ngược `<Countdown />`).
5. **Tiền, ngày giờ, khoảng cách**: luôn qua `formatVnd`, `formatDateTime`, `formatKm`... Số tiền và số liệu trong bảng dùng `className="tnum"` hoặc `<Money />`.
6. **Bộ lọc nằm trên URL** (`useSearchParams`) để tải lại hoặc gửi link vẫn giữ nguyên.
7. **Hành động không hoàn tác được** (xóa, hủy, từ chối, khóa) phải qua `<ConfirmDialog>` hoặc `<ReasonDialog>`; nút xác nhận mang tên đúng hành động ("Xóa món", không phải "OK").
8. **Nội dung chữ**: tiếng Việt thân thiện, câu thường, không dấu chấm than thừa, không emoji làm biểu tượng, không giọng quảng cáo. Lỗi nói rõ chuyện gì sai và cách sửa. Trạng thái trống nói việc nên làm tiếp. Một hành động giữ một tên xuyên suốt ("Xóa món" thì toast là "Đã xóa món").
9. **Truy cập được**: mỗi trang có đúng một `<Typography variant="h1" component="h1">` hoặc h2 làm tiêu đề trang; ô nhập có `label`; nút chỉ có biểu tượng có `aria-label`; bảng có tiêu đề cột; không chỉ dựa vào màu để báo trạng thái (luôn có chữ); vùng bấm tối thiểu 40px; phần tử trượt/ẩn không bẫy tiêu điểm bàn phím.
10. **Không dùng**: tím/xanh dương-tím gradient, chip có emoji, thẻ bo tròn đồng loạt kèm bóng xám giống nhau, hiệu ứng hiện dần khi cuộn, `!important` (trừ chỗ đã có sẵn).

## Bảng màu và chữ (tóm tắt)

`color.lam` chính, `color.nghe` nút tạo tiền (mỗi màn hình một nút `color="secondary"`), `color.ot` giá giảm, hủy, lỗi, `color.laDua` thành công, đang mở, `color.muc` chữ, `color.su` nền trang, `color.trang` thẻ, `color.vien` viền. Import `import { color, radius } from '../../theme/tokens'`. Tiêu đề dùng variant h1..h6 (Bricolage Grotesque), nội dung body1/body2 (Be Vietnam Pro).

## Thành phần dùng chung

| Thành phần | Dùng để |
|---|---|
| `PortalLayout({portal, nav, children})` | Khung có thanh bên (máy tính) và thanh dưới (điện thoại, tối đa 5 mục đầu). `nav: {to,label,icon,end?}[]` |
| `Ticket, TicketHead, TicketRule, TicketBody, TicketRow, TicketTotal` | "Phiếu order" mép răng cưa: tóm tắt tiền, chi tiết đơn |
| `OrderTicket, OrderInfo, OrderTimeline, OrderReasons, OrderActions, OrderStatusLine` | Chi tiết đơn đầy đủ: dựng trang chi tiết bằng các mảnh này |
| `StatusChip, Money, RatingBadge, Countdown` | Trạng thái, tiền, sao, đếm ngược BR07 |
| `QueryBoundary, EmptyState, ErrorState, PageLoading, ListSkeleton` | Ba trạng thái dữ liệu |
| `ConfirmDialog, ReasonDialog` | Xác nhận, hỏi lý do |
| `DishArt({kind, seed, sx})` | Hình minh họa món/quán (kind là `ArtKind`, seed là `artSeed`) |
| `useToast()` | `.success/.error/.info(message)` |
| `useAuth()` | `user, signIn, signOut, setUser...` |
| `useOrders(query)`, `useOrder(id)`, `useOrderAction()`, `useInvalidateOrders()` | Truy vấn đơn |

Thư viện MUI có sẵn: `@mui/material`, `@mui/icons-material` (dùng bản `*Outlined`), `@mui/x-data-grid`, `@mui/x-charts`.

## Lưu ý MUI v9

- `Grid` mới: `<Grid container spacing={2}><Grid size={{ xs: 12, md: 6 }}>`.
- Không có system props (`<Box mt={2}>`): dùng `sx={{ mt: 2 }}`.
- Truyền thuộc tính vào phần con qua `slotProps` (`slotProps={{ htmlInput: {...}, input: { startAdornment } }}`), không dùng `inputProps`/`InputProps`.
- Ghi đè kiểu của Button theo biến thể: dùng `sx` tại chỗ.
- `DataGrid` cần `autoHeight` hoặc bố cục có chiều cao rõ ràng; luôn khai báo `getRowId` khi khóa không phải `id`, và `localeText` tiếng Việt cho các chuỗi chính nếu dùng phân trang.
- Biểu đồ `@mui/x-charts`: truyền `height` cố định, `aria-label` mô tả; dùng màu từ `color.*`, không dùng bảng màu mặc định.

## Tuyến đường

Khách: `/` trang chủ, `/tim-kiem`, `/quan/:id`, `/dat-hang`, `/don-hang`, `/don-hang/:id`, `/tai-khoan`, `/dang-nhap`, `/dang-ky`, `/dang-ky-quan`.
Quán `/quan-ly`: (end) đơn hàng, `/lich-su`, `/don/:id`, `/thuc-don`, `/thong-ke`, `/cua-hang`.
Shipper `/giao-hang`: (end) đang giao, `/don-moi`, `/lich-su`, `/don/:id`.
Quản trị `/quan-tri`: (end) tổng quan, `/don-hang`, `/don-hang/:id`, `/quan-an`, `/tai-khoan`, `/khuyen-mai`, `/nhat-ky`.

## Chạy thử

```
npm run dev                         # API :4000 + web :5173 (tự nạp dữ liệu mẫu khi CSDL trống)
npm run typecheck -w @dta/web       # kiểm tra kiểu
```
Tài khoản demo ở cuối `docs/API.md`.
