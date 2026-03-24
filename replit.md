# 화산귀환 (comback-hwasan) - 운동 기록 트래커

## Overview
Next.js 15 (App Router) + TypeScript web app for personal fitness/weight workout tracking.
Uses Firebase (Firestore + Firebase Auth) as the backend. No custom server — frontend-only deployment.
App name: comback-hwasan (화산귀환). Plum blossom (매화) logo theme.
Primary target: mobile devices (mobile-first responsive design with bottom tab navigation).

## Tech Stack
- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS + shadcn/ui components
- **Backend**: Firebase (Firestore for data, Firebase Auth for authentication)
- **Auth**: 임시 이메일 로그인 (Firestore users 테이블 기반) — 구글 OAuth 복구 시 전환 예정
- **Deployment Target**: Vercel (frontend-only)

## Project Structure
```
app/                    - Next.js pages (App Router)
  layout.tsx            - Root layout
  page.tsx              - Root redirect to /login
  login/page.tsx        - Login page (Google OAuth)
  dashboard/            - Dashboard (vertical calendar + expandable detail panel at bottom)
  workouts/             - Workout CRUD (list/create/detail)
    date/[date]/page.tsx - Date-based workout detail (standalone, kept for direct link)
    new/page.tsx        - New workout with exercise selector (redirects back to dashboard)
  notes/                - Global notes (list/create/edit - date-independent)
  exercises/            - Exercise library management
components/             - React components
  auth-provider.tsx     - Firebase Auth context provider (Google popup)
  auth-guard.tsx        - Client-side route protection
  client-providers.tsx  - Client-side providers wrapper (hydration fix)
  app-shell.tsx         - Shared layout wrapper with hamburger header and side panel
  side-panel.tsx        - Slide-out side navigation panel (user info, menu, logout)
  navbar.tsx            - (deprecated, kept for reference)
  exercise-selector.tsx - Full-screen exercise selection (muscle group → exercise → sub-exercise)
  template-create.tsx  - Template creation screen (운동 + 세트 묶음 템플릿)
  plum-blossom.tsx      - Plum blossom SVG logo
  theme-provider.tsx    - Dark mode provider
  ui/                   - shadcn/ui base components
lib/
  firebase/config.ts    - Firebase app/auth/db initialization
  firebase/firestore.ts - Firestore CRUD functions
  types.ts              - TypeScript types, muscle groups, exercise categories
  utils.ts              - Utility functions (cn)
middleware.ts           - Next.js middleware (passthrough — auth is client-side)
```

## Firestore Collections
- `users` - User profiles (uid, email, display_name, photo_url, role, is_active, created_at, last_login_at)
  - `role`: `"user"` (default) or `"super_admin"`; super_admin can access /exercises, /users pages
  - `is_active`: boolean (default true); inactive users are blocked from login and auto-login
- `exercises` - Exercise library (user_id, name, category, muscle_group, parent_id, created_at)
  - `category` values: `system`(시스템), `custom`(커스텀), `cardio`(유산소), `fullbody`(전신), `stretching`(스트레칭)
  - Supports hierarchical 3-depth structure: 대분류(muscle_group) → 중분류(parent, parent_id=null) → 상세운동(child, parent_id=parentDoc.id)
  - `user_id: "system"` for system-wide exercises visible to all users
  - `user_id: <uid>` for user-created custom exercises
  - All exercise queries fetch both system + user exercises via `where("user_id", "in", [userId, "system"])`
  - `set_fields` array defines per-exercise set configuration fields: `weight`, `reps`, `rest_seconds`, `speed`, `duration_seconds`, `incline`, `rpe` (defaults to `["weight", "reps", "rest_seconds"]`; system exercises default to `["weight", "reps", "rest_seconds", "rpe"]`)
- `workouts` - Workout sessions (user_id, title, performed_at, duration_minutes, notes, exercise_order, template_id, template_name, template_color, is_rest_day, created_at)
  - Template linking: `template_id`/`template_name`/`template_color` track which template a workout is based on (nullable)
  - Rest day: `is_rest_day` (boolean) marks the day as a rest day; workout data is preserved but "운동 추가" is disabled; calendar cell shows rest.png background when rest day has workout data
- `workout_sets` - Sets within workouts (workout_id, exercise_id, set_number, reps, weight, rest_seconds, speed, duration_seconds, incline, rpe, completed, created_at)
- `workout_templates` - Workout templates (user_id, name, color, exercises[{exercise_id, order, sets[]}], created_at, updated_at)
- `body_records` - Daily body measurements (user_id, date, weight, skeletal_muscle, body_fat, created_at)
  - Doc ID: `{user_id}_{date}` for deterministic upsert (no duplicates)
- `memos` - Daily memos (user_id, date, content, show_on_calendar, created_at)
- `notes` - Global notes (user_id, title, content, created_at, updated_at) — date-independent free-form notes
- `user_settings` - Per-user calendar settings (Doc ID: `{user_id}`, fields: fontSize, displayOrder, showDuration, showBodyWeight, showBodySkeletalMuscle, showBodyFat, showMemo, showTotalSets, muscleGroupDisplayMode, showQuoteIcon, quoteIntervalSeconds, quoteIconId)
- `exercise_memos` - Per-exercise memos (user_id, exercise_id, content, created_at, updated_at)

## Muscle Groups (13)
목, 승모근, 어깨, 가슴, 등, 삼두, 이두, 전완, 복부, 허리, 엉덩이, 하체, 종아리

## Exercise Selector Flow
1. Full-screen overlay with fixed header (back, search, add) and fixed footer (selected exercises)
2. Body shows 13 muscle groups with exercise counts
3. Click muscle group → shows exercises for that group (parent_id=null)
4. Click exercise → shows sub-exercises (parent_id=exercise.id)
5. Select sub-exercise → adds to footer selection list
6. Confirm → returns selected exercises to workout form

## Environment Variables
- `NEXT_PUBLIC_FIREBASE_API_KEY` - Firebase API key
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` - Firebase auth domain
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID` - Firebase project ID
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` - Firebase storage bucket
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` - Firebase messaging sender ID
- `NEXT_PUBLIC_FIREBASE_APP_ID` - Firebase app ID

## Firebase Console Setup Required
1. Enable Google sign-in provider in Firebase Auth
2. Add Replit/Vercel domains to authorized domains in Firebase Auth
3. Create Firestore database and set security rules (per-user access: `request.auth.uid == resource.data.user_id`)
4. Create composite indexes for Firestore queries as needed

## Development Notes
- Workflow: `next dev -p 5000 -H 0.0.0.0`
- Route protection is **client-side only** via `AuthGuard` component
- `.npmrc` has `legacy-peer-deps=true` to resolve framer-motion ↔ React 19 peer dependency conflict
- Hydration mismatch warning in dev is a Replit iframe proxy artifact (harmless in production)
- `getWorkoutSetsByUser()` fetches sets in chunks of 30 (Firestore `in` query limit)
- All UI text is in Korean (한국어)
- Navigation via `AppShell` (hamburger header) + `SidePanel` (slide-out drawer)
- Safe area insets handled for iOS notch devices
- Rest timer: global context (`RestTimerProvider` in `rest-timer-context.tsx`) persists timer across views; `FloatingTimer` shows circular progress button when away from set editor; clicking navigates back to the exercise
- Floating quote (청명): `FloatingQuote` component in `client-providers.tsx` shows `public/images/청명.png` as floating button on all screens; clicking shows random quote from `public/data/quotes.json` in animated modal; auto-dismisses after 5s or on close
- User management: super admin can view all users and toggle active/inactive status via `/users` page; shows last login date per user; user registration popup (email, password, role fixed to 일반사용자, active toggle); inactive users blocked at login and auto-login
- Calendar swipe: 3-panel carousel (prev/current/next month) with smooth touch swipe; adjacent months pre-fetched for seamless transitions with race condition protection
- Calendar cells: show muscle group tags (color-coded), 신체 indicator, memo preview text for each day with data; display order and font size configurable via settings modal
- Calendar settings modal (⚙ button): font size slider (6-10px), display order drag-and-drop (운동/신체/메모), workout duration toggle; persisted per user in Firestore `user_settings` collection; changes apply immediately, debounced save (500ms)
- Monthly data (memos, body records) fetched via single-field Firestore queries (user_id only) + client-side date prefix filtering to avoid composite index requirement
- Dashboard detail panel: expandable bottom panel with 3 tabs (운동 목록, 신체정보, 메모)
  - Expands to full screen height (hides AppShell header), collapses with fast 0.2s animation
  - Header: toggle icon (up/down), date (bold) + "N번째 기록", today/routine buttons — same in both states
  - 운동 목록 tab: exercise list grouped by exercise with set details; template features via MoreVertical dropdown:
    - Without template: "템플릿으로 생성" (create template from current exercises) and "템플릿 불러오기" (load from saved templates)
    - With template linked: "템플릿 수정" (edit the linked template), "새 템플릿으로 복사" (copy current exercises as new template), "템플릿 해제" (unlink template but keep exercises)
    - Template selector popup shows all user templates with color + name; selecting replaces all exercises for that day
    - Linked template shown on calendar cells with template color background and name
  - 신체정보 tab: 체중/골격근량/체지방 inputs with explicit [저장] button
  - 메모 tab: memo list with [추가] button → full-screen memo add view (textarea, 캘린더에서보기 checkbox, 추가 button)
