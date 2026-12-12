# Contributing to CHUDTAN

Thanks for helping improve **CHUDTAN**! Here is the quick workflow for reporting bugs, suggesting features, and contributing code.

## 1. Reporting Bugs & Requesting Features
1. Open the **Issues** tab on GitHub and click **New Issue**.
2. Pick **Bug Report** or **Feature Request** and fill in the form.
3. The repo owner (`@Ov3rCl0ckd`) will review, label, and prioritize it.

## 2. Contributing Code (Pull Request Workflow)
Direct pushes to `main` are protected — all changes go through a Pull Request so `@Ov3rCl0ckd` can review and merge them cleanly.

```bash
# 1. Clone and install (requires Node.js 22+)
git clone https://github.com/Ov3rCl0ckd/chudtan.git
cd chudtan
npm install

# 2. Copy .env.example -> .env (optional for local browser testing)
cp .env.example .env

# 3. Create a feature branch from main
git checkout -b feat/my-change

# 4. Run locally (server on :3001, Vite client on :5173)
npm run dev

# 5. Verify full TypeScript + Vite production build before pushing
npm run build

# 6. Commit and push your branch
git add .
git commit -m "feat: describe your change"
git push -u origin feat/my-change
```

7. Open a **Pull Request** targeting `main` on GitHub.
8. GitHub Actions will automatically run `npm run build` to verify your PR compiles cleanly.
9. Once `@Ov3rCl0ckd` reviews and approves your PR, it gets merged into `main`!
