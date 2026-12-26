import { escapeHtml, renderNumberedCode } from "../app.js?v=20261226";

const SYNTAX_GROUPS = [
  { id: "all", label: "Tất cả cú pháp" },
  { id: "basics", label: "Nền tảng & Vòng lặp" },
  { id: "dang1", label: "Dạng 1 · Tracing" },
  { id: "dang2", label: "Dạng 2 · Chuỗi/Dict" },
  { id: "dang3", label: "Dạng 3 · HOF/Iter" },
  { id: "dang4", label: "Dạng 4 · OOP" },
  { id: "dang5", label: "Dạng 5 · NumPy/Pandas" },
];

const SYNTAX_CARDS = [
  {
    id: "syn_mindset",
    group: "basics",
    badge: "TƯ DUY CỐT LÕI",
    title: "5 khuôn vòng lặp for đơn thuần giải 80% bài viết code",
    desc: "Không cần viết 1 dòng comprehension phức tạp. Mọi bài xử lý dữ liệu đều tách được thành các bước vòng lặp for + if/else rõ ràng:",
    code: `# 1. Tính tổng / đếm
tong = 0
dem = 0
for x in ds:
    tong = tong + x
    if x > 0:
        dem = dem + 1

# 2. Lọc phần tử thỏa điều kiện vào list MỚI
kq = []
for x in ds:
    if x >= 5:
        kq.append(x)

# 3. Tìm nhỏ nhất / lớn nhất (KHÔNG cần lambda!)
nho_nhat = ds[0]
for x in ds:
    if x < nho_nhat:
        nho_nhat = x`,
    trap: "Nhớ khởi tạo biến kết quả (tong = 0, kq = [], d = {}) TRƯỚC vòng lặp for, và return ở NGOÀI vòng lặp for!",
  },
  {
    id: "syn_4types",
    group: "basics",
    badge: "4 TÚI DỮ LIỆU",
    title: "List [], Tuple (), Set set(), Dict {} & Vòng lặp",
    desc: "Chọn đúng túi đựng trước khi viết vòng lặp; nhớ phân biệt set rỗng và dict rỗng:",
    code: `a = [10, 20, 30]         # list: sửa được, thêm bằng a.append(40)
t = (10, 20)             # tuple: khóa cứng không sửa; 1 phần tử: (5,)
s = set()                # set rỗng PHẢI viết set(); thêm bằng s.add(x)
d = {}                   # dict rỗng viết {}; gán bằng d[key] = value

for i in range(1, 5):    # 1, 2, 3, 4 (luôn dừng TRƯỚC 5!)
    print(i)

for idx, val in enumerate(a, start=1):
    print(idx, val)      # 1 10, 2 20, 3 30`,
    trap: "CẤM viết {} cho set rỗng ({} là dict rỗng). Hàm không có return hoặc gọi L.sort() trả về None.",
  },
  {
    id: "syn_tracing_rules",
    group: "dang1",
    badge: "DẠNG 1 · TRACING",
    title: "3 hành động bộ nhớ + LEGB + Copy khi trace code",
    desc: "Kẻ 2 cột nháp [Hộp RAM | Output], chạy từng dòng không đoán mò:",
    code: `# A. SỬA TẠI CHỖ (mọi biến trỏ chung đổi theo):
#    L.append(x), L.pop(), L.sort(), L[0]=x, a += [3], S.add(x), S.clear()

# B. TẠO HỘP MỚI (biến cũ KHÔNG đổi):
#    Q = P + [10], S.intersection(S2), sorted(L), a = a + [4]

# C. ĐỔI NHÃN CỤC BỘ (biến ngoài giữ nguyên):
def B(list2):
    list2.append(5)      # sửa hộp chung ở ngoài!
    list2 = []           # chỉ đổi nhãn list2 bên trong B

# D. Copy an toàn & LEGB:
import copy
b = copy.deepcopy(a)     # dùng cho list lồng [[1, 2], [3, 4]]
# Sửa biến hàm cha -> nonlocal x | sửa biến file -> global x`,
    trap: "Bẫy hay gài: [[0]*3]*2 chung 1 hàng (dùng for _ in range(rows)); tham số mặc định def f(x, box=[]): dùng chung mãi (sửa thành box=None).",
  },
  {
    id: "syn_str_split",
    group: "dang2",
    badge: "DẠNG 2 · CHUỖI → DICT",
    title: "Tách chuỗi & tạo Dictionary (key KHÔNG trùng — kiểu bài Kẹo)",
    desc: "Cứ tách từng dòng thành biến rõ ràng rồi ép int() hoặc float() ngay lập tức:",
    code: `D = {}
for s in lines:
    parts = s.split(',')       # đổi ',' hoặc ';' theo đúng đề
    ten = parts[0].strip()     # bỏ khoảng trắng thừa 2 đầu
    sl = int(parts[2])         # BẮT BUỘC ép int() hoặc float()!
    D[ten] = sl

# Tìm key có value nhỏ nhất bằng vòng lặp thuần (OnTap tr.18 Cách 1)
items = list(D.items())
best_k, best_v = items[0]
for k, v in items:
    if v < best_v:
        best_k = k
        best_v = v

# Tổng các value bằng vòng lặp
tong = 0
for v in D.values():
    tong = tong + v`,
    trap: "Quên ép int() khiến so sánh chuỗi '20' < '5' ra True! Nhớ dùng sorted(L) nếu muốn giữ list gốc (L.sort() trả None).",
  },
  {
    id: "syn_dict_dup",
    group: "dang2",
    badge: "DẠNG 2 · KEY TRÙNG",
    title: "Xử lý khi KEY bị trùng bằng if/else thuần (không cần setdefault/get)",
    desc: "Nếu đề có nhiều dòng trùng tên trạm/mặt hàng/từ vựng, dùng đúng mẫu if k not in D:",
    code: `# Mẫu A: Cộng dồn số lượng / Đếm từ
D = {}
for k, val in ds:
    if k not in D:
        D[k] = val       # lần đầu gặp -> khởi tạo
    else:
        D[k] = D[k] + val

# Mẫu B: Gom nhiều số vào list theo nhóm để tính trung bình
groups = {}
for tram, val in ds:
    if tram not in groups:
        groups[tram] = []
    groups[tram].append(val)

avg = {}
for tram, vals in groups.items():
    tong = 0.0
    for x in vals:
        tong = tong + x
    avg[tram] = round(tong / len(vals), 2)`,
    trap: "Nếu key bị trùng mà viết D[k] = val thì dữ liệu cũ sẽ bị ghi đè mất sạch!",
  },
  {
    id: "syn_hof_split",
    group: "dang3",
    badge: "DẠNG 3 · TÁCH HÀM",
    title: "Tách hàm def riêng thay cho lambda trong sorted / map / filter",
    desc: "Không cần nhồi lambda dài trên 1 dòng; tách hẳn 1 hàm def ngắn rồi truyền tên hàm (không có ngoặc) vào key:",
    code: `# Sắp xếp nhiều tiêu chí (pm25 giảm dần, temp tăng dần)
def lay_tieu_chi(s):
    return (-s['pm25'], s['temp'])   # dấu - đặt trước số = giảm dần

ordered = sorted(stations, key=lay_tieu_chi)
names = []
for s in ordered:
    names.append(s['name'])

# Khi đề yêu cầu map / filter:
def la_so_duong(x):
    return x > 0
def nhan_doi(x):
    return x * 2

loc = list(filter(la_so_duong, nums))   # BẮT BUỘC bọc list(...)!
kq = list(map(nhan_doi, loc))`,
    trap: "Ở Python 3, map() và filter() là Iterator chỉ duyệt được ĐÚNG 1 LẦN (lần 2 ra []) → bọc list(...) ngay.",
  },
  {
    id: "syn_closure_deco",
    group: "dang3",
    badge: "DẠNG 3 · CLOSURE & DECO",
    title: "Khung Closure (nonlocal) & Decorator 6 dòng (@wraps)",
    desc: "Hai khuôn cố định gần như không đổi dù đề đổi sang log, đo thời gian hay kiểm tra đầu vào:",
    code: `# 1. Closure giữ trạng thái
def create_counter(start=0, step=1):
    count = start
    def next_val():
        nonlocal count           # sửa biến hàm cha -> phải có nonlocal
        count = count + step
        return count
    return next_val              # KHÔNG có ngoặc ()!

# 2. Decorator 6 dòng chuẩn thi giấy
from functools import wraps
def my_deco(fn):
    @wraps(fn)                   # giữ nguyên __name__, __doc__
    def wrapper(*args, **kwargs):
        # <-- Việc làm TRƯỚC (vd: print(fn.__name__, args))
        res = fn(*args, **kwargs)
        # <-- Việc làm SAU
        return res               # BẮT BUỘC return res!
    return wrapper`,
    trap: "Quên return res làm hàm bị bọc luôn trả None. Tạo lambda trong vòng for phải khóa biến: lambda x, i=i: x + i.",
  },
  {
    id: "syn_iter_gen",
    group: "dang3",
    badge: "DẠNG 3 · ITER / YIELD",
    title: "Khung Custom Iterator (__next__) & Generator (yield)",
    desc: "Iterator là class 3 hàm (__init__, __iter__, __next__); Generator chỉ cần viết vòng for bình thường + yield:",
    code: `# 1. Custom Iterator
class SlidingWindow:
    def __init__(self, data, size):
        self.data = list(data)
        self.size = size
        self.index = 0
    def __iter__(self):
        return self
    def __next__(self):
        if self.index + self.size > len(self.data):
            raise StopIteration  # hết dữ liệu -> DỪNG!
        win = self.data[self.index : self.index + self.size]
        self.index = self.index + 1
        return win

# 2. Generator (viết vòng for thuần rồi yield từng phần tử)
def prime_numbers(limit):
    for n in range(2, limit + 1):
        la_nt = True
        for d in range(2, int(n ** 0.5) + 1):
            if n % d == 0:
                la_nt = False
                break
        if la_nt:
            yield n`,
    trap: "Iterator thiếu raise StopIteration hoặc quên tăng self.index sẽ treo vòng lặp vô tận! Nhớ any([])==False, all([])==True.",
  },
  {
    id: "syn_oop_inherit",
    group: "dang4",
    badge: "DẠNG 4 · CLASS & KẾ THỪA",
    title: "Khung 1 Class, super().__init__ & __str__",
    desc: "Mọi phương thức đều có self ở tham số đầu tiên; lớp Con ghi đè __init__ phải gọi super().__init__ ngay dòng 1:",
    code: `class Shape:
    def __init__(self, color, name):
        self.color = color
        self.name = name
    def __str__(self):
        return f"{self.name} ({self.color})"

class Rectangle(Shape):
    def __init__(self, color, name, width, height):
        super().__init__(color, name)   # KHÔNG truyền self!
        self.width = width
        self.height = height
    def findarea(self):
        return self.width * self.height
    def findperimeter(self):
        return 2 * (self.width + self.height)

class Square(Rectangle):
    def __init__(self, color, name, side):
        super().__init__(color, name, side, side)`,
    trap: "Cấm đặt items = [] ở cấp class (dùng chung mọi object). Đếm object phải viết TenLop.count += 1, không viết self.count += 1.",
  },
  {
    id: "syn_oop_phanso",
    group: "dang4",
    badge: "DẠNG 4 · TOÁN TỬ",
    title: "Khung PHANSO & Nạp chồng toán tử (+ - * / == <)",
    desc: "Chuẩn hóa dấu mẫu và rút gọn bằng math.gcd ngay trong __init__; các toán tử luôn trả về đối tượng MỚI:",
    code: `import math

class PHANSO:
    def __init__(self, tu=0, mau=1):
        if mau == 0:
            raise ValueError("Mau phai khac 0")
        if mau < 0:
            tu, mau = -tu, -mau
        g = math.gcd(abs(tu), mau)
        self.tu = tu // g               # dùng chia nguyên //
        self.mau = mau // g

    def __add__(self, other):           # __sub__ (-), __mul__ (*), __truediv__ (/)
        tu_moi = self.tu * other.mau + other.tu * self.mau
        mau_moi = self.mau * other.mau
        return PHANSO(tu_moi, mau_moi)  # LUÔN tạo & return object MỚI!

    def __eq__(self, other):
        return isinstance(other, PHANSO) and self.tu == other.tu and self.mau == other.mau
    def __lt__(self, other):
        return self.tu * other.mau < other.tu * self.mau
    def __str__(self):
        return f"{self.tu}/{self.mau}"`,
    trap: "Tuyệt đối KHÔNG sửa self.tu / self.mau bên trong __add__; dùng // chứ không dùng / khi rút gọn.",
  },
  {
    id: "syn_numpy",
    group: "dang5",
    badge: "DẠNG 5 · NUMPY & ẢNH",
    title: "NumPy cốt lõi: .copy(), axis=0/1, chuẩn hóa & ảnh uint8",
    desc: "Tách mỗi phép tính thành từng biến trung gian rõ ràng để khỏi nhầm chiều hoặc tràn số:",
    code: `import numpy as np

# 1. Cắt lát luôn .copy() vì slicing của NumPy là VIEW (chung bộ nhớ gốc!)
sub = A[1:4, 1:3].copy()
rev_cols = A[:, ::-1].copy()

# 2. axis=0 (gộp theo CỘT) · axis=1 (gộp theo HÀNG) · có NaN dùng nanmean
col_mean = np.nanmean(X, axis=0)
row_sum = np.nansum(X, axis=1)

# 3. Chuẩn hóa cột tránh chia 0
arr = np.asarray(X, dtype=float)
mu = arr.mean(axis=0)
std = arr.std(axis=0)
safe_std = np.where(std == 0, 1.0, std)
Z = (arr - mu) / safe_std

# 4. Tăng sáng ảnh uint8 an toàn (shape (H, W, C))
tmp = img.astype(np.int32) + int(delta)
tmp = np.clip(tmp, 0, 255)
bright = tmp.astype(np.uint8)`,
    trap: "Cộng trực tiếp trên uint8 làm 250 + 20 tràn về 14! Lát cắt NumPy quên .copy() sẽ làm hỏng mảng gốc.",
  },
  {
    id: "syn_pandas",
    group: "dang5",
    badge: "DẠNG 5 · PANDAS",
    title: "Pandas cốt lõi: lọc &, .loc/.iloc, SF Salaries & groupby",
    desc: "Tách từng điều kiện lọc ra biến riêng để luôn đủ ngoặc đơn, không bao giờ dính lỗi and/or:",
    code: `import pandas as pd

df = raw.copy()
df['pm25'] = pd.to_numeric(df['pm25'], errors='coerce')
df = df.drop_duplicates(subset=['station_id', 'timestamp'])

# Lọc nhiều điều kiện: tách biến dk1, dk2 rồi nối bằng & (hoặc |)
dk1 = (df['a'] > 0)
dk2 = (df['b'] < 5)
sub = df[dk1 & dk2].copy()

# Kiểm tra thiếu dùng .isna() (CẤM == np.nan)
n_miss = df['pm25'].isna().sum()
df['pm25'] = df['pm25'].fillna(df['pm25'].mean())

# Truy vấn SF Salaries & groupby
dong_max = df['TotalPayBenefits'].idxmax()
ten_max = df.loc[dong_max, 'EmployeeName']
summary = df.groupby('station_id', as_index=False).agg(
    n_rows=('pm25', 'size'),      # đếm CẢ NaN
    n_valid=('pm25', 'count'),    # BỎ QUA NaN
    mean_pm25=('pm25', 'mean'),
)`,
    trap: ".loc['r2':'r3'] lấy CẢ 'r3'; .iloc[1:3] BỎ vị trí 3. CẤM dùng and/or trong df[...] và CẤM == np.nan.",
  },
];

const ui = {
  group: "all",
  query: "",
};

export function renderSyntax(container, ctx) {
  const { navigate, showToast } = ctx;
  const q = ui.query.trim().toLowerCase();

  const filtered = SYNTAX_CARDS.filter((c) => {
    if (ui.group !== "all" && c.group !== ui.group) return false;
    if (!q) return true;
    return (
      c.title.toLowerCase().includes(q) ||
      c.desc.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q) ||
      c.trap.toLowerCase().includes(q)
    );
  });

  const groupBtns = SYNTAX_GROUPS.map(
    (g) =>
      `<button type="button" class="btn btn-sm ${ui.group === g.id ? "btn-primary" : "btn-secondary"} syn-grp-btn" data-grp="${g.id}">${escapeHtml(g.label)}</button>`
  ).join("");

  const cardsHtml = filtered.length
    ? filtered
        .map(
          (c) => `
      <div class="card syn-card">
        <div class="toolbar" style="justify-content:space-between; margin-bottom:6px;">
          <div>
            <span class="pill pill-accent">${escapeHtml(c.badge)}</span>
            <strong style="margin-left:6px; font-size:1rem;">${escapeHtml(c.title)}</strong>
          </div>
          <button type="button" class="btn btn-secondary btn-sm syn-copy-btn" data-cid="${escapeHtml(c.id)}">Copy code mẫu</button>
        </div>
        <p class="muted" style="margin:0 0 6px;">${escapeHtml(c.desc)}</p>
        ${renderNumberedCode(c.code)}
        <div class="syn-trap-note"><strong>Bẫy cần tránh:</strong> ${escapeHtml(c.trap)}</div>
      </div>
    `
        )
        .join("")
    : `<div class="card"><p class="muted" style="margin:0;">Không có thẻ cú pháp nào khớp từ khóa "${escapeHtml(ui.query)}".</p></div>`;

  container.innerHTML = `
    <div class="card">
      <div class="toolbar" style="justify-content:space-between; margin-bottom:8px;">
        <div>
          <h2 style="margin:0; font-size:1.15rem;">Bảng Cú Pháp Hay Dùng &amp; Tư Duy Vòng Lặp Cơ Bản</h2>
          <p class="muted" style="margin:4px 0 0;">Toàn bộ cú pháp cốt lõi để làm bài trên giấy theo cách đơn giản nhất (viết <code>for</code> + <code>if/else</code> + tách hàm <code>def</code>).</p>
        </div>
        <button type="button" id="syn-go-exam1" class="btn btn-success btn-sm">Thử ngay Đề Dự Đoán Cao Nhất →</button>
      </div>
      <div class="toolbar" style="margin-bottom:8px;">${groupBtns}</div>
      <div class="toolbar" style="margin:0;">
        <input type="text" id="syn-search" value="${escapeHtml(ui.query)}" placeholder="Tìm nhanh cú pháp (vd: split, sorted, nonlocal, PHANSO, groupby, uint8)..." style="flex:1; min-width:260px;" />
        ${ui.query ? `<button type="button" id="syn-clear-search" class="btn btn-secondary btn-sm">Xóa lọc</button>` : ""}
      </div>
    </div>
    ${cardsHtml}
  `;

  container.querySelectorAll(".syn-grp-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      ui.group = btn.dataset.grp;
      renderSyntax(container, ctx);
    });
  });

  const searchEl = document.getElementById("syn-search");
  if (searchEl) {
    searchEl.addEventListener("input", () => {
      ui.query = searchEl.value;
      const pos = searchEl.selectionStart;
      renderSyntax(container, ctx);
      const nextInput = document.getElementById("syn-search");
      if (nextInput) {
        nextInput.focus();
        if (typeof pos === "number") nextInput.setSelectionRange(pos, pos);
      }
    });
  }

  const clearBtn = document.getElementById("syn-clear-search");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      ui.query = "";
      renderSyntax(container, ctx);
    });
  }

  const goExamBtn = document.getElementById("syn-go-exam1");
  if (goExamBtn) {
    goExamBtn.addEventListener("click", () => {
      navigate("exam", { focusId: "exam_1" });
    });
  }

  container.querySelectorAll(".syn-copy-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const card = SYNTAX_CARDS.find((x) => x.id === btn.dataset.cid);
      if (!card) return;
      try {
        await navigator.clipboard.writeText(card.code);
        showToast("Đã copy đoạn code mẫu!");
      } catch (_) {
        showToast("Hãy bôi đen đoạn code trên để copy.");
      }
    });
  });
}
