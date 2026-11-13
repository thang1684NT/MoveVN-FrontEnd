# Thiết kế lại `/admin/ai-system` — AI Control Center

> Tài liệu ý tưởng thiết kế (chưa sửa code). Mục tiêu: biến trang cấu hình AI từ một tập form/table rời rạc thành một **bảng điều khiển vận hành AI** dễ quét, dễ sửa và an toàn khi thay đổi.
>
> Phạm vi: chỉ UI/UX. Không đổi route, API, payload, quyền hay dữ liệu backend.

---

## 1. Trang hiện tại đang có gì

`src/pages/admin/AdminAiSystemPage.tsx` (710 dòng) gồm:

1. `OperationsHero` + nút tải lại.
2. `AssistantRolloutPanel` — bật/tắt Chatbot V3, % rollout, kill switch, readiness gate, bảng p95.
3. 4 thẻ KPI: Providers / API keys / Models / Task configs.
4. Một khối tab 6 mục: Nhà cung cấp, API key, Model, Tác vụ, Prompt, Cấu hình task.
5. Trong mỗi tab: **form tạo/sửa cố định bên trái (360px)** + **bảng danh sách bên phải**.
6. Tab Cấu hình task có thêm ô “Test nhanh config” và bảng 7 cột + 3 nút thao tác.

### Vấn đề chính

| # | Vấn đề | Hệ quả |
|---|--------|--------|
| 1 | Kiến trúc theo “bảng dữ liệu”, không theo công việc | Admin không trả lời được nhanh: AI đang khoẻ không? Task nào dùng model nào? Fallback ra sao? |
| 2 | 6 tab ngang + form cố định + bảng | Bảng bị bóp còn ~700px, bảng config 7 cột phải cuộn ngang; form chiếm chỗ kể cả khi không sửa |
| 3 | KPI 4 thẻ trùng số đếm của tab | Tốn ~120px chiều cao, thiếu Tác vụ/Prompt, không nói lên “sức khoẻ” |
| 4 | Sửa/xem không có ngữ cảnh | Không highlight dòng đang sửa, không có Cancel, chuyển tab có thể mất bản nháp mà không cảnh báo |
| 5 | Bảng thiếu search / filter / sort / phân trang | Dữ liệu dài (model, key, config) rất khó tìm; không lọc theo provider/task/trạng thái |
| 6 | Quan hệ thực thể không được hiển thị | Config nối Task + Provider + Model + Key + Prompt nhưng bảng chỉ in ID/code rời; không thấy fallback chain |
| 7 | Test rời rạc | Ô test nhanh nằm trên đầu bảng, kết quả là chuỗi text; không gắn với dòng/config đang test, không có lịch sử |
| 8 | Trường dữ liệu có nhưng không hiện | Key: `dailyLimit`, `monthlyLimit`, `lastTestStatus/Message/At`; Model: `contextWindow`, `supportsStreaming`; Prompt: `userPromptTemplate`; Config: `topK`, `stopSequences`, `responseFormat`, `fallbackOrder` |
| 9 | Drawer/feedback chưa chuẩn | Lỗi API hiện banner trên cùng; không có lỗi inline; không có toast gắn với hành động; nút “Mới” không phải Cancel |
| 10 | Rollout V3 tách rời | Là nghiệp vụ quan trọng nhưng nằm như một card phụ, checkbox/input thô, bảng p95 khó đọc |
| 11 | Responsive | < xl: form đẩy bảng xuống rất sâu; mobile: 6 tab cuộn ngang + bảng cuộn ngang + form dài |
| 12 | Không có URL state | Refresh luôn về “Cấu hình task”; không share được deep-link tới task/config cụ thể |

### Điểm cần giữ nguyên

- `getAiSystemConfig()`, 6 hàm `saveAi*`, `testAiTaskConfig()` và toàn bộ payload hiện tại.
- Các endpoint rollout `/api/assistant/admin/rollout`, `/metrics`, `/promotion-readiness` và logic readiness/kill switch.
- Route `/admin/ai-system`, quyền Admin, i18n namespace `admin.aiSystem`.
- Các ràng buộc nghiệp vụ đang có: model cho `vehicle_chatbot` phải enabled/chat/JSON; step model phải hỗ trợ tools; key auto theo priority; fallbackOrder.

---

## 2. Mục tiêu thiết kế

1. **Trả lời 3 câu hỏi trong 5 giây**: hệ thống có khoẻ không → task nào đang chạy gì → sửa ở đâu.
2. **Task-centric, không phải table-centric**: “Định tuyến” (task config) là màn hình chính; provider/model/key/prompt là tài nguyên phụ.
3. **Sửa có ngữ cảnh**: drawer thay cho form cố định; giữ nguyên bảng, có dirty guard, test ngay trong drawer.
4. **An toàn**: cảnh báo tác động trước khi tắt provider/key/config cuối cùng; lỗi inline; không mất bản nháp.
5. **Mật độ thông tin cao nhưng thoáng**: ưu tiên chữ, chip trạng thái, khoảng trắng; không lạm dụng gradient/glow.
6. **Nhất quán MoveVN**: token màu hiện có, Be Vietnam Pro, `ops-*`, dark mode, focus ring, reduced motion.

---

## 3. Ba hướng thiết kế

| Hướng | Mô tả | Ưu | Nhược | Công |
|-------|-------|----|-------|------|
| **A. Polish tối thiểu** | Giữ 6 tab; đưa form vào drawer; thêm search/filter/pagination; gộp KPI | Ít rủi ro, nhanh | Vẫn database-first; khó thấy fallback/health | ~2 ngày |
| **B. AI Control Center** ⭐ | Rail dọc 7 mục + Tổng quan + Định tuyến theo task + catalog bằng drawer + health strip | Đúng workflow, mở rộng tốt, giảm cuộn ngang | Cần chia component, nhiều việc hơn | ~5–8 ngày |
| **C. Pipeline board** | Sơ đồ task → primary/fallback; kéo thả thứ tự | Trực quan nhất | Khó CRUD, khó mobile, phụ thuộc backend cho reorder | ~8–12 ngày |

**Khuyến nghị: B**, triển khai theo pha. Có thể lấy một phần C (dải fallback trong “Định tuyến”) mà không cần kéo thả.

---

## 4. Bố cục đề xuất (desktop ≥ 1280px)

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  VẬN HÀNH AI                                                                  │
│  Hệ thống AI                                    [● Ổn định] [Test] [Tải lại] │
│  Cấu hình provider, model, prompt và cách chạy task.                         │
│  4 provider · 6 key (4 dùng được) · 12 model · 9 config (7 bật)   [Thêm mới] │
├───────────────┬──────────────────────────────────────────────────────────────┤
│  VẬN HÀNH     │  Định tuyến task                        8 config · 3 task      │
│  ▸ Tổng quan  │  Chọn model/key/prompt cho từng task…        [Tìm] [Lọc] [⋮] │
│  ▸ Định tuyến │ ┌──────────────────────────────────────────────────────────┐ │
│               │ │ vehicle_chatbot   chat   ● Bật     2 prompt   [Test task]│ │
│  TÀI NGUYÊN   │ │ ┌──────────────────────────────────────────────────────┐ │ │
│  ▸ Tác vụ  4  │ │ │ P1  openrouter / gpt-4o-mini   key: chính   ● Bật   │ │ │
│  ▸ Prompt 12  │ │ │     temp 0.2 · 4k tokens · 30s · prompt v3          │ │ │
│  ▸ Model  12  │ │ │     Test gần nhất: OK · 820ms · 2 phút trước  [Sửa] │ │ │
│  ▸ API key 6  │ │ └──────────────────────────────────────────────────────┘ │ │
│  ▸ Provider 4 │ │ ┌──────────────────────────────────────────────────────┐ │ │
│               │ │ │ F1  openrouter / gpt-4o   key: dự phòng    ● Bật    │ │ │
└───────────────┴─└──────────────────────────────────────────────────────┘─┘
```

### Vùng trang

| Vùng | Nội dung | Ghi chú |
|------|----------|---------|
| Header | Eyebrow, H1, 1 dòng mô tả, health pill, hành động | Giữ `OperationsHero` nhưng **1 hàng gọn**, bỏ 4 KPI card |
| Health strip | 4 chip số liệu + cảnh báo bấm được | Cao ~44px; thay cho 4 thẻ KPI |
| Rail trái | 7 mục, icon, count, chấm cảnh báo | ~220px; sticky; `aria-current` |
| Nội dung | Toolbar + nội dung từng mục | `min-w-0`, bảng full width |
| Drawer | Tạo/sửa entity | 560px, overlay; full-screen < 640px |

Bỏ `max-w-7xl` ở cấp trang? Giữ `max-w-wide` (1440px) để bảng có chỗ thở; nội dung vẫn canh giữa.

### Vì sao rail dọc thay cho tab ngang

- 7 mục có nhãn dài tiếng Việt; tab ngang sẽ cuộn và che mục.
- Rail chứa được count + cảnh báo (key thiếu, config tắt) mà tab không đủ chỗ.
- Rail tạo “không gian làm việc” ổn định; chuyển mục không nhảy chiều cao.
- Mobile: rail → thanh chip cuộn ngang, tự cuộn mục đang chọn vào giữa.

---

## 5. Thông tin & điều hướng

```
Tổng quan
  ├─ Sức khoẻ hệ thống (provider/key/config có vấn đề)
  ├─ Chatbot V3 (rollout + gate + p95)
  ├─ Đang chạy (task → primary config → fallback)
  └─ Thao tác nhanh (test, thêm key, tạo prompt)

Định tuyến (task configs)   ← màn hình mặc định
  ├─ Nhóm theo task (mặc định) hoặc bảng phẳng
  ├─ Primary + fallback chain
  └─ Drawer: Task · Model & Key · Tham số · Prompt · Nâng cao

Tài nguyên
  ├─ Tác vụ (tasks)
  ├─ Prompt (theo task, version)
  ├─ Model (theo provider, capability)
  ├─ API key (provider, limit, test gần nhất)
  └─ Nhà cung cấp (provider, key/model/config đang dùng)
```

Chuyển mục giữ nguyên dữ liệu đã tải (một `getAiSystemConfig` cho cả trang). Không gọi lại API khi đổi mục; chỉ gọi lại khi bấm “Tải lại” hoặc sau khi lưu entity liên quan.

---

## 6. Đặc tả từng màn hình

### 6.1. Tổng quan

```
┌ Sức khoẻ hệ thống ──────────────────────────────┐ ┌ Chatbot V3 ─────────────────┐
│ ● 4/4 provider bật        ● 4/6 key dùng được   │ │ ● Đang bật · 25%            │
│ ● 12 model bật            ● 7/9 config bật      │ │ Kill switch: Tắt            │
│                                                  │ │ Gate: ✓ offline  ✓ mẫu      │
│ ⚠ 2 key thiếu API key        [Xem key]           │ │ p95  8.2s / 15s  ▓▓▓▓▓░░░   │
│ ⚠ 1 task không có config bật [Xem định tuyến]    │ │       14s / 30s  ▓▓▓▓▓▓░░░  │
└──────────────────────────────────────────────────┘ │ [Lưu rollout]               │
┌ Đang chạy ───────────────────────────────────────┐ └─────────────────────────────┘
│ Task               Primary                    F  │
│ vehicle_chatbot    openrouter/gpt-4o-mini     2  │  ← bấm vào mở Định tuyến
│ query_parser       openai/gpt-4o-mini         1  │
└──────────────────────────────────────────────────┘
```

- **Sức khoẻ**: tính từ dữ liệu sẵn có (`isEnabled`, `isActive`, `hasKey`, `lastTestStatus`, config active theo task). Không cần API mới.
- **Chatbot V3**: thay checkbox/input thô bằng:
  - Switch “Bật V3”, slider % có số nhập kèm, kill switch dạng nút nguy hiểm có xác nhận.
  - Gate checklist: mỗi điều kiện một dòng ✓/✗ + lý do lấy từ `reason`.
  - p95: 3 thanh so với mốc 15s/30s/15s; số thực tế + trạng thái đạt/chưa đạt.
  - Nút “Lưu rollout” chỉ bật khi có thay đổi; toast xác nhận; lỗi giữ nguyên giá trị đã nhập và nói rõ “chưa xác nhận từ server”.
- **Đang chạy**: bảng 4 cột, mỗi dòng bấm được; task không có config active hiện cảnh báo amber.

### 6.2. Định tuyến (màn hình chính)

**Toolbar**
- Ô tìm: task code/name, provider, model, key, prompt.
- Lọc: Task · Provider · Trạng thái · “Có vấn đề” (key thiếu / lỗi test / không có config).
- Sắp xếp: Task A→Z · Priority tăng dần · Test gần nhất.
- Chuyển view: `Theo tác vụ` (mặc định) / `Bảng`.
- Nút chính: `+ Cấu hình task`.

**View theo tác vụ**
- Header nhóm: code, tên, type, trạng thái bật/tắt, số prompt active, số config active, nút `Test task`.
- Danh sách config sắp theo `priority` rồi `fallbackOrder`.
- Mỗi dòng config:
  - Rank: `P1`, `P2`… và nhãn `Đang dùng` cho config thắng; các dòng sau ghi `Fallback 1`, `Fallback 2`.
  - Provider / model; key (hoặc chip `Auto priority`).
  - Chip tham số: `temp 0.2`, `4k tokens`, `30s`, `JSON`; prompt `v3`.
  - Test gần nhất: `OK · 820ms · 2 phút trước` (hoặc `Chưa test`), nút `Test` ngay trên dòng.
  - Menu `⋮`: Sửa, Nhân bản, Tắt/Bật (nếu backend hỗ trợ), Xem prompt.
- Cảnh báo trong nhóm:
  - Task bật nhưng 0 config active → amber, CTA thêm.
  - Config trỏ tới key thiếu `hasKey` → rose, CTA sửa key.
  - Model không hỗ trợ JSON/tools trong khi task yêu cầu → amber, giải thích ngay cạnh model.
- Empty state toàn màn: minh hoạ nhẹ + “Tạo cấu hình đầu tiên” + link “Thêm provider/key” nếu chưa có tài nguyên.

**View bảng**
- Cột: Task · Ưu tiên · Provider/Model · Key · Tham số · Trạng thái · Test gần nhất · Hành động.
- Dòng primary có nền `primary-subtle` nhạt + badge; fallback dùng chữ muted.
- Bảng cuộn trong khung, header sticky; cột Task sticky ở mobile.

**Drawer tạo/sửa cấu hình** (560px)
```
┌ Sửa cấu hình task ─────────────────────── ✕ ┐
│ Task        [vehicle_chatbot        ▾]      │
│ Vai trò     [Primary / Fallback]            │
│ Provider    [openrouter             ▾]      │
│ Model       [gpt-4o-mini           ▾]      │
│ API key     [Auto theo priority    ▾]      │
│                                             │
│ ▸ Tham số sinh                              │
│   Temp 0.2 | Top P 1 | Top K — | Max 4096  │
│   Response JSON ▾ | Stop sequences …         │
│ ▸ Nâng cao                                  │
│   Priority 10 | Fallback 1 | Timeout 30s    │
│   ☑ Đang bật                                │
│                                             │
│ ⚠ Model này không hỗ trợ tools…            │
├─────────────────────────────────────────────┤
│ [Test cấu hình]        [Huỷ] [Lưu cấu hình]│
└─────────────────────────────────────────────┘
```
- Chọn Task trước sẽ lọc model/key/prompt phù hợp (giữ logic hiện tại).
- `stepModel` chỉ hiện với `vehicle_chatbot`; giải thích ngắn bằng popover.
- Test trong drawer dùng đúng `testAiTaskConfig` (kể cả fallback nếu đang sửa primary và có fallback).
- Nút Save disabled khi đang test/lưu, nhưng **không disabled chỉ vì thiếu field** — hiện lỗi inline khi bấm.
- Đóng drawer khi dirty → dialog “Bỏ thay đổi?”.

### 6.3. Prompt

- Bảng nhóm theo task: tên, version chips (`v3` active, `v2` cũ), số biến, ước lượng token, cập nhật, trạng thái.
- CTA “Tạo prompt”; mỗi dòng có “Sửa”, “Đặt làm active” (nếu backend cho phép qua `isActive`), “Nhân bản version”.
- Editor drawer rộng 720px (full-screen < 900px):
  - Tabs: `System prompt` · `User template` · `Output schema`.
  - Textarea monospace, đếm ký tự + ước lượng token (client-side, ghi rõ “ước lượng”).
  - Panel “Biến”: liệt kê `{{variable}}` phát hiện được + cảnh báo biến không có trong schema.
  - “Xem trước prompt” với giá trị mẫu; copy.
  - Lưu: chọn “Cập nhật bản hiện tại” hoặc “Lưu thành version mới” (map sang `version` + POST/PUT hiện có).
- Không thêm rich-text editor; giữ text thuần để an toàn prompt.

### 6.4. Tác vụ

- Bảng: code, tên, type, mô tả (clamp 2 dòng), số config, số prompt, trạng thái, hành động.
- Filter type/trạng thái; search.
- Drawer: code, tên, type (select chat/embedding/parser… theo dữ liệu hiện có, vẫn cho nhập tự do nếu chưa chốt enum), mô tả, bật/tắt.
- Khi tắt task còn config active: cảnh báo “AI sẽ ngừng xử lý task này”.

### 6.5. Model

- Bảng: provider, model code, tên hiển thị, type, context window, max output, capability chips (`JSON`, `Tools`, `Streaming`), số config đang dùng, trạng thái.
- Filter provider/type/capability; search.
- Drawer: provider, model code, tên, type, context window, max output, 3 switch capability có mô tả, bật/tắt.
- Cảnh báo khi tắt model đang được config active dùng; liệt kê task bị ảnh hưởng.

### 6.6. API key

- Banner nếu có key active nhưng `hasKey=false`.
- Bảng: provider, tên, key (chip `Có key`/`Thiếu key`), priority, hạn mức ngày/tháng, test gần nhất (`lastTestStatus`, thời gian tương đối, tooltip message), trạng thái.
- Drawer: provider, tên, API key (password + hiện/ẩn + dán; placeholder “Để trống nếu không đổi key”), priority, hạn mức ngày/tháng, bật/tắt.
- Ghi chú bảo mật ngắn: “Key không hiển thị lại sau khi lưu.”
- Nếu backend chưa có endpoint test key: chỉ hiển thị kết quả `lastTest*` sẵn có, không tạo nút giả.

### 6.7. Nhà cung cấp

- Card grid 2 cột (≥1280) / 1 cột:
  - Tên + code + trạng thái.
  - Base URL (rút gọn, tooltip đầy đủ).
  - `3 key · 2 dùng được`, `5 model`, `4 config đang dùng`.
  - Hành động: Sửa, `+ Key`, `+ Model`, menu.
- Provider chưa có key/model → card viền amber + CTA.
- Drawer tạo/sửa: code, tên, base URL, bật/tắt; kiểm tra URL hợp lệ inline.

---

## 7. Đặc tả thành phần dùng chung

| Thành phần | Quy cách |
|------------|----------|
| `AiSystemShell` | Header + health strip + rail + `<Outlet/>`; quản lý URL state và data context |
| `SectionHeader` | Icon tile 36px, title 16–18px, count chip, mô tả 13px; actions bên phải |
| `HealthChip` | Icon + số + nhãn + tone (brand/emerald/amber/rose); bấm để lọc/đi tới mục |
| `SearchFilterBar` | Search 320px, filter chips/dropdown, kết quả `n/m`; sticky trong section |
| `EntityDrawer` | Overlay + panel 560/720px; focus trap, Esc, restore focus, dirty guard; footer sticky |
| `StatusPill` | Chấm + chữ; xanh = bật, xám = tắt, amber = cảnh báo, rose = lỗi; không chỉ dùng màu |
| `CapabilityChip` | JSON / Tools / Streaming / Auto key; tooltip giải thích |
| `TaskConfigRow` | Rank + provider/model + key + param chips + last test + actions; hover/focus rõ |
| `TestResult` | Inline trong dòng/drawer: icon, `OK/FAIL`, latency, thời gian, message trong tooltip/popover |
| `EmptyState` | CTA theo ngữ cảnh; phân biệt “chưa có dữ liệu” và “không khớp filter” |
| `ConfirmDialog` | Cho tắt/xoá/kill switch; nêu rõ task/config bị ảnh hưởng |
| `Toast` | Dùng `toastStore` sẵn có; success/error gắn với hành động vừa làm |

### Token & style

- Nền `bg-surface-base`, card `bg-surface-card`, viền `border-ui-border`, bo 12–14px.
- Chữ chính `text-text-primary`, phụ `text-text-secondary`, meta `text-text-muted`.
- Brand `#9333ea` chỉ cho active/primary/rail; success emerald; cảnh báo amber; nguy hiểm/rose cho kill switch & lỗi.
- Bảng dùng `ops-data-table ops-data-table--compact`, số `tabular-nums`, header sticky.
- Code/key/prompt dùng `font-mono`; URL `break-all`.
- Focus ring 2px brand, offset 2px; mọi action icon có `aria-label`.
- Tôn trọng `prefers-reduced-motion`; drawer trượt 180ms.

### Trạng thái & phản hồi

- Loading lần đầu: skeleton cho health strip + rail count + bảng (không spinner toàn trang).
- Lỗi tải: card lỗi có “Thử lại”, giữ dữ liệu cũ nếu có.
- Lưu thành công: toast + cập nhật tại chỗ (optimistic nhẹ hoặc reload im lặng).
- Lỗi lưu: giữ nguyên drawer + lỗi inline/theo field, không đóng.
- Test: trạng thái `Đang test…` trên đúng dòng; kết quả thay thế “Test gần nhất”; không chặn thao tác khác.
- Dirty: chấm amber trên rail/section + cảnh báo khi rời drawer/mục.

---

## 8. Wireframe mobile (≤ 640px)

```
┌──────────────────────────────┐
│ ←  Hệ thống AI      [⋮]     │
│ ● Ổn định · 7/9 config bật  │
│ [Tìm cấu hình…]              │
│ (Tổng quan)(Định tuyến)(Tác vụ)→ scroll
│ ┌──────────────────────────┐ │
│ │ vehicle_chatbot   ● Bật  │ │
│ │ P1 openrouter/gpt-4o-mini│ │
│ │ temp .2 · 4k · 30s       │ │
│ │ OK 820ms · 2 phút trước  │ │
│ │            [Test] [Sửa]  │ │
│ ├──────────────────────────┤ │
│ │ F1 openrouter/gpt-4o     │ │
│ │ …                        │ │
│ └──────────────────────────┘ │
│ ┌──────────────────────────┐ │
│ │ query_parser      ● Bật  │ │
│ └──────────────────────────┘ │
│         [+ Cấu hình]         │  ← sticky/FAB tuỳ hệ thống
└──────────────────────────────┘
```

- Bảng → card list (mỗi dòng entity là một card 2–3 dòng).
- Filter mở bottom sheet; search full width.
- Drawer → full-screen, footer Save cố định, nút đóng rõ.
- Bảng catalog vẫn cuộn ngang trong khung, cột đầu sticky; không để cuộn ngang toàn trang.
- Touch target ≥ 44px; rail chip ≥ 40px.

---

## 9. URL state & deep link

- `?section=overview|routing|tasks|prompts|models|keys|providers`
- `?view=table|tasks` (riêng Định tuyến)
- `?task=vehicle_chatbot` (lọc/mở nhóm)
- `?drawer=config:12`, `?drawer=prompt:5`, … (mở drawer tương ứng)
- `?q=…` (giữ từ khoá tìm kiếm)
- Dùng `useSearchParams`; thay state không đẩy lịch sử cho mỗi lần gõ (replace), nhưng đổi section/drawer thì push để Back hoạt động.
- Refresh/Back khôi phục đúng màn hình; link từ audit log có thể trỏ thẳng tới entity.

---

## 10. Cấu trúc code đề xuất

```
src/features/aiSystem/
  AiSystemShell.tsx
  components/
    AiSystemHeader.tsx        // hero gọn + health pill + actions
    HealthStrip.tsx
    AiSectionRail.tsx
    SectionHeader.tsx
    SearchFilterBar.tsx
    EntityDrawer.tsx
    StatusPill.tsx
    CapabilityChip.tsx
    EmptyState.tsx
    TestResult.tsx
  sections/
    OverviewSection.tsx
    RoutingSection.tsx
    RoutingTaskGroup.tsx
    PromptsSection.tsx
    TasksSection.tsx
    ModelsSection.tsx
    KeysSection.tsx
    ProvidersSection.tsx
  drawers/
    TaskConfigDrawer.tsx
    PromptEditorDrawer.tsx
    TaskDrawer.tsx
    ModelDrawer.tsx
    KeyDrawer.tsx
    ProviderDrawer.tsx
  hooks/
    useAiSystemData.ts       // load, save, refresh, derived maps, counts, health
    useAiDrawerState.ts      // URL + dirty guard
  model/
    aiSystemSelectors.ts     // primary/fallback, used-by, validation, health
    aiSystemValidation.ts    // JSON/tools/key/task rules (client-side)
```

- `AdminAiSystemPage.tsx` chỉ còn `<AiSystemShell />` hoặc toàn bộ nội dung chuyển vào feature; route giữ nguyên.
- `AssistantRolloutPanel` tách thành `RolloutCard.tsx` trong `features/assistant`, nhận `variant="full" | "summary"`; giữ nguyên API và logic.
- Tái dùng: `Button`, `FormField`, `Input`, `EmptyState`, `SectionPanel`, `StatusBadge`, `toastStore`, `Modal` (cho confirm), `cn`.
- Không thêm thư viện mới (không cần state library; dùng context + useSearchParams).

### Luồng dữ liệu

```
getAiSystemConfig() ──► useAiSystemData (một lần)
                          ├─ maps: providerById, taskById, modelById, keyById, promptById
                          ├─ derived: counts, health, primaryByTask, fallbacksByTask, usedBy
                          └─ actions: saveProvider/Key/Model/Task/Prompt/Config + reload
                                        └─ toast + cập nhật state + refresh im lặng
```

- Không gọi API theo từng section. `saveAi*` trả entity; cập nhật state cục bộ rồi `load(false)` để đồng bộ.
- Test config: giữ kết quả trong state `Record<configId, TestResult>` để hiển thị “Test gần nhất” mà không cần API mới.

---

## 11. Kế hoạch triển khai

| Pha | Nội dung | Kết quả | Ước lượng |
|-----|----------|---------|-----------|
| **P1** | Shell + rail + URL state; health strip; catalog (provider/key/model/task/prompt) dạng bảng + drawer; search/filter; toast/inline error; bỏ form cố định & KPI card | Trang gọn, CRUD đầy đủ, bảng rộng | 2–3 ngày |
| **P2** | Định tuyến theo task; primary/fallback; test inline; impact warning; config drawer; empty/error state | Màn hình chính đúng workflow | 2–3 ngày |
| **P3** | Tổng quan (health, V3 rollout, đang chạy, quick actions); prompt editor preview/version; responsive + a11y polish | Bảng điều khiển hoàn chỉnh | 2 ngày |

Có thể ship P1+P2 trước, giữ tab “Cấu hình task” cũ tạm thời trong lúc chuyển.

### Rủi ro & cách giảm

| Rủi ro | Giảm thiểu |
|--------|------------|
| Mất hành vi hiện tại khi tách component | Giữ nguyên hàm service/payload; test thủ công từng entity; so sánh request trong Network |
| Chọn sai model/key do filter | Giữ logic lọc hiện tại ở `modelId`, `providerKeyId`, `promptTemplateId`; thêm cảnh báo thay vì chặn |
| Drawer dirty guard chặn nhầm | Chỉ cảnh báo khi thực sự khác giá trị ban đầu; cho “Lưu nháp” cục bộ nếu cần |
| Endpoint thiếu (delete/test key/usage) | Không tạo nút giả; dùng dữ liệu `lastTest*`/limit sẵn có; đề xuất backend ở pha sau |
| Bảng lớn gây lag | Dữ liệu hiện nhỏ; nếu tăng, thêm phân trang client 20–50 dòng; tránh render lại toàn bộ khi gõ search (debounce 200ms) |
| Mobile drawer che nội dung | Full-screen drawer + footer sticky; khóa scroll nền; trả focus |

---

## 12. Checklist nghiệm thu

- [ ] Tất cả 6 loại entity vẫn tạo/sửa đúng endpoint và payload như hiện tại.
- [ ] Config `vehicle_chatbot` vẫn lọc model/step model/key/prompt đúng ràng buộc.
- [ ] Test config và test fallback vẫn gọi đúng endpoint, hiển thị kết quả trên đúng dòng.
- [ ] Rollout V3: bật/tắt, %, kill switch, gate, p95, lỗi lưu hoạt động như cũ; không đổi API.
- [ ] Đổi section/drawer cập nhật URL; refresh/Back khôi phục đúng trạng thái.
- [ ] Không có cuộn ngang toàn trang ở 360px; bảng cuộn trong khung; drawer full-screen.
- [ ] Bàn phím: `/` focus search, Tab hợp lý, Esc đóng drawer/dialog, focus trả về nút mở.
- [ ] Trạng thái không chỉ dựa vào màu; contrast đạt; dark mode đủ tương phản.
- [ ] Có loading skeleton, empty state, lỗi tải + thử lại, lỗi lưu inline.
- [ ] Cảnh báo khi tắt provider/key/model/config đang được dùng.
- [ ] Dirty guard khi đóng drawer hoặc đổi mục.
- [ ] i18n: không hard-code chuỗi; đủ key vi/en; `i18n:check` pass.
- [ ] `tsc -b`, build và lint không phát sinh lỗi mới.

---

## 13. Việc không làm trong phạm vi này

- Không đổi schema/DB, không thêm endpoint, không đổi response.
- Không thêm chức năng xoá entity nếu backend chưa có.
- Không thay đổi logic chọn key auto/priority, fallback, admission, rollout.
- Không đổi route, guard quyền hay layout chung của admin.
- Không đụng trang `/admin/system-config` trong phạm vi tài liệu này.
