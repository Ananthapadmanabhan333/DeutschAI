# DeutschAI mobile

Expo (SDK 58) React Native app with Expo Router. Android is the launch platform; iOS follows (PRD M15).

The app currently has one screen: a developer status screen that reports configuration problems and checks the API's `/health/ready` endpoint. No learner features exist yet.

## Run

```bash
cp .env.example .env.local      # then set EXPO_PUBLIC_API_URL (10.0.2.2 for the Android emulator)
pnpm start                      # from apps/mobile, or `pnpm dev:mobile` from the repository root
```

Press `a` to open the Android emulator. Expo Go works if it supports SDK 58; otherwise create a development build with EAS (`eas build --profile development`), which is also needed once native modules outside Expo Go are added.

## Checks

| Task                              | Command                          |
| --------------------------------- | -------------------------------- |
| Lint                              | `pnpm lint`                      |
| Types                             | `pnpm typecheck`                 |
| Tests (Jest, jest-expo)           | `pnpm test`                      |
| Full Android bundle               | `pnpm export:android`            |
| Dependency versions match the SDK | `pnpm exec expo install --check` |

## Notes

- `src/lib/secure-storage.ts` keeps the Supabase session in the Android Keystore / iOS Keychain, split into chunks because SecureStore values should stay under about 2 KB.
- Tests live in `tests/`, not `src/app/`, because Expo Router treats every file in `src/app/` as a route.
