# ExamByte: Netlify Free preview adapter

This package adds **only four new files** to the frontend repository. It does
not alter or remove the existing Vercel API routes, Git branches, live domain,
Supabase database, or payment settings.

| File | Purpose |
| --- | --- |
| `netlify.toml` | Build the Vite frontend, publish `dist`, and serve SPA routes. |
| `netlify/functions/api.mjs` | Route the existing `/api/...` paths to their existing handlers. |
| `serverless/netlifyAdapter.js` | Translate Netlify Request/Response to the app's existing Node-style handlers. Preserve the exact Cashfree webhook body. |
| `tests/netlifyAdapter.test.js` | Local tests of JSON and raw webhook handling. |

Add the files at the same relative paths to the directory that contains
`package.json`. First check whether any of these paths already exist in your
repository; stop rather than overwrite an existing file. Do not copy old
copies of the `api` or `src` directories from a previous ZIP.

Run in PowerShell at the frontend root:

```powershell
node --test .\tests\netlifyAdapter.test.js
npm run build
git status --short
```

Do not point the ExamByte domain to Netlify yet. A preview still needs the
same environment-variable names configured privately in Netlify (never send
their values in chat), a deployed build, authentication tests, PDF download
tests, and Cashfree sandbox webhook/receipt tests before cutover. The code in
this package has been unit-tested but has **not** yet been exercised on a
Netlify deployment against your actual project.

Netlify's Free plan currently allows commercial sites but has a hard monthly
credit cap. Reaching it can pause the site until the next cycle, so review
usage before switching a production domain.
