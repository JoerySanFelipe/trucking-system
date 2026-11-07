import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, deleteDoc } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyBtss4Q9_vN6abz3HPrjTOv84wYwERGQ2E",
  authDomain: "porbido-trucking-de12b.firebaseapp.com",
  projectId: "porbido-trucking-de12b",
  storageBucket: "porbido-trucking-de12b.firebasestorage.app",
  messagingSenderId: "401033441463",
  appId: "1:401033441463:web:0dd07184f1bfcf03fd5d32",
  measurementId: "G-KX400BWST5"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const COLLECTIONS_TO_WIPE = [
  'dispatches',
  'fleet',
  'trucks',
  'crew',
  'billingBatches',
  'payments',
  'reconciliationSessions',
  'reconciliationExceptions',
  'reconciliationAdjustments',
  'clientStatements',
  'clientStatementLines',
  'auditLogs',
  'clients'
];

async function wipeDatabase() {
  console.log('--- STARTING COMPLETE DATABASE WIPE ---');
  let totalDeleted = 0;

  for (const collName of COLLECTIONS_TO_WIPE) {
    try {
      const snap = await getDocs(collection(db, collName));
      const count = snap.docs.length;
      if (count === 0) {
        console.log(`[${collName}]: 0 documents found (Already empty).`);
        continue;
      }

      console.log(`[${collName}]: Found ${count} document(s). Deleting...`);
      for (const d of snap.docs) {
        await deleteDoc(doc(db, collName, d.id));
        totalDeleted++;
      }
      console.log(`[${collName}]: Successfully deleted all ${count} document(s).`);
    } catch (err) {
      console.error(`[${collName}]: Error wiping collection:`, err.message);
    }
  }

  console.log('--- DATABASE WIPE COMPLETED ---');
  console.log(`Total documents deleted across all collections: ${totalDeleted}`);
}

wipeDatabase()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('Fatal error during wipe:', err);
    process.exit(1);
  });

