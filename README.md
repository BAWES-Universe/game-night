# ليلة الألعاب — Game Night

Arabic party game for two phones: صراحة أو تحدي (with a 3D bottle) and ولا كلمة.

Sessions sync live through Supabase (table `rooms`: code → shared state jsonb, with a version guard).

## Setup on a phone

1. Open the page.
2. Tap **ربط اللحظي (سبيس-بيس)** and paste the project URL plus the publishable (anon) key. It is kept in that phone's localStorage only.
3. The QR on the session card carries the same config in the link hash (`#k=...`), so the second phone connects by scanning it — no typing.

The publishable key is the public one; never put a service-role key in the page.
