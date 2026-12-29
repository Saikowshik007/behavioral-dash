# Leadership Prep

## Getting Started

Open [Leadership Prep](http://localhost:3000) to capture stories, find an
experience for a question, and rehearse. Old `/dashboard` and `/prep` links
redirect here.

### Story storage

With the existing Firebase web configuration and a signed-in account, stories
are stored in Firestore at `users/{uid}/prepStories/{storyId}`. Without a
signed-in account, the workspace uses the current browser's local storage.
Use **Story library → Import JSON** to import a private library file into
the active workspace. Select **Copy browser stories to Firebase** to copy
local stories into the signed-in account. An import can attach a missing
original write-up to an existing story with the same ID while preserving its
STAR fields, review status, and existing original text.
Rehearsal notes are browser-local.

If you used the earlier question dashboard, sign in and choose **Story library
→ Import previous answers**. This copies your saved answers in as drafts,
skipping unchanged sample answers and repeated imports. This uses read access
to your original `questions/{uid}` document.

Add this match inside your current Firestore rules' existing
`match /databases/{database}/documents` block. Preserve the existing rules
for profiles and reading previously saved answers. Review overlapping matches because
Firestore grants access when any matching path rule allows it.

~~~firebase-rules
match /users/{uid}/prepStories/{storyId} {
  allow read, create, update: if request.auth != null && request.auth.uid == uid;
}
~~~

### AI drafting

Set `OPENAI_API_KEY` and a long random `PREP_ACCESS_CODE` (at least 24
characters) in the server environment or `.env.local`. Restart Next.js and
enter the access code under **AI connection**. Keep the API key server-side.
The workspace code is kept in memory for the page session. Override the
default model with `OPENAI_PREP_MODEL` if needed.

Use **Structure notes with AI** to prepare a draft from rough notes or
**Draft with AI** to answer a question from a reviewed story. Each request
sends the relevant notes or selected story and question to OpenAI. Check
the generated prose against the source excerpts before rehearsing.
When a story includes an original write-up, the draft uses that material
alongside the STAR summary and can cite excerpts from it.
Story capture and practice outlines work without AI credentials.

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
