# leetcode sync by 1104

A Chrome extension that saves new accepted LeetCode solutions to [my solution archive](https://github.com/anshu1104/leetcode). It groups problems by topic, records their difficulty, and updates the README in the same Git commit.

**Personal build** · Manifest V3 · JavaScript · GitHub REST API

This build checks for submissions by **Anshu1104** and writes to **anshu1104/leetcode** on `main`. This repository contains the extension source. The linked archive contains the solutions.

## How it works

1. On a LeetCode problem page, the extension records the problem number, title, difficulty and available topic tags when I submit.
2. It checks the result panel for Accepted, matching test counts and the expected author. It reads the submitted code and strips the displayed line numbers.
3. The service worker reads the current archive index and Git tree. It skips existing problem numbers and slugs.
4. For a new problem it creates a source file, a metadata file and an updated README in one commit. The branch update never force-pushes. If the branch moves, the worker rechecks the latest index.

For example, [78. Subsets](https://leetcode.com/problems/subsets/) belongs in `solutions/Backtracking/0078-subsets/` with `Solution.java` and `problem.json`.

## Install locally

1. Download this repository via **Code → Download ZIP**. Extract it and keep the folder in a permanent location.
2. In Chrome, open `chrome://extensions`, turn on **Developer mode**, select **Load unpacked**, and choose the folder containing `manifest.json`.
3. Open the extension. Create a fine-grained GitHub personal access token with access to **only the solution archive**, granting **Contents → Read and write**. Keep the expiration short. Paste the token directly into the extension and select **Connect & enable sync**.
4. Refresh LeetCode. On the English desktop layout, open the problem description, submit and wait for the accepted result and source to load. Open the extension to check the status or follow the commit link.

For a check without a new commit, visit an archived problem’s description, open one of your accepted submissions in the same tab and click **Sync open submission**. The popup should show **Already archived**.

## Controls and privacy

- **Pause** before submitting anything that must stay private, including restricted contest solutions. Code and comments pushed to the linked archive are public.
- **Retry pending uploads** retries the current session’s queue. Closing Chrome clears pending submissions.
- **Disconnect** clears the local connection and queue. Revoke the token separately in [GitHub settings](https://github.com/settings/personal-access-tokens).
- The default token store lasts for the browser session. The optional **Stay connected** setting stores the token unencrypted in the Chrome profile. Keep it off on shared devices.
- The extension reads rendered problem and result pages. It does not request cookie access, collect analytics or use a separate backend.

## Source guide

| File | Responsibility |
| --- | --- |
| [capture.js](capture.js) | Detect submission and extract the accepted result |
| [archive.mjs](archive.mjs) | Validate metadata, assign a topic and rebuild the index |
| [github.mjs](github.mjs) | Read the archive and commit a group of changes |
| [worker.js](worker.js) | Manage the connection, queue, retries and toolbar status |
| [popup.html](popup.html) | Show setup and sync controls |

The index format follows [archive.py](https://github.com/anshu1104/leetcode/blob/main/archive.py). The extension stops if the generated index format changes. Untagged problems may be placed in `Uncategorized`. LeetCode layout changes, reloads and submissions from other devices may require manual sync.

See [START-HERE.txt](START-HERE.txt) for instructions in Hinglish. This is an independent project.

## Run the offline tests

With Node.js 22.16 or newer, run `node tests/sync.mjs` from the repository root. The test uses synthetic data, mocked browser events and a simulated GitHub API. It checks duplicate detection, branch conflicts, metadata, failure handling and account filtering without a real token or a live push.
