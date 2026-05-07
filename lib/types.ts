import type { MutableRefObject } from "react";

export type UserRole = "user" | "super_admin";

export type FeatureRequestStatus = "접수" | "개선완료";
export type BugReportStatus = "접수" | "수정완료";

export interface FeatureRequest {
  id: string;
  user_id: string;
  user_email: string;
  content: string;
  status: FeatureRequestStatus;
  created_at: string;
}

export interface BugReport {
  id: string;
  user_id: string;
  user_email: string;
  content: string;
  status: BugReportStatus;
  created_at: string;
}

export interface AppUser {
  uid: string;
  email: string;
  display_name: string | null;
  photo_url: string | null;
  role: UserRole;
  is_active: boolean;
  password_hash: string | null;
  must_change_password: boolean;
  created_at: string;
  last_login_at: string;
}

export const DEFAULT_PASSWORD = "danbee12#";

export type SetFieldType = "weight" | "reps" | "rest_seconds" | "speed" | "duration_seconds" | "incline" | "rpe";

export const SET_FIELD_LABELS: Record<SetFieldType, string> = {
  weight: "무게 (kg)",
  reps: "횟수",
  rest_seconds: "휴식",
  speed: "속도 (km/h)",
  duration_seconds: "시간",
  incline: "경사 (%)",
  rpe: "RPE",
};

export const SET_FIELD_STEPS: Record<SetFieldType, number> = {
  weight: 5,
  reps: 1,
  rest_seconds: 30,
  speed: 0.5,
  duration_seconds: 30,
  incline: 1,
  rpe: 0.5,
};

export const DEFAULT_SET_FIELDS: SetFieldType[] = ["weight", "reps", "rest_seconds"];
export const SYSTEM_SET_FIELDS: SetFieldType[] = ["weight", "reps", "rest_seconds", "rpe"];

export interface Exercise {
  id: string;
  user_id: string;
  name: string;
  category: string;
  muscle_group: string | null;
  parent_id: string | null;
  set_fields: SetFieldType[];
  created_at: string;
}

export interface Workout {
  id: string;
  user_id: string;
  title: string;
  performed_at: string;
  duration_minutes: number | null;
  notes: string | null;
  exercise_order: string[];
  template_id: string | null;
  template_name: string | null;
  template_color: string | null;
  is_rest_day: boolean;
  created_at: string;
}

export interface WorkoutSet {
  id: string;
  workout_id: string;
  exercise_id: string;
  set_number: number;
  reps: number | null;
  weight: number | null;
  rest_seconds: number | null;
  speed: number | null;
  duration_seconds: number | null;
  incline: number | null;
  rpe: number | null;
  completed: boolean;
  weightUnit?: "kg" | "lb";
  created_at: string;
}

export interface WorkoutWithSets extends Workout {
  workout_sets: (WorkoutSet & { exercise?: Exercise })[];
}

export interface BodyRecord {
  id: string;
  user_id: string;
  date: string;
  weight: number | null;
  skeletal_muscle: number | null;
  body_fat: number | null;
  created_at: string;
}

export interface Memo {
  id: string;
  user_id: string;
  date: string;
  content: string;
  show_on_calendar: boolean;
  created_at: string;
}

export const MEMO_BG_COLORS = [
  { key: "default", label: "기본", value: "" },
  { key: "yellow", label: "노랑", value: "#fef9c3" },
  { key: "green", label: "초록", value: "#dcfce7" },
  { key: "blue", label: "파랑", value: "#dbeafe" },
  { key: "pink", label: "분홍", value: "#fce7f3" },
  { key: "orange", label: "주황", value: "#ffedd5" },
  { key: "purple", label: "보라", value: "#ede9fe" },
] as const;

export type MemoBgColorKey = (typeof MEMO_BG_COLORS)[number]["key"];

export interface ExerciseMemo {
  id: string;
  user_id: string;
  exercise_id: string;
  content: string;
  is_starred: boolean;
  bg_color: MemoBgColorKey;
  created_at: string;
  updated_at: string;
}

export interface Note {
  id: string;
  user_id: string;
  title: string;
  content: string;
  is_starred: boolean;
  bg_color: MemoBgColorKey;
  created_at: string;
  updated_at: string;
}

export const MUSCLE_GROUPS = [
  "neck",
  "traps",
  "shoulders",
  "chest",
  "back",
  "triceps",
  "biceps",
  "forearms",
  "abs",
  "lower_back",
  "glutes",
  "legs",
  "calves",
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export const MUSCLE_GROUP_LABELS: Record<MuscleGroup, string> = {
  neck: "목",
  traps: "승모근",
  shoulders: "어깨",
  chest: "가슴",
  back: "등",
  triceps: "삼두",
  biceps: "이두",
  forearms: "전완",
  abs: "복부",
  lower_back: "허리",
  glutes: "엉덩이",
  legs: "하체",
  calves: "종아리",
};

export const MUSCLE_GROUP_ICONS: Record<MuscleGroup, string> = {
  neck: "/images/목.png",
  traps: "/images/승모근.png",
  shoulders: "/images/어깨.png",
  chest: "/images/가슴.png",
  back: "/images/등.png",
  triceps: "/images/삼두.png",
  biceps: "/images/이두.png",
  forearms: "/images/전완.png",
  abs: "/images/복부.png",
  lower_back: "/images/허리.png",
  glutes: "/images/엉덩이.png",
  legs: "/images/하체.png",
  calves: "/images/종아리.png",
};


export const EXERCISE_CATEGORIES = [
  "system",
  "custom",
  "cardio",
  "fullbody",
  "stretching",
] as const;

export type ExerciseCategory = (typeof EXERCISE_CATEGORIES)[number];

export const EXERCISE_CATEGORY_LABELS: Record<ExerciseCategory, string> = {
  system: "시스템",
  custom: "커스텀",
  cardio: "유산소",
  fullbody: "전신",
  stretching: "스트레칭",
};

export function getCategoryLabel(category: string | null | undefined): string {
  if (!category || category === "system") return EXERCISE_CATEGORY_LABELS.system;
  return EXERCISE_CATEGORY_LABELS[category as ExerciseCategory] || category;
}

export const TEMPLATE_COLORS = [
  "#3B82F6",
  "#8B5CF6",
  "#EC4899",
  "#EF4444",
  "#F97316",
  "#F59E0B",
  "#10B981",
  "#14B8A6",
  "#06B6D4",
  "#6366F1",
  "#A855F7",
  "#D946EF",
] as const;

export interface TemplateSet {
  exercise_id: string;
  set_number: number;
  weight: number | null;
  reps: number | null;
  rest_seconds: number | null;
  speed: number | null;
  duration_seconds: number | null;
  incline: number | null;
  rpe: number | null;
}

export interface WorkoutTemplate {
  id: string;
  user_id: string;
  name: string;
  color: string;
  exercises: {
    exercise_id: string;
    order: number;
    sets: TemplateSet[];
  }[];
  created_at: string;
  updated_at: string;
}

export type CalendarDisplayItem = "workout" | "body" | "memo";

export type MuscleGroupDisplayMode = "sets" | "exercises";

export interface CalendarSettings {
  fontSize: number;
  displayOrder: CalendarDisplayItem[];
  showDuration: boolean;
  showBodyWeight: boolean;
  showBodySkeletalMuscle: boolean;
  showBodyFat: boolean;
  showMemo: boolean;
  showTotalSets: boolean;
  muscleGroupDisplayMode: MuscleGroupDisplayMode;
  showQuoteIcon: boolean;
  showQuoteAnimation: boolean;
  quoteIntervalSeconds: number;
  quoteIconId: string;
}

export const QUOTE_ICON_OPTIONS = [
  { id: "cm01", src: "/images/icon/cm/cm01.png" },
  { id: "cm02", src: "/images/icon/cm/cm02.png" },
  { id: "cm03", src: "/images/icon/cm/cm03.png" },
  { id: "cm04", src: "/images/icon/cm/cm04.png" },
  { id: "cm05", src: "/images/icon/cm/cm05.jpeg" },
  { id: "cm06", src: "/images/icon/cm/cm06.png" },
  { id: "cm07", src: "/images/icon/cm/cm07.png" },
  { id: "cm08", src: "/images/icon/cm/cm08.png" },
  { id: "cm09", src: "/images/icon/cm/cm09.png" },
  { id: "cm10", src: "/images/icon/cm/cm10.png" },
  { id: "cm11", src: "/images/icon/cm/cm11.jpg" },
  { id: "cm12", src: "/images/icon/cm/cm12.jpeg" },
  { id: "cm13", src: "/images/icon/cm/cm13.png" },
] as const;

export function getQuoteIconSrc(iconId: string): string {
  const found = QUOTE_ICON_OPTIONS.find((o) => o.id === iconId);
  return found ? found.src : "/images/청명.png";
}

// ─── Exercise Stats (캐시 문서) ───────────────────────────────────────────────

export interface ExerciseSessionStats {
  date: string;
  max_weight: number;
  max_weight_reps: number;
  volume: number;
  max_1rm: number;
}

export interface ExerciseStats {
  user_id: string;
  exercise_id: string;
  best_weight: number;
  best_weight_reps: number;
  best_1rm: number;
  best_volume: number;
  /** 최근 세션 요약 (최신순, 최대 5개) */
  recent_sessions: ExerciseSessionStats[];
  updated_at: string;
}

// ─── Set Editor ──────────────────────────────────────────────────────────────

export interface DayExerciseInfo {
  exerciseId: string;
  name: string;
}

export interface LocalSet {
  id: string;
  set_number: number;
  weight: number | null;
  reps: number | null;
  rest_seconds: number | null;
  speed: number | null;
  duration_seconds: number | null;
  incline: number | null;
  rpe: number | null;
  completed: boolean;
  weightUnit: "kg" | "lb";
  workout_id: string;
  exercise_id: string;
  isNew?: boolean;
}

export interface SetEditorProps {
  exerciseId: string;
  exercise: Exercise | undefined;
  sets: WorkoutSet[];
  date: string;
  workoutId: string;
  userId: string;
  onClose: () => void;
  onSetsChanged: (updatedSets: WorkoutSet[]) => void;
  dayExercises?: DayExerciseInfo[];
  onSwitchExercise?: (exerciseId: string) => void;
}

export interface ExistingDayExercise {
  exercise: Exercise;
  completed: boolean;
}

export type ViewLevel =
  | "muscle_groups"
  | "exercises"
  | "sub_exercises"
  | "add_custom"
  | "edit_custom";

export interface NavigationState {
  level: ViewLevel;
  muscleGroup?: MuscleGroup;
  category?: ExerciseCategory;
  parentExercise?: Exercise;
  editExercise?: Exercise;
}

export interface ExerciseSelectorProps {
  open: boolean;
  onClose: () => void;
  onSelect: (exercises: Exercise[]) => void;
  onAddExercise?: () => void;
  initialSelected?: Exercise[];
  existingDayExercises?: ExistingDayExercise[];
  onBackRef?: MutableRefObject<(() => boolean) | null>;
}

export const ALL_SET_FIELDS: SetFieldType[] = [
  "weight",
  "reps",
  "rest_seconds",
  "speed",
  "duration_seconds",
  "incline",
  "rpe",
];

export interface TemplateExercise {
  exercise_id: string;
  order: number;
  sets: LocalTemplateSet[];
}

export interface LocalTemplateSet {
  localId: string;
  set_number: number;
  weight: number | null;
  reps: number | null;
  rest_seconds: number | null;
  speed: number | null;
  duration_seconds: number | null;
  incline: number | null;
  rpe: number | null;
}

export interface TemplateCreateProps {
  userId: string;
  exercises: Exercise[];
  currentSets: { exercise_id: string; sets: TemplateSet[] }[];
  onClose: () => void;
  onCreated: (template: WorkoutTemplate) => void;
  onDelete?: (templateId: string) => void;
  editTemplate?: WorkoutTemplate | null;
}

let _localIdCounter = 0;
export function genLocalId() {
  return `tset_${++_localIdCounter}_${Date.now()}`;
}

export type GoalCategory = "free" | "workout";

export const GOAL_BG_COLORS = [
  { key: "violet",  value: "#ede9fe", text: "#7c3aed" },
  { key: "orange",  value: "#ffedd5", text: "#c2410c" },
  { key: "pink",    value: "#fce7f3", text: "#be185d" },
  { key: "blue",    value: "#dbeafe", text: "#1d4ed8" },
  { key: "green",   value: "#dcfce7", text: "#15803d" },
  { key: "yellow",  value: "#fef9c3", text: "#a16207" },
  { key: "gray",    value: "#f1f5f9", text: "#475569" },
] as const;

export type GoalBgColorKey = (typeof GOAL_BG_COLORS)[number]["key"];

export interface Goal {
  id: string;
  user_id: string;
  title: string;
  content: string;
  emoji: string;
  category: GoalCategory;
  muscle_group: string | null;
  start_date: string; // YYYY-MM-DD
  bg_color: GoalBgColorKey;
  created_at: string;
  updated_at: string;
}
