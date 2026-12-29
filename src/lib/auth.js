import {
  createUserWithEmailAndPassword, getAdditionalUserInfo, GoogleAuthProvider,
  signInWithEmailAndPassword, signInWithPopup, signOut,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';

async function createUserProfile(user, name, authProvider) {
  const now = new Date().toISOString();
  await setDoc(doc(db, 'users', user.uid), {
    name, email: user.email, authProvider, createdAt: now, updatedAt: now,
  }, { merge: true });
}

export async function signInWithGoogle() {
  try {
    const result = await signInWithPopup(auth, new GoogleAuthProvider());
    const { user } = result;
    if (getAdditionalUserInfo(result)?.isNewUser) {
      await createUserProfile(user, user.displayName, 'google');
    }
    return { user, error: null };
  } catch (error) {
    return { user: null, error: error.message };
  }
}

export async function signInUser(email, password) {
  try {
    const { user } = await signInWithEmailAndPassword(auth, email, password);
    return { user, error: null };
  } catch (error) {
    return { user: null, error: error.message };
  }
}

export async function signOutUser() {
  await signOut(auth);
  document.cookie = 'auth-token=; path=/; max-age=0';
}

export async function registerUser(email, password, name) {
  try {
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    await createUserProfile(user, name, 'email');
    return { user, error: null };
  } catch (error) {
    const messages = {
      'auth/email-already-in-use': 'This email is already registered',
      'auth/invalid-email': 'Invalid email address',
      'auth/weak-password': 'Password is too weak',
    };
    return { user: null, error: messages[error.code] ?? error.message };
  }
}
