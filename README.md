# leetcode sync by 1104

A free Chrome extension by Anshu Kumar for archiving accepted LeetCode solutions in your own GitHub repository.

[Download the latest release](https://github.com/anshu1104/leetcode-sync-by-1104/releases/latest) · [Privacy policy](PRIVACY.md) · [Report an issue](https://github.com/anshu1104/leetcode-sync-by-1104/issues)

## Features

- Sync accepted submissions from your configured LeetCode username.
- Import past accepted solutions in batches from your visible Practice History.
- Connect your own GitHub repository without a separate server.
- Organize solutions by topic, problem number, title, difficulty and language.
- Update the README index and source files together in a single Git commit.
- Preserve existing archive entries and skip duplicates by problem number or slug.
- Pause, resume, manually sync and retry failed uploads.

## Free installation

1. Download the extension ZIP from **Releases** and extract it to a permanent folder.
2. Open `chrome://extensions` in desktop Chrome (120 or later).
3. Turn on **Developer mode**, select **Load unpacked**, and select the extracted folder containing `manifest.json`.
4. Pin the extension and refresh any open LeetCode tabs.

For updates, extract the newer release into the same folder and use Reload on the Extensions page. Keep the folder on your computer. GitHub distribution has no store fee and does not provide automatic Chrome Web Store updates.

## Connect and use

1. Create or select a dedicated GitHub repository for your solutions. For a new repository, enable **Add README** so it has a first commit. The extension uses its default branch.
2. Open the extension, enter your exact LeetCode profile username and your destination repository as `owner/name`.
3. Create a [fine-grained GitHub personal access token](https://github.com/settings/personal-access-tokens/new). Select only the destination repository and grant **Contents: Read and write**. Choose an expiry. Keep the token private.
4. Paste the token into the popup, read the upload consent, and connect. The initial check is read-only. A first new accepted submission verifies write access.
5. Open a problem's English desktop **Description**, solve it, click Submit or press Cmd/Ctrl+Enter, and wait for the accepted submission panel and its source to load. The popup displays upload status and a commit link.

A sample path is:

```text
solutions/
  Backtracking/
    0078-subsets/
      Solution.java
      problem.json
```

The index format is compatible with the original [archive.py](https://github.com/anshu1104/leetcode/blob/main/archive.py). A fresh repository's existing README text is preserved and a managed index is appended on the first new upload. Repositories with a conflicting solutions directory, inconsistent index or uninitialized default branch are rejected with guidance. Public and private repositories are supported when your token has access; organization rules or protected branches can block uploads.

Already archived problems are skipped even if submitted again. Topic placement uses available LeetCode tags, with a language or Uncategorized fallback. To test without writing a duplicate, open an archived problem's description, then your accepted submission in the same tab and choose **Sync open submission**.

## Import past solutions (v2.1.0)

1. Sign in to your LeetCode account in desktop Chrome and connect the extension to your own GitHub archive.
2. Open the extension and choose **Import Past Solutions**.
3. Confirm your LeetCode username, repository, default branch and visibility. Check the upload consent and click **Start import**.
4. Keep the import dashboard and its temporary LeetCode tab open. The dashboard scans Practice History, checks the visible submissions for each new problem, and reads the accepted code and problem details. It uploads up to ten problems per commit and updates the same topic/difficulty index.
5. Review the counters and activity log. Already archived problems are skipped. Click **Stop import** to stop after the current operation; rerun to resume by rescanning and skipping committed problems.

Import time depends on the number of problems and page loading speed. Unrecognized pages, missing submissions, unsupported code/languages, mismatched authors and pagination issues are reported, not silently treated as imported. Where the submission list exposes pagination, the importer follows it; it cannot guarantee every submission is visible or every account/layout is supported. If you are importing hundreds of solutions, allow time and leave the browser open. GitHub commits reflect import time, not the original submission date. This imports one accepted solution per problem, not every historical attempt.

## Privacy and limitations

See [PRIVACY.md](PRIVACY.md). There are no embedded credentials, analytics services or paid backends. The selected repository's visibility determines who can see your source and comments. Pause syncing before submitting material you must keep private, including restricted contests. For private use, select a private repository.

Tokens and pending source are held locally. Tokens are session-only by default; **Stay connected** optionally saves the token unencrypted in your Chrome profile. Disconnect clears the local connection and pending queue, and you can revoke a token separately on GitHub. Closing Chrome clears pending uploads even with an optionally saved token.

This extension depends on the English desktop LeetCode layout and numeric submission detail routes. If the layout changes or a full navigation loses the cached description, open Description, then your Accepted submission, then click **Sync open submission**. Historical import uses the visible English desktop Practice History and submission lists; it does not capture contest-only routes or automatically sync work done on other devices. Review the popup status. GitHub Releases require manual updates.

## Source and tests

| File | Purpose |
| --- | --- |
| capture.js | Read the visible accepted submission and its author |
| archive.mjs | Validate, classify and plan archive changes |
| github.mjs | Read and commit to the selected repository |
| worker.js | Manage connections, queue and retries |
| popup.* | Account setup and status dashboard |
| import.* / import-core.mjs | Consent, history scan, progress, cancellation and duplicate filtering |

Run `node tests/sync.mjs && node tests/import.mjs` with Node.js 22.16 or later. Tests use fixtures and mocked browser and GitHub APIs; they do not require a token or create real commits. See [START-HERE.txt](START-HERE.txt) for an installation guide in Hinglish.

Independent project. No affiliation with LeetCode, GitHub or Google.
