import { initializeApp, getApps } from "firebase/app";
import { getFirestore, collection, getDocs, doc, updateDoc } from "firebase/firestore";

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

const DEFAULT_PASSWORD = "danbee12#";

async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function main() {
  console.log("Initializing user passwords...\n");

  const defaultHash = await hashPassword(DEFAULT_PASSWORD);
  console.log(`Default password hash: ${defaultHash}\n`);

  const snap = await getDocs(collection(db, "users"));
  let updatedCount = 0;
  let skippedCount = 0;

  for (const d of snap.docs) {
    const data = d.data();
    if (data.password_hash) {
      console.log(`  [skip] ${data.email} (already has password)`);
      skippedCount++;
      continue;
    }
    const ref = doc(db, "users", d.id);
    await updateDoc(ref, {
      password_hash: defaultHash,
      must_change_password: true,
    });
    updatedCount++;
    console.log(`  [updated] ${data.email}`);
  }

  console.log(`\nDone! Updated ${updatedCount} users. Skipped ${skippedCount}.`);
  process.exit(0);
}

main().catch((err) => { console.error(err); process.exit(1); });
