# Privacy policy — leetcode sync by 1104

This extension has one purpose: archive your accepted LeetCode submissions to the GitHub repository you choose.

## Information handled

- Your entered LeetCode username, GitHub repository, selected default branch and visibility.
- Your GitHub fine-grained personal access token, used to authorize requests to GitHub.
- Problem number, title, slug, topics, difficulty, language, accepted submission author and submitted code read from the visible LeetCode problem/submission page.
- Local upload status, pending items and last commit.
- For past import, problem links in your visible Practice History and submission list, and accepted code from your own submission pages.

The extension does not access your LeetCode password, cookies or account session tokens. It does not embed tracking, analytics or advertising.

## Storage and transmission

Configuration and status are stored in the local Chrome extension profile. The token is stored in restricted extension session storage by default. If you opt in to Stay connected, the token is stored unencrypted in restricted local extension storage on your device. Pending source is stored in session storage. Content scripts do not receive access to these storage areas.

Your token is sent in the Authorization header to the GitHub REST API. The extension sends the accepted code and metadata to the repository you selected, via the same API. GitHub receives the usual information associated with API requests and Git commits. Public repositories expose your uploaded code and metadata to anyone; use a private repository if you do not want this. The extension does not send your submissions to the developer's repository unless you explicitly choose that destination and possess write access. There is no separate backend.

When you explicitly start a past import, the extension opens a temporary LeetCode tab, reads the visible history and submission pages, and holds a small batch of code in the dashboard memory until it commits to GitHub. It never reads cookies or passwords. Stop ends the scan; previously committed code stays in GitHub.

The extension accesses LeetCode progress and problem pages to perform the disclosed sync feature and does not use or transfer browsing activity for unrelated purposes. Information handled by the extension is used only to provide or maintain this feature.

## User controls

Disable uploads using Pause. Disconnect clears locally stored connection details, tokens and pending uploads. Revoke the token in GitHub's personal access token settings to remove its write authorization. Existing GitHub commits remain in the repository and can be managed there. Uninstall removes extension data stored in Chrome. Token session and pending queue expire on browser restart unless the token persistence option is enabled.

Use a limited token with permission only for your chosen repository. Review the visibility and code before enabling automatic uploads.

## Contact

Report questions or issues through https://github.com/anshu1104/leetcode-sync-by-1104/issues. Do not include tokens, passwords or private submission code in issues.

This policy is for the 2.1 release. If the data practices change, this document and the extension's disclosures will be updated.
