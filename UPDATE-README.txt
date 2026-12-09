BLUFORCE update 7 — Pro verification screens match the design
=============================================================
1. Unzip into your bluforce folder, choose Replace.
2. DELETE these old files (they were replaced/renamed):
   apps/mobile/app/pro/documents.tsx
   apps/mobile/app/pro/(tabs)/index.tsx      (now (tabs)/home.tsx)
3. Restart the mobile app with a clean cache:
   cd apps/mobile
   npx expo start -c