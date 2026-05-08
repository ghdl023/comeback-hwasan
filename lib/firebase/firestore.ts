import type { BodyRecord, CalendarSettings, ExerciseMemo, Memo, Note, FeatureRequest, FeatureRequestStatus, BugReport, BugReportStatus, WorkoutTemplate, Goal } from "@/lib/types";
import {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit as firestoreLimit,
  Timestamp,
  writeBatch,
  type DocumentData,
} from "firebase/firestore";
import { db } from "./config";
import type { AppUser, Exercise, ExerciseSessionStats, ExerciseStats, LocalSet, SetFieldType, Workout, WorkoutSet } from "@/lib/types";
import { DEFAULT_SET_FIELDS } from "@/lib/types";

function serializeDoc<T>(id: string, data: DocumentData): T {
  const serialized: Record<string, unknown> = { id };
  for (const [key, value] of Object.entries(data)) {
    if (value instanceof Timestamp) {
      serialized[key] = value.toDate().toISOString();
    } else {
      serialized[key] = value;
    }
  }
  return serialized as T;
}

function normalizeAppUser(user: AppUser): AppUser {
  if (!user.role) user.role = "user";
  if (typeof user.is_active !== "boolean") user.is_active = true;
  if (!user.password_hash) user.password_hash = null;
  if (typeof user.must_change_password !== "boolean") user.must_change_password = true;
  return user;
}

export async function getUser(uid: string): Promise<AppUser | null> {
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists()) return null;
  return normalizeAppUser(serializeDoc<AppUser>(snap.id, snap.data()));
}

export async function getUserByEmail(email: string): Promise<AppUser | null> {
  const q = query(
    collection(db, "users"),
    where("email", "==", email),
    firestoreLimit(1)
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return normalizeAppUser(serializeDoc<AppUser>(snap.docs[0].id, snap.docs[0].data()));
}

export async function getAllUsers(): Promise<AppUser[]> {
  const q = query(collection(db, "users"), orderBy("created_at", "desc"));
  const snap = await getDocs(q);
  return snap.docs.map((d) => normalizeAppUser(serializeDoc<AppUser>(d.id, d.data())));
}

export async function updateUserActive(uid: string, is_active: boolean): Promise<void> {
  const ref = doc(db, "users", uid);
  await updateDoc(ref, { is_active });
}

export async function createUser(data: {
  email: string;
  password_hash: string;
  role: string;
  is_active: boolean;
}): Promise<AppUser> {
  const now = new Date().toISOString();
  const userData = {
    email: data.email,
    display_name: null,
    photo_url: null,
    role: data.role,
    is_active: data.is_active,
    password_hash: data.password_hash,
    must_change_password: true,
    created_at: now,
    last_login_at: "",
  };
  const docRef = await addDoc(collection(db, "users"), userData);
  await updateDoc(docRef, { uid: docRef.id });
  return normalizeAppUser({ ...userData, uid: docRef.id } as AppUser);
}

export async function updateUserPassword(uid: string, passwordHash: string): Promise<void> {
  const ref = doc(db, "users", uid);
  await updateDoc(ref, { password_hash: passwordHash, must_change_password: false });
}

export async function upsertUserOnLogin(userData: {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}): Promise<AppUser> {
  const ref = doc(db, "users", userData.uid);
  const snap = await getDoc(ref);
  const now = new Date().toISOString();

  if (snap.exists()) {
    await updateDoc(ref, { last_login_at: now });
    const updated = await getDoc(ref);
    return serializeDoc<AppUser>(updated.id, updated.data()!);
  }

  const newUser = {
    uid: userData.uid,
    email: userData.email || "",
    display_name: userData.displayName || null,
    photo_url: userData.photoURL || null,
    role: "user" as const,
    is_active: true,
    created_at: now,
    last_login_at: now,
  };
  await setDoc(ref, newUser);
  return { ...newUser } as AppUser;
}

export async function updateLastLoginAt(uid: string): Promise<void> {
  const ref = doc(db, "users", uid);
  await updateDoc(ref, { last_login_at: new Date().toISOString() });
}

export async function updateUserRole(uid: string, role: "user" | "super_admin"): Promise<void> {
  const ref = doc(db, "users", uid);
  await updateDoc(ref, { role });
}

function normalizeExercise(ex: Exercise): Exercise {
  return {
    ...ex,
    set_fields: (ex.set_fields && ex.set_fields.length > 0) ? ex.set_fields : [...DEFAULT_SET_FIELDS],
  };
}

function normalizeWorkoutSet(ws: WorkoutSet): WorkoutSet {
  return {
    ...ws,
    speed: ws.speed ?? null,
    duration_seconds: ws.duration_seconds ?? null,
    incline: ws.incline ?? null,
    rpe: ws.rpe ?? null,
  };
}

export async function getExercises(userId: string): Promise<Exercise[]> {
  const q = query(
    collection(db, "exercises"),
    where("user_id", "in", [userId, "system"])
  );
  const snap = await getDocs(q);
  const results = snap.docs.map((d) => normalizeExercise(serializeDoc<Exercise>(d.id, d.data())));
  results.sort((a, b) => a.name.localeCompare(b.name));
  return results;
}

export async function getExercisesByMuscleGroup(
  userId: string,
  muscleGroup: string
): Promise<Exercise[]> {
  const q = query(
    collection(db, "exercises"),
    where("user_id", "in", [userId, "system"]),
    where("muscle_group", "==", muscleGroup),
    where("parent_id", "==", null)
  );
  const snap = await getDocs(q);
  const results = snap.docs.map((d) => normalizeExercise(serializeDoc<Exercise>(d.id, d.data())));
  results.sort((a, b) => a.name.localeCompare(b.name));
  return results;
}

export async function getChildExercises(
  userId: string,
  parentId: string
): Promise<Exercise[]> {
  const q = query(
    collection(db, "exercises"),
    where("user_id", "in", [userId, "system"]),
    where("parent_id", "==", parentId)
  );
  const snap = await getDocs(q);
  const results = snap.docs.map((d) => normalizeExercise(serializeDoc<Exercise>(d.id, d.data())));
  results.sort((a, b) => a.name.localeCompare(b.name));
  return results;
}

// 커스텀 운동 전용: 사용자 본인 운동만 조회 (시스템 운동 제외)
export async function getCustomChildExercises(
  userId: string,
  parentId: string
): Promise<Exercise[]> {
  const q = query(
    collection(db, "exercises"),
    where("user_id", "==", userId),
    where("parent_id", "==", parentId)
  );
  const snap = await getDocs(q);
  const results = snap.docs.map((d) => normalizeExercise(serializeDoc<Exercise>(d.id, d.data())));
  results.sort((a, b) => a.name.localeCompare(b.name));
  return results;
}

export async function getExerciseCountsByMuscleGroup(
  userId: string
): Promise<Record<string, number>> {
  const q = query(
    collection(db, "exercises"),
    where("user_id", "in", [userId, "system"]),
    where("parent_id", "==", null)
  );
  const snap = await getDocs(q);
  const counts: Record<string, number> = {};
  snap.docs.forEach((d) => {
    const mg = d.data().muscle_group;
    if (mg) {
      counts[mg] = (counts[mg] || 0) + 1;
    }
  });
  return counts;
}

export async function getExercisesByCategory(
  userId: string,
  category: string
): Promise<Exercise[]> {
  if (category === "system") {
    const q = query(
      collection(db, "exercises"),
      where("user_id", "in", [userId, "system"]),
      where("parent_id", "==", null)
    );
    const snap = await getDocs(q);
    const results = snap.docs
      .map((d) => normalizeExercise(serializeDoc<Exercise>(d.id, d.data())))
      .filter((e) => !e.category || e.category === "system");
    results.sort((a, b) => a.name.localeCompare(b.name));
    return results;
  }
  if (category === "custom") {
    // 사용자의 커스텀 운동 전체 조회 (parent_id 조건 없음)
    const q = query(
      collection(db, "exercises"),
      where("user_id", "==", userId),
      where("category", "==", "custom")
    );
    const snap = await getDocs(q);
    const all = snap.docs.map((d) => normalizeExercise(serializeDoc<Exercise>(d.id, d.data())));

    const ownIds = new Set(all.map((e) => e.id));

    // 자식 개수 집계 (parent_id 기준)
    const childCounts: Record<string, number> = {};
    all.forEach((e) => {
      if (e.parent_id) {
        childCounts[e.parent_id] = (childCounts[e.parent_id] || 0) + 1;
      }
    });

    // 정상 커스텀 parent: parent_id == null이고, 자식이 1개 이상인 것만
    const properParents = all.filter(
      (e) => e.parent_id === null && (childCounts[e.id] || 0) > 0
    );

    // 고아 자식: parent_id가 사용자 커스텀 목록에 없는 경우 (시스템 운동이 parent인 경우)
    const orphanedChildren = all.filter(
      (e) => e.parent_id !== null && !ownIds.has(e.parent_id)
    );

    // 고아 자식들의 시스템 parent 운동 개별 조회
    const systemParentIds = [...new Set(orphanedChildren.map((e) => e.parent_id!))];
    const systemParents: Exercise[] = [];
    for (const pid of systemParentIds) {
      try {
        const pSnap = await getDoc(doc(db, "exercises", pid));
        if (pSnap.exists()) {
          systemParents.push(normalizeExercise(serializeDoc<Exercise>(pSnap.id, pSnap.data())));
        }
      } catch {
        // 시스템 parent 조회 실패 시 무시
      }
    }

    const results = [...properParents, ...systemParents];
    results.sort((a, b) => a.name.localeCompare(b.name));
    return results;
  }
  const q = query(
    collection(db, "exercises"),
    where("user_id", "in", [userId, "system"]),
    where("category", "==", category),
    where("parent_id", "==", null)
  );
  const snap = await getDocs(q);
  const results = snap.docs.map((d) => normalizeExercise(serializeDoc<Exercise>(d.id, d.data())));
  results.sort((a, b) => a.name.localeCompare(b.name));
  return results;
}

export async function getAllExercisesByCategory(
  userId: string,
  category: string
): Promise<Exercise[]> {
  if (category === "system") {
    const q = query(
      collection(db, "exercises"),
      where("user_id", "in", [userId, "system"]),
    );
    const snap = await getDocs(q);
    const results = snap.docs
      .map((d) => normalizeExercise(serializeDoc<Exercise>(d.id, d.data())))
      .filter((e) => !e.category || e.category === "system");
    results.sort((a, b) => a.name.localeCompare(b.name));
    return results;
  }
  const q = query(
    collection(db, "exercises"),
    where("user_id", "in", [userId, "system"]),
    where("category", "==", category)
  );
  const snap = await getDocs(q);
  const results = snap.docs.map((d) => normalizeExercise(serializeDoc<Exercise>(d.id, d.data())));
  results.sort((a, b) => a.name.localeCompare(b.name));
  return results;
}

export async function getExerciseCountsByCategory(
  userId: string
): Promise<Record<string, number>> {
  const q = query(
    collection(db, "exercises"),
    where("user_id", "in", [userId, "system"]),
    where("parent_id", "==", null)
  );
  const snap = await getDocs(q);
  const counts: Record<string, number> = {};
  snap.docs.forEach((d) => {
    const data = d.data();
    const cat = data.category;
    const normalizedCat = (!cat || cat === "system") ? "system" : cat;
    // custom은 해당 user의 것만 카운트 (system user_id 제외)
    if (normalizedCat === "custom" && data.user_id !== userId) return;
    counts[normalizedCat] = (counts[normalizedCat] || 0) + 1;
  });
  return counts;
}

// 커스텀 운동 추가 시 사용자 본인의 커스텀 parent만 검색 (시스템 운동 제외)
export async function findCustomParentByName(
  userId: string,
  name: string
): Promise<Exercise | null> {
  const q = query(
    collection(db, "exercises"),
    where("user_id", "==", userId),
    where("category", "==", "custom"),
    where("parent_id", "==", null)
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const matched = snap.docs.find((d) => d.data().name === name);
  if (!matched) return null;
  return normalizeExercise(serializeDoc<Exercise>(matched.id, matched.data()));
}

export async function findParentExerciseByName(
  userId: string,
  name: string,
  muscleGroup: string | null
): Promise<Exercise | null> {
  const q = query(
    collection(db, "exercises"),
    where("user_id", "in", [userId, "system"]),
    where("name", "==", name),
    where("parent_id", "==", null)
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  if (muscleGroup) {
    const matched = snap.docs.find((d) => d.data().muscle_group === muscleGroup);
    if (matched) return normalizeExercise(serializeDoc<Exercise>(matched.id, matched.data()));
    return null;
  }
  return normalizeExercise(serializeDoc<Exercise>(snap.docs[0].id, snap.docs[0].data()));
}

export async function addExercise(
  data: Omit<Exercise, "id" | "created_at">
): Promise<Exercise> {
  const now = new Date().toISOString();
  const setFields = data.set_fields && data.set_fields.length > 0 ? data.set_fields : [...DEFAULT_SET_FIELDS];
  const docRef = await addDoc(collection(db, "exercises"), {
    ...data,
    parent_id: data.parent_id ?? null,
    set_fields: setFields,
    created_at: now,
  });
  return { id: docRef.id, ...data, parent_id: data.parent_id ?? null, set_fields: setFields, created_at: now } as Exercise;
}

export async function updateExercise(
  id: string,
  data: Partial<Pick<Exercise, "name" | "category" | "muscle_group" | "set_fields">>
): Promise<Exercise> {
  const ref = doc(db, "exercises", id);
  await updateDoc(ref, data);
  const snap = await getDoc(ref);
  return normalizeExercise(serializeDoc<Exercise>(snap.id, snap.data()!));
}

export async function deleteExercise(id: string): Promise<void> {
  await deleteDoc(doc(db, "exercises", id));
}

function normalizeWorkout(w: Workout): Workout {
  if (!w.exercise_order) w.exercise_order = [];
  if (!w.template_id) w.template_id = null;
  if (!w.template_name) w.template_name = null;
  if (!w.template_color) w.template_color = null;
  if (w.is_rest_day === undefined || w.is_rest_day === null) w.is_rest_day = false;
  return w;
}

export async function getWorkouts(
  userId: string,
  limitCount?: number
): Promise<Workout[]> {
  let q = query(
    collection(db, "workouts"),
    where("user_id", "==", userId),
    orderBy("performed_at", "desc")
  );
  if (limitCount) {
    q = query(q, firestoreLimit(limitCount));
  }
  const snap = await getDocs(q);
  return snap.docs.map((d) => normalizeWorkout(serializeDoc<Workout>(d.id, d.data())));
}

export async function getWorkout(id: string, userId: string): Promise<Workout | null> {
  const snap = await getDoc(doc(db, "workouts", id));
  if (!snap.exists()) return null;
  const data = snap.data();
  if (data.user_id !== userId) return null;
  return normalizeWorkout(serializeDoc<Workout>(snap.id, data));
}

export async function addWorkout(
  data: Omit<Workout, "id" | "created_at">
): Promise<Workout> {
  const now = new Date().toISOString();
  const docRef = await addDoc(collection(db, "workouts"), {
    ...data,
    created_at: now,
  });
  return { id: docRef.id, ...data, created_at: now } as Workout;
}

export async function updateWorkoutExerciseOrder(
  workoutId: string,
  exerciseOrder: string[]
): Promise<void> {
  const ref = doc(db, "workouts", workoutId);
  await updateDoc(ref, { exercise_order: exerciseOrder });
}

export async function updateWorkoutFields(
  workoutId: string,
  data: Partial<Pick<Workout, "title" | "template_id" | "template_name" | "template_color" | "exercise_order" | "is_rest_day">>
): Promise<void> {
  const ref = doc(db, "workouts", workoutId);
  await updateDoc(ref, data);
}

export async function deleteExerciseSetsFromWorkouts(
  workoutIds: string[],
  exerciseId: string
): Promise<void> {
  if (workoutIds.length === 0) return;
  const batch = writeBatch(db);
  for (const wId of workoutIds) {
    const q = query(
      collection(db, "workout_sets"),
      where("workout_id", "==", wId),
      where("exercise_id", "==", exerciseId)
    );
    const snap = await getDocs(q);
    snap.docs.forEach((d) => batch.delete(d.ref));
  }
  await batch.commit();
}

export async function deleteWorkout(id: string): Promise<void> {
  const setsQ = query(
    collection(db, "workout_sets"),
    where("workout_id", "==", id)
  );
  const setsSnap = await getDocs(setsQ);
  const batch = writeBatch(db);
  setsSnap.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(doc(db, "workouts", id));
  await batch.commit();
}

export async function getWorkoutSets(workoutId: string): Promise<WorkoutSet[]> {
  const q = query(
    collection(db, "workout_sets"),
    where("workout_id", "==", workoutId),
    orderBy("set_number")
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => normalizeWorkoutSet(serializeDoc<WorkoutSet>(d.id, d.data())));
}

export async function getWorkoutSetsByUser(userId: string): Promise<WorkoutSet[]> {
  const workouts = await getWorkouts(userId);
  const workoutIds = workouts.map((w) => w.id);
  if (workoutIds.length === 0) return [];

  const allSets: WorkoutSet[] = [];
  const chunkSize = 30;
  for (let i = 0; i < workoutIds.length; i += chunkSize) {
    const chunk = workoutIds.slice(i, i + chunkSize);
    const q = query(
      collection(db, "workout_sets"),
      where("workout_id", "in", chunk)
    );
    const snap = await getDocs(q);
    snap.docs.forEach((d) =>
      allSets.push(normalizeWorkoutSet(serializeDoc<WorkoutSet>(d.id, d.data())))
    );
  }
  return allSets;
}

export async function getExerciseWorkoutsByYear(
  userId: string,
  exerciseId: string,
  year?: number
): Promise<{ workouts: Workout[]; sets: WorkoutSet[] }> {
  const targetYear = year || new Date().getFullYear();
  const yearStr = `${targetYear}-`;

  const workouts = await getWorkouts(userId);
  const filteredWorkouts = workouts.filter((w) => w.performed_at.startsWith(yearStr));

  if (filteredWorkouts.length === 0) {
    return { workouts: [], sets: [] };
  }

  const workoutIds = filteredWorkouts.map((w) => w.id);
  const allSets: WorkoutSet[] = [];
  const chunkSize = 30;

  for (let i = 0; i < workoutIds.length; i += chunkSize) {
    const chunk = workoutIds.slice(i, i + chunkSize);
    const q = query(
      collection(db, "workout_sets"),
      where("workout_id", "in", chunk)
    );
    const snap = await getDocs(q);
    snap.docs.forEach((d) => {
      const set = normalizeWorkoutSet(serializeDoc<WorkoutSet>(d.id, d.data()));
      if (set.exercise_id === exerciseId) {
        allSets.push(set);
      }
    });
  }

  return { workouts: filteredWorkouts, sets: allSets };
}

export async function updateWorkoutSet(
  id: string,
  data: Partial<Pick<WorkoutSet, "weight" | "reps" | "rest_seconds" | "speed" | "duration_seconds" | "incline" | "rpe" | "completed" | "set_number" | "weightUnit">>
): Promise<void> {
  const ref = doc(db, "workout_sets", id);
  await updateDoc(ref, data);
}

export async function deleteWorkoutSet(id: string): Promise<void> {
  await deleteDoc(doc(db, "workout_sets", id));
}

export async function addSingleWorkoutSet(
  data: Omit<WorkoutSet, "id" | "created_at">
): Promise<WorkoutSet> {
  const now = new Date().toISOString();
  const docRef = await addDoc(collection(db, "workout_sets"), {
    ...data,
    created_at: now,
  });
  return { id: docRef.id, ...data, created_at: now };
}

export async function addWorkoutSets(
  sets: Omit<WorkoutSet, "id" | "created_at">[]
): Promise<WorkoutSet[]> {
  const now = new Date().toISOString();
  const batch = writeBatch(db);
  const results: WorkoutSet[] = [];
  for (const s of sets) {
    const ref = doc(collection(db, "workout_sets"));
    batch.set(ref, { ...s, created_at: now });
    results.push({ ...s, id: ref.id, created_at: now } as WorkoutSet);
  }
  await batch.commit();
  return results;
}

function bodyRecordDocId(userId: string, date: string): string {
  return `${userId}_${date}`;
}

export async function getBodyRecord(userId: string, date: string): Promise<BodyRecord | null> {
  const docId = bodyRecordDocId(userId, date);
  const snap = await getDoc(doc(db, "body_records", docId));
  if (!snap.exists()) return null;
  return serializeDoc<BodyRecord>(snap.id, snap.data());
}

export async function saveBodyRecord(
  data: Omit<BodyRecord, "id" | "created_at">
): Promise<BodyRecord> {
  const docId = bodyRecordDocId(data.user_id, data.date);
  const ref = doc(db, "body_records", docId);
  const now = new Date().toISOString();
  await setDoc(
    ref,
    {
      ...data,
      created_at: now,
    },
    { merge: true }
  );
  return { id: docId, ...data, created_at: now };
}

export async function getLatestBodyRecord(userId: string): Promise<BodyRecord | null> {
  const q = query(
    collection(db, "body_records"),
    where("user_id", "==", userId)
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const records = snap.docs.map((d) => serializeDoc<BodyRecord>(d.id, d.data()));
  records.sort((a, b) => b.date.localeCompare(a.date));
  return records[0];
}

export async function getAllBodyRecords(userId: string): Promise<BodyRecord[]> {
  const q = query(
    collection(db, "body_records"),
    where("user_id", "==", userId)
  );
  const snap = await getDocs(q);
  const records = snap.docs.map((d) => serializeDoc<BodyRecord>(d.id, d.data()));
  records.sort((a, b) => a.date.localeCompare(b.date));
  return records;
}

export async function getBodyRecordsByMonth(
  userId: string,
  year: number,
  month: number
): Promise<BodyRecord[]> {
  const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const q = query(
    collection(db, "body_records"),
    where("user_id", "==", userId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => serializeDoc<BodyRecord>(d.id, d.data()))
    .filter((r) => r.date.startsWith(prefix));
}

export async function getMemos(userId: string, date: string): Promise<Memo[]> {
  const q = query(
    collection(db, "memos"),
    where("user_id", "==", userId),
    where("date", "==", date)
  );
  const snap = await getDocs(q);
  const memos = snap.docs.map((d) => serializeDoc<Memo>(d.id, d.data()));
  memos.sort((a, b) => b.created_at.localeCompare(a.created_at));
  return memos;
}

export async function addMemo(
  data: Omit<Memo, "id" | "created_at">
): Promise<Memo> {
  const now = new Date().toISOString();
  const docRef = await addDoc(collection(db, "memos"), {
    ...data,
    created_at: now,
  });
  return { id: docRef.id, ...data, created_at: now };
}

export async function updateMemo(
  id: string,
  data: { content: string; show_on_calendar: boolean }
): Promise<void> {
  const ref = doc(db, "memos", id);
  await updateDoc(ref, data);
}

export async function deleteMemo(id: string): Promise<void> {
  await deleteDoc(doc(db, "memos", id));
}

export async function getExerciseMemos(
  userId: string,
  exerciseId: string
): Promise<ExerciseMemo[]> {
  const q = query(
    collection(db, "exercise_memos"),
    where("user_id", "==", userId),
    where("exercise_id", "==", exerciseId)
  );
  const snap = await getDocs(q);
  const memos = snap.docs.map((d) => serializeDoc<ExerciseMemo>(d.id, d.data()));
  memos.sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
  return memos;
}

/** 여러 exercise_id에 해당하는 메모를 한꺼번에 조회 (최신순 정렬) */
export async function getExerciseMemosByExerciseIds(
  userId: string,
  exerciseIds: string[]
): Promise<ExerciseMemo[]> {
  if (exerciseIds.length === 0) return [];
  const BATCH = 30; // Firestore 'in' 최대 30
  const all: ExerciseMemo[] = [];
  for (let i = 0; i < exerciseIds.length; i += BATCH) {
    const batch = exerciseIds.slice(i, i + BATCH);
    const q = query(
      collection(db, "exercise_memos"),
      where("user_id", "==", userId),
      where("exercise_id", "in", batch)
    );
    const snap = await getDocs(q);
    snap.docs.forEach((d) => all.push(serializeDoc<ExerciseMemo>(d.id, d.data())));
  }
  all.sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
  return all;
}

export async function addExerciseMemo(
  data: Omit<ExerciseMemo, "id">
): Promise<ExerciseMemo> {
  const docRef = await addDoc(collection(db, "exercise_memos"), data);
  return { id: docRef.id, ...data };
}

export async function updateExerciseMemo(
  id: string,
  data: Partial<Pick<ExerciseMemo, "content" | "is_starred" | "bg_color">>
): Promise<void> {
  const ref = doc(db, "exercise_memos", id);
  await updateDoc(ref, { ...data, updated_at: new Date().toISOString() });
}

export async function deleteExerciseMemo(id: string): Promise<void> {
  await deleteDoc(doc(db, "exercise_memos", id));
}

export async function getMemosByUserMonth(
  userId: string,
  year: number,
  month: number
): Promise<Memo[]> {
  const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const q = query(
    collection(db, "memos"),
    where("user_id", "==", userId)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => serializeDoc<Memo>(d.id, d.data()))
    .filter((m) => m.date.startsWith(prefix) && m.show_on_calendar);
}

export const DEFAULT_CALENDAR_SETTINGS: CalendarSettings = {
  fontSize: 8,
  displayOrder: ["workout", "body", "memo"],
  showDuration: true,
  showBodyWeight: true,
  showBodySkeletalMuscle: true,
  showBodyFat: true,
  showMemo: true,
  showTotalSets: false,
  muscleGroupDisplayMode: "sets",
  showQuoteIcon: true,
  showQuoteAnimation: true,
  quoteIntervalSeconds: 30,
  quoteIconId: "cm01",
};

const VALID_DISPLAY_ITEMS = new Set<CalendarDisplayItem>(["workout", "body", "memo"]);

function normalizeDisplayOrder(order: unknown): CalendarDisplayItem[] {
  if (!Array.isArray(order)) return [...DEFAULT_CALENDAR_SETTINGS.displayOrder];
  const filtered = order.filter((item): item is CalendarDisplayItem => VALID_DISPLAY_ITEMS.has(item));
  const seen = new Set<CalendarDisplayItem>();
  const unique = filtered.filter((item) => {
    if (seen.has(item)) return false;
    seen.add(item);
    return true;
  });
  for (const item of DEFAULT_CALENDAR_SETTINGS.displayOrder) {
    if (!unique.includes(item)) unique.push(item);
  }
  return unique;
}

export async function getCalendarSettings(userId: string): Promise<CalendarSettings> {
  const ref = doc(db, "user_settings", userId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return { ...DEFAULT_CALENDAR_SETTINGS };
  const data = snap.data();
  const fontSize = typeof data.fontSize === "number" ? Math.min(10, Math.max(6, data.fontSize)) : DEFAULT_CALENDAR_SETTINGS.fontSize;
  const VALID_INTERVALS = [0, 30, 60, 300, 600];
  const rawInterval = typeof data.quoteIntervalSeconds === "number" ? data.quoteIntervalSeconds : DEFAULT_CALENDAR_SETTINGS.quoteIntervalSeconds;
  const quoteIntervalSeconds = VALID_INTERVALS.includes(rawInterval) ? rawInterval : DEFAULT_CALENDAR_SETTINGS.quoteIntervalSeconds;
  const quoteIconId = typeof data.quoteIconId === "string" && data.quoteIconId ? data.quoteIconId : DEFAULT_CALENDAR_SETTINGS.quoteIconId;
  const VALID_MG_MODES = ["sets", "exercises"];
  const muscleGroupDisplayMode = VALID_MG_MODES.includes(data.muscleGroupDisplayMode) ? data.muscleGroupDisplayMode : DEFAULT_CALENDAR_SETTINGS.muscleGroupDisplayMode;
  return {
    fontSize,
    displayOrder: normalizeDisplayOrder(data.displayOrder),
    showDuration: typeof data.showDuration === "boolean" ? data.showDuration : DEFAULT_CALENDAR_SETTINGS.showDuration,
    showBodyWeight: typeof data.showBodyWeight === "boolean" ? data.showBodyWeight : DEFAULT_CALENDAR_SETTINGS.showBodyWeight,
    showBodySkeletalMuscle: typeof data.showBodySkeletalMuscle === "boolean" ? data.showBodySkeletalMuscle : DEFAULT_CALENDAR_SETTINGS.showBodySkeletalMuscle,
    showBodyFat: typeof data.showBodyFat === "boolean" ? data.showBodyFat : DEFAULT_CALENDAR_SETTINGS.showBodyFat,
    showMemo: typeof data.showMemo === "boolean" ? data.showMemo : DEFAULT_CALENDAR_SETTINGS.showMemo,
    showTotalSets: typeof data.showTotalSets === "boolean" ? data.showTotalSets : DEFAULT_CALENDAR_SETTINGS.showTotalSets,
    muscleGroupDisplayMode: muscleGroupDisplayMode as CalendarSettings["muscleGroupDisplayMode"],
    showQuoteIcon: typeof data.showQuoteIcon === "boolean" ? data.showQuoteIcon : DEFAULT_CALENDAR_SETTINGS.showQuoteIcon,
    showQuoteAnimation: typeof data.showQuoteAnimation === "boolean" ? data.showQuoteAnimation : DEFAULT_CALENDAR_SETTINGS.showQuoteAnimation,
    quoteIntervalSeconds,
    quoteIconId,
  };
}

export async function saveCalendarSettings(userId: string, settings: CalendarSettings): Promise<void> {
  const ref = doc(db, "user_settings", userId);
  await setDoc(ref, settings, { merge: true });
}

export type WeightUnit = "kg" | "lb";

export async function getWeightUnit(userId: string): Promise<WeightUnit> {
  const ref = doc(db, "user_settings", userId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return "kg";
  const data = snap.data();
  return data.weightUnit === "lb" ? "lb" : "kg";
}

export async function saveWeightUnit(userId: string, unit: WeightUnit): Promise<void> {
  const ref = doc(db, "user_settings", userId);
  await setDoc(ref, { weightUnit: unit }, { merge: true });
}

export async function getNotes(userId: string): Promise<Note[]> {
  const q = query(
    collection(db, "notes"),
    where("user_id", "==", userId)
  );
  const snap = await getDocs(q);
  const notes = snap.docs.map((d) => serializeDoc<Note>(d.id, d.data()));
  notes.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  return notes;
}

export async function addNote(data: Omit<Note, "id">): Promise<Note> {
  const ref = await addDoc(collection(db, "notes"), data);
  return { id: ref.id, ...data };
}

export async function updateNote(noteId: string, data: Partial<Pick<Note, "title" | "content" | "is_starred" | "bg_color" | "updated_at">>): Promise<void> {
  const ref = doc(db, "notes", noteId);
  await setDoc(ref, data, { merge: true });
}

export async function deleteNote(noteId: string): Promise<void> {
  const ref = doc(db, "notes", noteId);
  await deleteDoc(ref);
}

export async function getFeatureRequests(userId?: string): Promise<FeatureRequest[]> {
  let q;
  if (userId) {
    q = query(collection(db, "features"), where("user_id", "==", userId), orderBy("created_at", "desc"));
  } else {
    q = query(collection(db, "features"), orderBy("created_at", "desc"));
  }
  const snap = await getDocs(q);
  return snap.docs.map((d) => serializeDoc<FeatureRequest>(d.id, d.data()));
}

export async function addFeatureRequest(data: { user_id: string; user_email: string; content: string }): Promise<FeatureRequest> {
  const now = new Date().toISOString();
  const docRef = await addDoc(collection(db, "features"), { ...data, status: "접수", created_at: now });
  return { id: docRef.id, ...data, status: "접수" as FeatureRequestStatus, created_at: now };
}

export async function updateFeatureRequestStatus(id: string, status: FeatureRequestStatus): Promise<void> {
  const ref = doc(db, "features", id);
  await updateDoc(ref, { status });
}

export async function getBugReports(userId?: string): Promise<BugReport[]> {
  let q;
  if (userId) {
    q = query(collection(db, "bugs"), where("user_id", "==", userId), orderBy("created_at", "desc"));
  } else {
    q = query(collection(db, "bugs"), orderBy("created_at", "desc"));
  }
  const snap = await getDocs(q);
  return snap.docs.map((d) => serializeDoc<BugReport>(d.id, d.data()));
}

export async function addBugReport(data: { user_id: string; user_email: string; content: string }): Promise<BugReport> {
  const now = new Date().toISOString();
  const docRef = await addDoc(collection(db, "bugs"), { ...data, status: "접수", created_at: now });
  return { id: docRef.id, ...data, status: "접수" as BugReportStatus, created_at: now };
}

export async function updateBugReportStatus(id: string, status: BugReportStatus): Promise<void> {
  const ref = doc(db, "bugs", id);
  await updateDoc(ref, { status });
}

export async function getWorkoutTemplates(userId: string): Promise<WorkoutTemplate[]> {
  const q = query(
    collection(db, "workout_templates"),
    where("user_id", "==", userId)
  );
  const snap = await getDocs(q);
  const results = snap.docs.map((d) => serializeDoc<WorkoutTemplate>(d.id, d.data()));
  results.sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
  return results;
}

export async function addWorkoutTemplate(
  data: Omit<WorkoutTemplate, "id" | "created_at" | "updated_at">
): Promise<WorkoutTemplate> {
  const now = new Date().toISOString();
  const docRef = await addDoc(collection(db, "workout_templates"), {
    ...data,
    created_at: now,
    updated_at: now,
  });
  return { id: docRef.id, ...data, created_at: now, updated_at: now };
}

export async function updateWorkoutTemplate(
  id: string,
  data: Partial<Omit<WorkoutTemplate, "id" | "created_at">>
): Promise<void> {
  const ref = doc(db, "workout_templates", id);
  await updateDoc(ref, { ...data, updated_at: new Date().toISOString() });
}

export async function deleteWorkoutTemplate(id: string): Promise<void> {
  await deleteDoc(doc(db, "workout_templates", id));
}

// ─── Exercise Stats ───────────────────────────────────────────────────────────

/** 운동별 통계 캐시 문서를 가져옴. exercise_stats/{userId}_{exerciseId} */
export async function getExerciseStats(
  userId: string,
  exerciseId: string
): Promise<ExerciseStats | null> {
  const ref = doc(db, "exercise_stats", `${userId}_${exerciseId}`);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;
  return snap.data() as ExerciseStats;
}

/**
 * 세트 변경 시 exercise_stats 문서를 갱신한다.
 * - best_* 필드는 감소하지 않고 최댓값만 유지
 * - recent_sessions 배열에 현재 날짜 세션을 upsert (최신순 최대 5개)
 */
export async function updateExerciseStats(
  userId: string,
  exerciseId: string,
  date: string,
  sets: LocalSet[],
  currentStats: ExerciseStats | null
): Promise<void> {
  // 무게/횟수가 있는 세트만 집계 대상
  const validSets = sets.filter(
    (s) => s.weight !== null && s.weight > 0 && s.reps !== null && s.reps > 0
  );
  if (validSets.length === 0) return;

  // 현재 세션 집계
  const sessionMaxWeightSet = validSets.reduce((max, s) =>
    (s.weight ?? 0) > (max.weight ?? 0) ? s : max
  );
  const sessionMaxWeight = sessionMaxWeightSet.weight ?? 0;
  const sessionMaxWeightReps = sessionMaxWeightSet.reps ?? 0;
  const sessionVolume = sets.reduce(
    (sum, s) => sum + (s.weight ?? 0) * (s.reps ?? 0),
    0
  );
  const sessionMax1RM = validSets.reduce((max, s) => {
    const w = s.weight!;
    const r = s.reps!;
    const est = r === 1 ? w : Math.round(w * (1 + r / 30) * 10) / 10;
    return est > max ? est : max;
  }, 0);

  // 역대 최고 갱신 (감소 금지)
  const prevBestWeight = currentStats?.best_weight ?? 0;
  const newBestWeight = Math.max(sessionMaxWeight, prevBestWeight);
  const newBestWeightReps =
    sessionMaxWeight > prevBestWeight
      ? sessionMaxWeightReps
      : currentStats?.best_weight_reps ?? 0;
  const newBest1RM = Math.max(sessionMax1RM, currentStats?.best_1rm ?? 0);
  const newBestVolume = Math.max(sessionVolume, currentStats?.best_volume ?? 0);

  // recent_sessions 갱신 (현재 날짜 upsert, 최대 5개 유지)
  const prevSessions = (currentStats?.recent_sessions ?? [])
    .filter((s) => s.date !== date)
    .slice(0, 4);
  const currentSession: ExerciseSessionStats = {
    date,
    max_weight: sessionMaxWeight,
    max_weight_reps: sessionMaxWeightReps,
    volume: sessionVolume,
    max_1rm: sessionMax1RM,
  };
  const recentSessions = [currentSession, ...prevSessions].sort((a, b) =>
    b.date.localeCompare(a.date)
  );

  await setDoc(
    doc(db, "exercise_stats", `${userId}_${exerciseId}`),
    {
      user_id: userId,
      exercise_id: exerciseId,
      best_weight: newBestWeight,
      best_weight_reps: newBestWeightReps,
      best_1rm: newBest1RM,
      best_volume: newBestVolume,
      recent_sessions: recentSessions,
      updated_at: new Date().toISOString(),
    },
    { merge: true }
  );
}

export async function unlinkWorkoutsByTemplateId(
  userId: string,
  templateId: string
): Promise<string[]> {
  const q = query(
    collection(db, "workouts"),
    where("user_id", "==", userId),
    where("template_id", "==", templateId)
  );
  const snap = await getDocs(q);
  if (snap.empty) return [];
  const batch = writeBatch(db);
  const updatedIds: string[] = [];
  snap.docs.forEach((d) => {
    batch.update(d.ref, {
      template_id: null,
      template_name: null,
      template_color: null,
    });
    updatedIds.push(d.id);
  });
  await batch.commit();
  return updatedIds;
}

// ── Goals ────────────────────────────────────────────────────────────────────

export async function getGoals(userId: string): Promise<Goal[]> {
  const q = query(
    collection(db, "goals"),
    where("user_id", "==", userId)
  );
  const snap = await getDocs(q);
  const goals = snap.docs.map((d) => serializeDoc<Goal>(d.id, d.data()));
  goals.sort((a, b) => b.created_at.localeCompare(a.created_at));
  return goals;
}

export async function addGoal(data: Omit<Goal, "id">): Promise<Goal> {
  const ref = await addDoc(collection(db, "goals"), data);
  return { id: ref.id, ...data };
}

export async function updateGoal(
  id: string,
  data: Partial<Omit<Goal, "id" | "user_id" | "created_at">>
): Promise<void> {
  await updateDoc(doc(db, "goals", id), data);
}

export async function deleteGoal(id: string): Promise<void> {
  await deleteDoc(doc(db, "goals", id));
}

/**
 * 특정 muscle_group의 운동이 수행된 날짜(YYYY-MM-DD) 배열 반환
 * start_date 이후만 포함
 * getWorkouts / getWorkoutSetsByUser / getExercises 와 동일한 방식으로 데이터 조회
 */
export async function getWorkoutDatesByMuscleGroup(
  userId: string,
  muscleGroup: string,
  startDate: string // YYYY-MM-DD
): Promise<string[]> {
  // 1. 사용자의 모든 workout 조회 (getWorkouts와 동일한 방식)
  const workoutSnap = await getDocs(
    query(collection(db, "workouts"), where("user_id", "==", userId), orderBy("performed_at", "desc"))
  );
  if (workoutSnap.empty) return [];

  const workouts = workoutSnap.docs
    .map((d) => normalizeWorkout(serializeDoc<Workout>(d.id, d.data())))
    .filter((w) => w.performed_at.slice(0, 10) >= startDate);

  if (workouts.length === 0) return [];

  // 2. workout_sets 조회 (getWorkoutSetsByUser와 동일한 방식)
  const workoutIds = workouts.map((w) => w.id);
  const allSets: WorkoutSet[] = [];
  const CHUNK = 30;
  for (let i = 0; i < workoutIds.length; i += CHUNK) {
    const chunk = workoutIds.slice(i, i + CHUNK);
    const setsSnap = await getDocs(
      query(collection(db, "workout_sets"), where("workout_id", "in", chunk))
    );
    setsSnap.docs.forEach((d) =>
      allSets.push(normalizeWorkoutSet(serializeDoc<WorkoutSet>(d.id, d.data())))
    );
  }
  if (allSets.length === 0) return [];

  // 3. exercises 조회 (getExercises와 동일한 방식)
  const exercisesSnap = await getDocs(
    query(collection(db, "exercises"), where("user_id", "in", [userId, "system"]))
  );
  const exerciseMap = new Map<string, Exercise>();
  exercisesSnap.docs.forEach((d) =>
    exerciseMap.set(d.id, normalizeExercise(serializeDoc<Exercise>(d.id, d.data())))
  );

  // 4. Dashboard의 dayInfoMap과 동일한 방식으로 muscle_group 확인
  const workoutDateMap = new Map(workouts.map((w) => [w.id, w.performed_at.slice(0, 10)]));
  const matchedDates = new Set<string>();

  allSets.forEach((s) => {
    const ex = exerciseMap.get(s.exercise_id);
    if (!ex) return;
    if (ex.muscle_group === muscleGroup) {
      const date = workoutDateMap.get(s.workout_id);
      if (date) matchedDates.add(date);
    }
  });

  return [...matchedDates].sort();
}
