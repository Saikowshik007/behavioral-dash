'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { BookOpen, ChevronRight, Clock3, Cloud, Download, LibraryBig, Plus, Search, Sparkles, Upload } from 'lucide-react';
import { signOutUser } from '@/lib/auth';
import { buildPracticeOutline, emptyStory, librarySchema, principles, questions, rankStories, storyFields, storySchema } from '@/lib/prep';
import { usePrepLibrary } from '@/lib/prep-storage';
import styles from './prep.module.css';

const sample = questions[0];

function Tags({ tags }) {
  return <div className={styles.tags}>{tags.map((tag) => <span key={tag}>{tag}</span>)}</div>;
}

function StoryEditor({ initial, save, close, askAI, aiReady }) {
  const [form, setForm] = useState(initial);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [details, setDetails] = useState(Boolean(initial.id));
  const [editReviewed, setEditReviewed] = useState(initial.reviewed);

  const setField = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setEditReviewed(false);
  };

  async function structure() {
    setBusy(true);
    setMessage('');
    try {
      const { clarification, ...draft } = await askAI('capture', {
        title: form.title, company: form.company, notes: form.notes,
      });
      setForm((current) => {
        const fields = Object.fromEntries(Object.keys(storyFields).map((key) => [key, current[key] || draft[key]]));
        return {
          ...current, ...fields, title: current.title || draft.title, company: current.company || draft.company,
          tags: [...new Set([...current.tags, ...draft.tags])],
        };
      });
      setEditReviewed(false);
      setDetails(true);
      setMessage(clarification || 'Review the proposed details before confirming the story.');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    const id = form.id ?? crypto.randomUUID();
    const parsed = storySchema.safeParse({ ...form, id, reviewed: editReviewed });
    if (!parsed.success) {
      setMessage('Check the title and field lengths before saving.');
      return;
    }
    if (editReviewed && ![parsed.data.situation, parsed.data.action, parsed.data.result].every(Boolean)) {
      setMessage('Add the situation, your actions, and the outcome before confirming the facts.');
      setDetails(true);
      return;
    }
    setBusy(true);
    try {
      await save(parsed.data);
    } catch (error) {
      setMessage(error.message || 'Could not save the story.');
      setBusy(false);
    }
  }

  return (
    <form className={styles.panel} onSubmit={submit}>
      <h2>{initial.id ? 'Edit story' : 'Add an experience'}</h2>
      <fieldset className={styles.form} disabled={busy}>
        <label>Story title<input value={form.title} onChange={(e) => setField('title', e.target.value)} maxLength={160} required /></label>
        <div className={styles.twoFields}>
          <label>Company or project<input value={form.company} onChange={(e) => setField('company', e.target.value)} maxLength={160} /></label>
          <label>When it happened<input type="month" value={form.date} onChange={(e) => setField('date', e.target.value)} /></label>
        </div>
        <label>Rough notes<textarea rows={4} maxLength={10000} value={form.notes} onChange={(e) => setField('notes', e.target.value)}
          placeholder="What happened? What did you decide or do? What changed?" /></label>
        <details>
          <summary>Original write-up</summary>
          <label className="mt-2">Source text<textarea rows={12} maxLength={20000} value={form.sourceText}
            onChange={(e) => setField('sourceText', e.target.value)} /></label>
        </details>
        <div className={styles.actions}>
          {aiReady && <button type="button" className={styles.secondary} onClick={structure} disabled={!form.notes.trim()}><Sparkles size={16} /> Structure notes with AI</button>}
          <button type="button" className={styles.secondary} onClick={() => setDetails(!details)} aria-expanded={details}>
            {details ? 'Hide STAR fields' : 'Fill in STAR fields'}
          </button>
        </div>
        {details && <>
          {Object.entries(storyFields).map(([key, label]) => (
            <label key={key}>{label}<textarea rows={2} maxLength={4000} value={form[key]} onChange={(e) => setField(key, e.target.value)} /></label>
          ))}
          <fieldset className={styles.tagOptions}>
            <legend>Leadership Principles</legend>
            {principles.map((tag) => (
              <label key={tag}><input type="checkbox" checked={form.tags.includes(tag)}
                onChange={(e) => setField('tags', e.target.checked ? [...form.tags, tag] : form.tags.filter((item) => item !== tag))} />{tag}</label>
            ))}
          </fieldset>
          <label className={styles.check}><input type="checkbox" checked={editReviewed} onChange={(e) => setEditReviewed(e.target.checked)} />I’ve reviewed and confirmed these facts.</label>
        </>}
        {message && <p className={styles.notice} role="status">{message}</p>}
        <div className={styles.actions}>
          <button className={styles.primary} type="submit">{busy ? 'Working…' : editReviewed ? 'Save reviewed story' : 'Save as draft'}</button>
          <button className={styles.secondary} type="button" onClick={close}>Cancel</button>
        </div>
      </fieldset>
    </form>
  );
}

function Rehearsal({ result, question, story, scope }) {
  const [revealed, setRevealed] = useState(false);
  const [running, setRunning] = useState(false);
  const [end, setEnd] = useState(0);
  const [remaining, setRemaining] = useState(90);
  const [note, setNote] = useState('');
  const [status, setStatus] = useState('');
  const noteKey = JSON.stringify(['behavioral-dash.prep.note', scope, story.id, question]);

  useEffect(() => {
    try {
      setNote(localStorage.getItem(noteKey) || '');
    } catch {
      setStatus('Could not read the rehearsal note.');
    }
  }, [noteKey]);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) setRunning(false);
    }, 250);
    return () => clearInterval(timer);
  }, [end, running]);

  if (result.clarification) return (
    <section className={styles.panel}>
      <h2>Add a detail before answering</h2>
      <p>{result.clarification}</p>
    </section>
  );

  return (
    <section className={styles.panel}>
      <div className={styles.sectionHead}>
        <div><h2>Rehearse your answer</h2><p>{result.answer ? 'AI draft' : 'Story outline'} · {story.title}</p></div>
        <div className={styles.clock}><Clock3 size={16} />{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</div>
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} disabled={running} onClick={() => {
          setRevealed(false);
          setRemaining(90);
          setEnd(Date.now() + 90000);
          setRunning(true);
        }}>{running ? 'Rehearsing…' : 'Start 90 seconds'}</button>
        <button type="button" className={styles.secondary} onClick={() => setRevealed(!revealed)} aria-expanded={revealed}>
          {revealed ? 'Hide answer' : 'Reveal answer'}
        </button>
      </div>
      {revealed && <div className={styles.answer}>
        {result.answer && <p className={styles.prose}>{result.answer}</p>}
        {result.angle && <p><strong>Emphasis</strong> {result.angle}</p>}
        <h3>Recall cues</h3>
        <ul>{result.cues.map((cue, index) => <li key={index}>{cue}</li>)}</ul>
        <h3>Follow-up questions</h3>
        <ul>{result.followUps.map((followUp, index) => <li key={index}>{followUp}</li>)}</ul>
        {(result.evidence?.length > 0 || story.evidence) && <details>
          <summary>Source evidence</summary>
          {!!result.evidence?.length && <ul>{result.evidence.map((item, index) => <li key={index}>{item}</li>)}</ul>}
          {story.evidence && <p className={styles.prose}>{story.evidence}</p>}
        </details>}
        {story.sourceText && <details>
          <summary>Original write-up</summary>
          <p className={styles.prose}>{story.sourceText}</p>
        </details>}
      </div>}
      <form className={styles.form} onSubmit={(event) => {
        event.preventDefault();
        try {
          localStorage.setItem(noteKey, note);
          setStatus('Rehearsal note saved on this device.');
        } catch {
          setStatus('Could not save the rehearsal note.');
        }
      }}>
        <label>Rehearsal note<textarea rows={2} maxLength={4000} value={note} onChange={(event) => { setNote(event.target.value); setStatus(''); }} /></label>
        <div className={styles.actions}><button className={styles.secondary}>Save note</button><span role="status">{status}</span></div>
      </form>
    </section>
  );
}

export default function PrepPage() {
  const store = usePrepLibrary();
  const { library, ready, user } = store;
  const [view, setView] = useState('practice');
  const [presetId, setPresetId] = useState(sample.id);
  const [principle, setPrinciple] = useState('');
  const [custom, setCustom] = useState('');
  const [selected, setSelected] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [filter, setFilter] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [editor, setEditor] = useState(null);
  const [aiReady, setAiReady] = useState(false);
  const [accessCode, setAccessCode] = useState('');
  const [importing, setImporting] = useState(false);
  const file = useRef(null);
  const previousRequest = useRef(null);

  useEffect(() => {
    fetch('/api/prep').then((response) => response.json())
      .then((data) => setAiReady(data.configured === true)).catch(() => {});
    return () => previousRequest.current?.abort();
  }, []);

  const preset = questions.find((question) => question.id === presetId);
  const question = preset?.text ?? custom.trim();
  const ranked = rankStories(library, preset, question);
  const match = ranked.find(({ story }) => story.id === selected) ?? ranked.find(({ score }) => score > 0);
  const story = match?.story;
  const scope = user?.uid ?? 'browser';
  const resultKey = JSON.stringify([scope, question, story]);
  const activeResult = result?.key === resultKey ? result.value : null;
  const searchable = (value) => value.toLocaleLowerCase().includes(filter.toLocaleLowerCase().trim());
  const visible = [...library.stories].filter((item) => (!tagFilter || item.tags.includes(tagFilter)) &&
    [item.title, item.company, item.notes, item.sourceText, item.action, item.result, ...item.tags].some(searchable))
    .sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));

  async function askAI(kind, data, signal) {
    const response = await fetch('/api/prep', {
      method: 'POST', signal, headers: { 'Content-Type': 'application/json', 'x-prep-access-code': accessCode.trim() },
      body: JSON.stringify({ kind, data }),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || 'Could not reach AI.');
    return payload;
  }

  function resetQuestion() {
    previousRequest.current?.abort();
    previousRequest.current = null;
    setBusy(false);
    setResult(null);
    setMessage('');
  }

  async function generate() {
    resetQuestion();
    const request = new AbortController();
    previousRequest.current = request;
    setBusy(true);
    try {
      const value = await askAI('draft', { question, story, angle: match.angle, gap: preset?.gap ?? '' }, request.signal);
      if (!request.signal.aborted) setResult({ key: resultKey, value });
    } catch (error) {
      if (!request.signal.aborted) setMessage(error.message || 'Could not generate a draft.');
    } finally {
      if (previousRequest.current === request) {
        previousRequest.current = null;
        setBusy(false);
      }
    }
  }

  async function importData(data) {
    setImporting(true);
    setMessage('');
    try {
      const parsed = librarySchema.parse(data);
      const { count, attached } = await store.importLibrary(parsed);
      const messages = [];
      if (count) messages.push('Imported ' + count + (count === 1 ? ' story.' : ' stories.'));
      if (attached) messages.push('Attached original write-ups to ' + attached + (attached === 1 ? ' story.' : ' stories.'));
      setMessage(messages.join(' ') || 'These stories are already in this library.');
    } catch {
      setMessage('Could not import the library. Check the file format and storage permissions.');
    } finally {
      setImporting(false);
    }
  }

  async function recoverPreviousAnswers() {
    setImporting(true);
    setMessage('');
    try {
      const { count, skipped } = await store.importPreviousAnswers();
      const imported = count ? 'Imported ' + count + (count === 1 ? ' previous answer as a draft.' : ' previous answers as drafts.')
        : 'No new saved answers to import.';
      setMessage(imported + (skipped ? ' Some answers exceed the story limits and are still in the original collection.' : ''));
    } catch {
      setMessage('Could not import saved answers. Check access to your existing Firebase question data.');
    } finally {
      setImporting(false);
    }
  }

  async function importFile(event) {
    const selectedFile = event.target.files[0];
    event.target.value = '';
    if (!selectedFile) return;
    try {
      if (selectedFile.size > 1024 * 1024) throw new Error('File too large');
      await importData(JSON.parse(await selectedFile.text()));
    } catch {
      setMessage('Choose a valid Leadership Prep JSON file under 1 MB.');
    }
  }

  function exportLibrary() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(library, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'leadership-prep-stories.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function openView(next) {
    resetQuestion();
    setView(next);
    setEditor(null);
  }

  async function leaveAccount() {
    resetQuestion();
    setEditor(null);
    setSelected('');
    setAccessCode('');
    try {
      await signOutUser();
    } catch {
      setMessage('Could not sign out. Try again.');
    }
  }

  return (
    <main className={styles.workspace}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand}><BookOpen size={21} /> Leadership Prep</Link>
        <div className={styles.headerLinks}>
          {user ? <button className={styles.textButton} disabled={importing} onClick={leaveAccount}>Sign out</button>
            : store.canSignIn && <Link href="/auth/signin">Sign in to sync</Link>}
          <button className={styles.primary} onClick={() => { openView('library'); setEditor(emptyStory); }} disabled={!ready || Boolean(store.error)}><Plus size={17} /> Add experience</button>
        </div>
      </header>
      <div className={styles.shell}>
        <div className={styles.intro}>
          <div>
            <h1>{view === 'practice' ? 'Practice an interview answer' : 'Your story library'}</h1>
            <p>{view === 'practice' ? 'Pick a question, find a story, and rehearse it aloud.' : 'Capture an experience once and use it across interview questions.'}</p>
          </div>
          <span className={styles.storage}><Cloud size={16} />{!ready ? 'Loading library' : user ? 'Firebase library' : 'Browser library'}</span>
        </div>
        <nav className={styles.tabs} aria-label="Leadership Prep">
          <button aria-current={view === 'practice' ? 'page' : undefined} onClick={() => openView('practice')}><Clock3 size={17} /> Practice</button>
          <button aria-current={view === 'library' ? 'page' : undefined} onClick={() => openView('library')}><LibraryBig size={17} /> Story library <span>{library.stories.length}</span></button>
        </nav>
        {store.error && <p className={styles.notice} role="alert">{store.error}</p>}
        {message && <p className={styles.notice} role="status">{message}</p>}
        {!ready ? <p role="status">Loading your stories…</p> : view === 'practice' ? (
          <div className={styles.practice}>
            <section className={styles.panel}>
              <h2>Interview question</h2>
              <div className={styles.form}>
                <label>Filter by principle<select value={principle} onChange={(e) => {
                  const tag = e.target.value;
                  resetQuestion();
                  setPrinciple(tag);
                  setSelected('');
                  setPresetId(questions.find((item) => !tag || item.tag === tag)?.id ?? '');
                }}>
                  <option value="">All principles</option>
                  {principles.map((item) => <option key={item}>{item}</option>)}
                </select></label>
                <label>Question<select value={presetId} onChange={(e) => { resetQuestion(); setPresetId(e.target.value); setSelected(''); }}>
                  {questions.filter((item) => !principle || item.tag === principle).map((item) => <option value={item.id} key={item.id}>{item.text}</option>)}
                  <option value="">Write my own question</option>
                </select></label>
                {!preset && <label>Your question<textarea rows={3} maxLength={1000} value={custom} onChange={(e) => { resetQuestion(); setCustom(e.target.value); setSelected(''); }} /></label>}
              </div>
              {preset && <blockquote>{preset.text}</blockquote>}
              {preset && <Tags tags={[preset.tag]} />}
            </section>
            <section className={styles.panel}>
              <h2>Story to use</h2>
              {library.stories.length ? (
                <div className={styles.form}>
                  <label>Experience<select value={story?.id ?? ''} onChange={(e) => { resetQuestion(); setSelected(e.target.value); }}>
                    <option value="" disabled>Choose a story</option>
                    {ranked.map(({ story: item }, index) => <option key={item.id} value={item.id}>
                      {item.title}{index === 0 && ranked[0].score > 0 ? ' · suggested' : ''}{item.reviewed ? '' : ' · draft'}
                    </option>)}
                  </select></label>
                  {match?.reason && <p>{match.reason}</p>}
                  {story && <button className={styles.textButton} onClick={() => { openView('library'); setEditor(story); }}>Review story facts <ChevronRight size={16} /></button>}
                </div>
              ) : <p>Add or import an experience to find a story for this question.</p>}
              <div className={styles.actions}>
                {story ? <button className={styles.secondary} disabled={!question} onClick={() => {
                  resetQuestion();
                  setResult({ key: resultKey, value: buildPracticeOutline(story, preset, match.angle) });
                }}>Use story outline</button> : !library.stories.length && <button className={styles.secondary} onClick={() => openView('library')}>Open story library</button>}
                {aiReady && <button className={styles.primary} disabled={!question || !story?.reviewed || !accessCode.trim() || busy} onClick={generate}>
                  <Sparkles size={16} />{busy ? 'Drafting…' : 'Draft with AI'}
                </button>}
              </div>
            </section>
            {activeResult && <div className={styles.full}><Rehearsal key={resultKey + String(Boolean(activeResult.answer))} result={activeResult} question={question} story={story} scope={scope} /></div>}
          </div>
        ) : (
          <div className={styles.library}>
            {editor ? <StoryEditor key={scope + (editor.id || 'new')} initial={editor} aiReady={aiReady && Boolean(accessCode.trim())} askAI={askAI}
              close={() => setEditor(null)} save={async (item) => {
                await store.saveStory(item, editor.sourceText);
                setEditor(null);
                setMessage(item.reviewed ? 'Reviewed story saved.' : 'Story draft saved.');
              }} /> : <>
              <div className={styles.toolbar}>
                <label className={styles.search}><Search size={17} /><input aria-label="Search stories" placeholder="Search stories" value={filter} onChange={(e) => setFilter(e.target.value)} /></label>
                <select aria-label="Filter stories by principle" value={tagFilter} onChange={(e) => setTagFilter(e.target.value)}>
                  <option value="">All principles</option>
                  {principles.map((item) => <option key={item}>{item}</option>)}
                </select>
                <button className={styles.secondary} disabled={importing || Boolean(store.error)} onClick={() => file.current?.click()}><Upload size={16} /> Import JSON</button>
                <input hidden type="file" accept=".json,application/json" ref={file} onChange={importFile} />
                <button className={styles.secondary} disabled={!library.stories.length} onClick={exportLibrary}><Download size={16} /> Export JSON</button>
              </div>
              {!!store.browserLibrary.stories.length && <p className={styles.notice}>This browser also has a local library. <button className={styles.textButton} disabled={importing || Boolean(store.error)} onClick={() => importData(store.browserLibrary)}>Copy browser stories to Firebase</button></p>}
              {!visible.length ? <div className={styles.panel}><h2>{library.stories.length ? 'No stories match' : 'Add your first story'}</h2>
                <p>{library.stories.length ? 'Try another term or principle.' : 'Save rough notes for a recent experience, or import a JSON story library.'}</p>
              </div> : <div className={styles.cards}>{visible.map((item) => (
                <article key={item.id} className={styles.panel}>
                  <div className={styles.cardMeta}>{[item.company, item.date, item.reviewed ? 'Reviewed' : 'Draft'].filter(Boolean).join(' · ')}</div>
                  <h2>{item.title}</h2>
                  <p className={styles.summary}>{item.result || item.situation || item.notes || 'Add the details when you’re ready.'}</p>
                  <Tags tags={item.tags} />
                  {item.sourceText && <details className={styles.original}>
                    <summary>Original write-up</summary>
                    <p className={styles.prose}>{item.sourceText}</p>
                  </details>}
                  <button className={styles.textButton} onClick={() => setEditor(item)}>Review story <ChevronRight size={16} /></button>
                </article>
              ))}</div>}
              {user && <button className={styles.textButton} disabled={importing || Boolean(store.error)} onClick={recoverPreviousAnswers}>Import previous answers</button>}
            </>}
          </div>
        )}
        <details className={styles.config}>
          <summary><Sparkles size={16} /> AI connection <span>{aiReady ? 'Available' : 'Offline'}</span></summary>
          {aiReady ? <div className={styles.form}>
            <label>Workspace access code<input type="password" autoComplete="off" maxLength={200} value={accessCode} onChange={(e) => setAccessCode(e.target.value)} /></label>
            <p>The code lasts for this page session. AI sends the selected story and question, or the rough notes you ask it to structure, to OpenAI.</p>
          </div> : <p>Set OPENAI_API_KEY and PREP_ACCESS_CODE on the server to enable drafting. Story capture and practice outlines are available offline.</p>}
        </details>
      </div>
    </main>
  );
}
