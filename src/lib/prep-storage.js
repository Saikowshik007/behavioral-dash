'use client';

import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, doc, getDoc, onSnapshot, runTransaction, setDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { emptyLibrary, librarySchema } from '@/lib/prep';

const storageKey = 'behavioral-dash.prep.library.v1';

function storyCollection(uid) {
  return collection(db, 'users', uid, 'prepStories');
}

export function usePrepLibrary() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(!auth);
  const [local, setLocal] = useState(emptyLibrary);
  const [localReady, setLocalReady] = useState(false);
  const [cloud, setCloud] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) setLocal(librarySchema.parse(JSON.parse(raw)));
    } catch {
      setError('Could not read the browser library.');
    }
    setLocalReady(true);
    if (!auth) return;
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
  }, []);

  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(storyCollection(uid), (snapshot) => {
      const stories = [];
      const associations = [];
      for (const record of snapshot.docs) {
        const value = record.data();
        const parsed = librarySchema.safeParse({
          version: 1,
          stories: [{ ...value.story, id: record.id }],
          associations: value.associations ?? [],
        });
        if (!parsed.success) continue;
        stories.push(parsed.data.stories[0]);
        associations.push(...parsed.data.associations.filter((link) => link.storyId === record.id));
      }
      setCloud({ uid, library: { version: 1, stories, associations }, error: '' });
    }, () => {
      setCloud({ uid, library: emptyLibrary, error: 'Could not access your Firebase stories. Check the project’s Firestore rules.' });
    });
  }, [uid]);

  const activeCloud = uid && cloud?.uid === uid ? cloud : null;
  const library = uid ? (activeCloud?.library ?? emptyLibrary) : local;
  const ready = authReady && (uid ? Boolean(activeCloud) : localReady);
  const saveError = activeCloud?.error || (!uid ? error : '');

  function saveLocal(next) {
    localStorage.setItem(storageKey, JSON.stringify(next));
    setLocal(next);
    setError('');
  }

  async function saveStory(story) {
    if (!library.stories.some(({ id }) => id === story.id) && library.stories.length >= 500) {
      throw new Error('A library can contain up to 500 stories.');
    }
    if (uid) {
      await setDoc(doc(storyCollection(uid), story.id), { story }, { mergeFields: ['story'] });
      return;
    }
    saveLocal({ ...local, stories: [...local.stories.filter((item) => item.id !== story.id), story] });
  }

  async function importLibrary(value) {
    const ids = new Set(library.stories.map(({ id }) => id));
    const incoming = value.stories.filter(({ id }) => {
      if (ids.has(id)) return false;
      ids.add(id);
      return true;
    });
    if (ids.size > 500) throw new Error('A library can contain up to 500 stories.');
    if (!incoming.length) return 0;
    const addedIds = new Set(incoming.map(({ id }) => id));
    const associations = value.associations.filter((link) => addedIds.has(link.storyId));
    if (uid) {
      return runTransaction(db, async (transaction) => {
        const references = incoming.map((story) => doc(storyCollection(uid), story.id));
        const existing = await Promise.all(references.map((ref) => transaction.get(ref)));
        let count = 0;
        for (const [index, story] of incoming.entries()) {
          if (existing[index].exists()) continue;
          transaction.set(references[index], {
            story, associations: associations.filter((link) => link.storyId === story.id),
          });
          count += 1;
        }
        return count;
      });
    } else {
      saveLocal({
        ...local,
        stories: [...local.stories, ...incoming],
        associations: [...local.associations, ...associations],
      });
    }
    return incoming.length;
  }

  async function importPreviousAnswers() {
    if (!uid) throw new Error('Sign in to import your previous answers.');
    const [{ convertPreviousAnswers }, snapshot] = await Promise.all([
      import('./legacy-stories'),
      getDoc(doc(db, 'questions', uid)),
    ]);
    const { skipped, ...converted } = await convertPreviousAnswers(snapshot.data() ?? {});
    const count = await importLibrary(converted);
    return { count, skipped };
  }

  return { user, ready, error: saveError, library, saveStory, importLibrary,
    importPreviousAnswers, browserLibrary: uid ? local : emptyLibrary, canSignIn: Boolean(auth) };
}
