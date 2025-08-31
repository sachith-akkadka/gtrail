// lib/firebase.ts

// ✅ STEP 1: Import the "compat" versions of the Firebase libraries.
import firebase from 'firebase/compat/app';
import 'firebase/compat/auth';
import 'firebase/compat/firestore';
import 'firebase/compat/storage';

export const firebaseConfig = {
  projectId: 'g-remind-ty66f',
  appId: '1:56082403812:web:324b312cb367184b1577f1',
  storageBucket: 'g-remind-ty66f.appspot.com',
  apiKey: 'AIzaSyAgnY-wG6r7XqpW4lQ-bfyH5TKIQIltYJw',
  authDomain: 'g-remind-ty66f.firebaseapp.com',
  messagingSenderId: '56082403812',
};

// ✅ STEP 2: Initialize the app using the classic syntax.
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

// ✅ STEP 3: Get the services. Auth persistence is handled automatically!
const auth = firebase.auth();
const db = firebase.firestore();
const storage = firebase.storage();

export { auth, db, storage };