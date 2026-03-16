import { initializeApp, getApps } from "firebase/app";
import { getFirestore, collection, addDoc, getDocs, query, where } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
const db = getFirestore(app);

type SetFieldType = "weight" | "reps" | "rest_seconds" | "speed" | "duration_seconds" | "incline";

const FIELD_MAP: Record<string, SetFieldType> = {
  "횟수": "reps",
  "시간": "duration_seconds",
  "속도": "speed",
  "경사": "incline",
};

interface CardioEntry {
  parentName: string;
  children: { name: string; setFields: SetFieldType[] }[];
}

const exercises: CardioEntry[] = [
  {
    parentName: "줄넘기",
    children: [
      { name: "줄넘기: 횟수", setFields: ["reps"] },
      { name: "줄넘기: 시간", setFields: ["duration_seconds"] },
    ],
  },
  {
    parentName: "런닝",
    children: [
      { name: "런닝: 머신", setFields: ["speed", "duration_seconds", "incline"] },
    ],
  },
  {
    parentName: "걷기",
    children: [
      { name: "걷기: 걷기", setFields: ["duration_seconds"] },
    ],
  },
  {
    parentName: "사이클",
    children: [
      { name: "사이클: 머신", setFields: ["duration_seconds"] },
    ],
  },
  {
    parentName: "스테퍼",
    children: [
      { name: "스테퍼: 횟수", setFields: ["reps"] },
      { name: "스테퍼: 시간", setFields: ["duration_seconds"] },
    ],
  },
  {
    parentName: "스텝밀(천국의계단)",
    children: [
      { name: "스텝밀(천국의계단): 머신", setFields: ["speed", "duration_seconds"] },
    ],
  },
  {
    parentName: "마운틴 클라이머",
    children: [
      { name: "마운틴 클라이머: 시간", setFields: ["duration_seconds"] },
      { name: "마운틴 클라이머: 횟수", setFields: ["reps"] },
    ],
  },
  {
    parentName: "스쿠버 다이빙",
    children: [
      { name: "스쿠버 다이빙: 시간", setFields: ["duration_seconds"] },
    ],
  },
  {
    parentName: "등산",
    children: [
      { name: "등산: 시간", setFields: ["duration_seconds"] },
    ],
  },
  {
    parentName: "수영",
    children: [
      { name: "수영: 시간", setFields: ["duration_seconds"] },
    ],
  },
  {
    parentName: "골프",
    children: [
      { name: "골프: 시간", setFields: ["duration_seconds"] },
    ],
  },
];

async function main() {
  console.log("Seeding cardio exercises...\n");

  const allSnap = await getDocs(query(
    collection(db, "exercises"),
    where("user_id", "==", "system"),
    where("category", "==", "cardio")
  ));

  const existingParentMap = new Map<string, string>();
  const existingChildNames = new Set<string>();

  allSnap.docs.forEach((d) => {
    const data = d.data();
    if (!data.parent_id) {
      existingParentMap.set(data.name, d.id);
    } else {
      existingChildNames.add(`${data.name}::${data.parent_id}`);
    }
  });

  let parentCount = 0;
  let childCount = 0;
  let skipCount = 0;
  const now = new Date().toISOString();

  for (const ex of exercises) {
    let parentId: string;

    if (existingParentMap.has(ex.parentName)) {
      parentId = existingParentMap.get(ex.parentName)!;
      console.log(`  [skip parent] ${ex.parentName}`);
      skipCount++;
    } else {
      const parentRef = await addDoc(collection(db, "exercises"), {
        user_id: "system",
        name: ex.parentName,
        category: "cardio",
        muscle_group: null,
        parent_id: null,
        set_fields: ["duration_seconds"],
        created_at: now,
      });
      parentId = parentRef.id;
      existingParentMap.set(ex.parentName, parentId);
      parentCount++;
      console.log(`  [+parent] ${ex.parentName} => ${parentId}`);
    }

    for (const child of ex.children) {
      const childKey = `${child.name}::${parentId}`;
      if (existingChildNames.has(childKey)) {
        console.log(`    [skip child] ${child.name}`);
        skipCount++;
        continue;
      }
      await addDoc(collection(db, "exercises"), {
        user_id: "system",
        name: child.name,
        category: "cardio",
        muscle_group: null,
        parent_id: parentId,
        set_fields: child.setFields,
        created_at: now,
      });
      existingChildNames.add(childKey);
      childCount++;
      console.log(`    [+child] ${child.name} (${child.setFields.join(", ")})`);
    }
  }

  console.log(`\nDone! Added ${parentCount} parents, ${childCount} children. Skipped ${skipCount} existing.`);
  process.exit(0);
}

main().catch(err => { console.error(err); process.exit(1); });
