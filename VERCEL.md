# Vercel deployment

Use the repository root, the Next.js preset and the default install and output settings. The build command is `npm run build`. Clear any previous project overrides pointing at `vercel-dist`.

The hosted desk stores each simulation in the current browser tab. Refresh retains decisions and tasks. For the SQLite-backed local workflow, see START-HERE.md.

After changing the forecasting model or evidence, run `npm run prepare:data` and commit the regenerated outlook data before deployment.
