# بسته بازبینی موتور حمل‌ونقل ترابار
وضعیت: سند طراحی قابل بازبینی — هنوز کد اجرایی یا انتشار روی سایت نیست.

## 1) نتیجه ممیزی پیش از پیاده‌سازی
- مخزن بررسی‌شده: `terrabr-poroje/Terraba-Arash2`، شاخه `main`، commit پایه `880a48fc9016d6964d032a90204102c5649540ef`.
- این مخزن React 19 / TanStack Start و API سمت سرور دارد و در کد، اتصال Cloudflare D1 دیده می‌شود.
- دیتابیس زنده‌ای که قبلاً ممیزی شده نیز D1 است؛ جدول‌های سفارش و اعضا موجودند، اما جدول اختصاصی حمل‌ونقل/راننده/مأموریت در آن ممیزی شناسایی نشد.
- نکته مسدودکننده: در ریشه مخزن، migration موجود Drizzle به شکل PostgreSQL/Supabase است، در حالی که مسیر اجرای فعلی برنامه از D1 استفاده می‌کند. بنابراین افزودن migration به زنجیره Drizzle بدون تعیین مرجع قطعی، خطر ایجاد schema دوگانه دارد.
- دو مخزن `Terraba-Arash` و `Terraba-Arash2` مستقل‌اند. هنوز با شواهد قطعی ثابت نشده کدام commit دقیقاً منبع Worker مستقر روی `terrabar.ir` است. این موضوع باید قبل از ادغام کد اجرایی با deployment metadata و build pipeline تطبیق داده شود.

## 2) محدوده محصول مورد تأیید
1. نقش رسمی `driver` با پروفایل، اطلاعات تماس، مدارک و وضعیت تأیید.
2. ثبت چند وسیله نقلیه برای هر راننده؛ ظرفیت وزنی و حجمی، نوع بدنه، نوع بار مجاز و وضعیت آماده‌به‌کار.
3. بازار مأموریت آزاد و تخصیص مأموریت از سوی مدیریت.
4. پیشنهاد کرایه از طرف راننده و توافق مستقیم راننده/مشتری؛ بدون کیف پول اجباری در فاز اول.
5. مأموریت چندفاکتوری با چند مبدأ (حتی حجره‌های مختلف میدان) و چند مقصد.
6. کنترل قطعی ظرفیت، وزن، حجم، محدودیت نوع بار و زمان؛ AI فقط پیشنهاددهنده است و مجاز به دور زدن قواعد نیست.
7. تأیید مستقل بارگیری و تحویل هر فاکتور، عکس/رسید، امضای تحویل یا کد یک‌بارمصرف و تاریخچه رویداد.
8. ارزیابی مجدد برنامه در صورت لغو، تأخیر، خرابی خودرو یا تغییر مقصد.

## 3) معماری داده پیشنهادی برای D1
تمام کلیدها TEXT و زمان‌ها ISO-8601 UTC ذخیره شوند. وزن بر حسب kg و حجم بر حسب m3 باشد.

- `driver_profiles`: member_id (PK/FK به members.id)، license_number، verification_status، availability_status، created_at، updated_at.
- `driver_vehicles`: id، driver_member_id، vehicle_type، plate_number، capacity_kg، capacity_m3، body_type، allowed_cargo_json، active، verified_at.
- `driver_documents`: id، driver_member_id، vehicle_id nullable، document_type، storage_key، review_status، expires_at، created_at.
- `transport_jobs`: id، public_code، created_by، status، dispatch_mode، vehicle_type_required، total_weight_kg، total_volume_m3، pickup_window_start، pickup_window_end، agreed_fare، fare_currency، assigned_driver_id، version، created_at، updated_at.
- `transport_job_orders`: id، job_id، order_id، pickup_location_json، delivery_location_json، weight_kg، volume_m3، package_count، sequence_pickup، sequence_delivery، status. برای هر order_id فقط یک اتصال فعال به مأموریت مجاز باشد.
- `transport_stops`: id، job_id، stop_type (pickup/delivery)، sequence_no، location_json، planned_at، arrived_at، departed_at، status.
- `transport_offers`: id، job_id، driver_member_id، proposed_fare، currency، note، status، created_at.
- `transport_events`: id، job_id، order_id nullable، actor_member_id، event_type، payload_json، created_at.
- `delivery_proofs`: id، job_id، order_id، proof_type، storage_key، receiver_name، confirmation_code_hash، confirmed_at.
- `transport_job_assignments`: id، job_id، driver_member_id، vehicle_id، accepted_at، released_at، status.
- `transport_notifications`: id، member_id، job_id، channel، status، payload_json، created_at.

ایندکس‌ها و قیود الزامی:
- index روی `transport_jobs(status, created_at)` و `transport_offers(job_id, status)`.
- unique فعال روی `transport_job_orders(order_id)` تا فاکتور هم‌زمان در دو مأموریت فعال نباشد؛ پیاده‌سازی باید با وضعیت‌های نهایی و لغو هماهنگ شود.
- کنترل پذیرش مأموریت با یک UPDATE شرطی اتمیک روی `status/version` و بررسی تعداد ردیف‌های تغییرکرده؛ نه الگوی read-then-write.
- پذیرش مأموریت و ثبت assignment در یک transaction/batch سازگار با D1 انجام شود.
- تمام تغییرات مهم با actor و event ثبت شوند.

## 4) API پیشنهادی
- `GET /api/transport/jobs` — فهرست بازار مأموریت‌ها با فیلتر شهر، نوع خودرو، ظرفیت و زمان.
- `POST /api/transport/driver/profile` — ثبت/ویرایش پروفایل راننده.
- `POST /api/transport/driver/vehicles` — ثبت وسیله نقلیه.
- `POST /api/transport/driver/documents` — ثبت مدرک؛ فایل فقط در storage مجاز و با دسترسی خصوصی.
- `POST /api/transport/jobs` — ایجاد مأموریت از سفارش‌های مجاز.
- `POST /api/transport/jobs/:id/offers` — پیشنهاد کرایه.
- `POST /api/transport/jobs/:id/accept` — پذیرش اتمیک مأموریت.
- `POST /api/transport/jobs/:id/agree-fare` — ثبت توافق کرایه با تأیید دو طرف.
- `POST /api/transport/jobs/:id/pickups/:orderId` — ثبت بارگیری همان فاکتور.
- `POST /api/transport/jobs/:id/deliveries/:orderId` — ثبت تحویل همان فاکتور و مدرک.
- `POST /api/transport/jobs/:id/events` — تأخیر، خرابی، لغو یا رخداد عملیاتی.
- `GET /api/transport/driver/summary` — داشبورد راننده.
- `GET /api/admin/transport/overview` — داشبورد مدیریت.

تمام مسیرها باید session فعلی `tb_session` را اعتبارسنجی کنند. نقش راننده از سمت سرور بررسی شود؛ هرگز به role ارسالی از مرورگر اعتماد نشود. عملیات مدیریت فقط برای admin/city_manager مجاز است. راننده فقط مأموریت‌ها و اسناد خودش را ببیند؛ مشتری فقط سفارش‌ها و تحویل‌های مرتبط با خودش را.

## 5) وضعیت‌ها و قواعد گردش کار
- مأموریت: draft → published → assigned → driver_accepted → negotiating → agreed → awaiting_pickup → loading → partially_loaded → loaded → in_transit → partially_delivered → delivered → completed.
- وضعیت‌های استثنا: cancelled، delayed، vehicle_issue، under_review.
- بارگیری و تحویل برای هر فاکتور مستقل است؛ وضعیت کلی مأموریت از وضعیت تمام اقلام مشتق می‌شود.
- مأموریت فقط وقتی completed می‌شود که تمام فاکتورها تحویل و تأیید شده باشند، یا برای اقلام باقیمانده تصمیم مدیریتی مستند ثبت شده باشد.
- کرایه و واحد پول باید صریح باشد؛ مبلغ توافق‌شده قابل تغییر بی‌ردپا نیست.

## 6) قواعد موتور تجمیع
1. ابتدا ظرفیت قابل استفاده خودرو محاسبه شود: ظرفیت اسمی منهای ضریب ایمنی/فضای اشغال‌شده طبق تنظیمات معتبر.
2. مجموع وزن و مجموع حجم جداگانه کنترل شوند؛ عبور از هرکدام یعنی رد ترکیب.
3. سازگاری کالاها، شرایط دما/تهویه، شکستنی/حساس بودن و نوع بدنه کنترل شود.
4. بازه زمانی آماده‌بودن بار و زمان تحویل مقصدها بررسی شود.
5. ترتیب توقف‌ها فقط با اطلاعات معتبر مسیر/زمان محاسبه شود؛ در نبود سرویس مسیریابی، سیستم صرفاً ترتیب دستی یا پیشنهادی ارائه دهد و زمان/مسافت ساختگی نسازد.
6. هر تغییر در اقلام مأموریت باید مجدداً همه کنترل‌ها را اجرا کند.

## 7) صفحات رابط کاربری
- `/transport`: معرفی سرویس و انتخاب «راننده هستم» / «درخواست حمل دارم».
- `/transport/driver`: وضعیت راننده، خودروها، مدارک و مأموریت‌های من.
- `/transport/market`: بازار مأموریت‌ها و پیشنهاد کرایه.
- `/transport/jobs/$jobId`: جزئیات مأموریت، توقف‌ها، فاکتورها، بارگیری و تحویل.
- `/admin/transport`: صف بررسی مدارک، تخصیص، استثناها و گزارش‌ها.
رابط کاملاً فارسی، RTL، موبایل‌محور و هماهنگ با طراحی فعلی باشد.

## 8) فازبندی و معیار تحویل
A. تطبیق مخزن و Worker مستقر + تثبیت مرجع D1 و migration strategy.
B. پیاده‌سازی schema و سرویس‌های سمت سرور + تست دسترسی و رقابت هم‌زمان.
C. پنل راننده، بازار مأموریت و پنل مدیریت.
D. اتصال به سفارش‌های فعلی و چرخه بارگیری/تحویل مستقل.
E. تست end-to-end در محیط آزمایشی با داده ساختگی؛ سپس ارائه URL پیش‌نمایش.
F. انتشار زنده فقط پس از تأیید صریح مالک.

سناریوهای پذیرش:
- دو راننده هم‌زمان برای یک مأموریت درخواست accept می‌فرستند؛ دقیقاً یکی موفق شود.
- دو مأموریت هم‌زمان یک فاکتور را attach می‌کنند؛ فقط یکی موفق شود.
- ترکیب بار بیش از ظرفیت وزنی یا حجمی رد شود.
- کالای ناسازگار در یک خودرو رد شود.
- بارگیری/تحویل یک فاکتور، وضعیت فاکتورهای دیگر را اشتباه تغییر ندهد.
- تحویل بدون مدرک/تأیید لازم کامل نشود.
- راننده نتواند داده یا مدارک راننده دیگر را بخواند یا تغییر دهد.
- تغییر مقصد/لغو یک فاکتور باعث محاسبه مجدد مأموریت شود.

## 9) خارج از محدوده انتشار اولیه
کیف پول، تسویه خودکار، قیمت‌گذاری قطعی AI، ردیابی GPS زنده بدون رضایت و زیرساخت، اتصال به سرویس نقشه/مسیریابی پولی بدون تأیید هزینه، و انتشار مستقیم روی دامنه اصلی.

## 10) تصمیم‌های لازم پیش از کدنویسی اجرایی
1. تأیید شود `Terraba-Arash2` واقعاً مخزن منبع نسخه مستقر است؛ این هنوز قطعی نشده.
2. migrationها برای D1 به‌عنوان منبع واقعی طراحی و جدا از migrationهای PostgreSQL/Supabase مدیریت شوند.
3. دسترسی/مجوز محیط آزمایشی و دامنه preview مشخص شود.
4. پس از این سه مورد، پیاده‌سازی end-to-end و لینک preview قابل بررسی ساخته شود.

**تعهد ایمنی:** این شاخه و این سند به سایت زنده، Worker، DNS، D1 زنده، حساب‌ها یا secrets دست نمی‌زند. هیچ migration یا deploy اجرا نشده است.
