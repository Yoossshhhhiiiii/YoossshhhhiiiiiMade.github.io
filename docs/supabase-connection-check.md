# Supabase 自動連線檢查

此設定為現有專案 `nhunrezwvfwqqappdqij` 每天產生三次輕量資料庫請求。
所有宿舍共用同一專案，因此只需要一個排程。

## 執行方式

- GitHub Actions 在台灣時間 01:17、09:17、17:17 執行，時間可能延遲。
- 每次只對 `warehouse_connection_check()` 發出 GET 請求，成功時回傳 `true`。
- 函式不查詢任何表格，沒有輸入參數，以呼叫者權限執行。
- 使用網站已有的 publishable key；不保存登入帳號、密碼或管理員金鑰。
- 遇到暫時性網路錯誤最多嘗試三次；其他錯誤會讓工作明確失敗。
- 電腦關機不影響 GitHub 雲端執行。

## 安裝與查看

1. 在正式 Supabase SQL Editor 執行 `supabase/007-connection-check.sql` 一次。
   若同名函式已存在，安裝會中止，請先核對定義，勿直接覆蓋。
2. 將 workflow 放在 GitHub 預設分支的 `.github/workflows/`。
3. 到 GitHub → Actions → Supabase connection check 查看紀錄。
   安裝 workflow 的提交會觸發一次檢查，之後也可以按 Run workflow 手動測試。

## 限制與維護

Supabase 免費方案沒有永久免暫停保證，這是減少閒置暫停風險的措施。
若專案已暫停，請先到 Supabase Dashboard 恢復，排程不能自行恢復專案。

GitHub 公開倉庫連續 60 天沒有倉庫活動時，會自動停用定期工作；單靠
排程執行紀錄不能視為保證延續排程。收到 GitHub 停用通知時，請到 Actions
重新啟用，也建議每月查看最近的成功紀錄。

停用方式：在 Actions 的此工作選單中選擇 Disable workflow。
重新產生 publishable key 時，請一併更新 workflow 裡的公開金鑰。

官方規則：
- https://supabase.com/docs/guides/platform/free-project-pausing
- https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule
