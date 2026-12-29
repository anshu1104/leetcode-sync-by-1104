# Privacy policy — leetcode sync by 1104

This extension has one purpose: archive your accepted LeetCode submissions to the GitHub repository you choose.

## Information handled

- Your entered LeetCode username, GitHub repository, selected default branch and visibility.
- GitHub sign-in handles a short-lived device code, user code, access and refresh tokens, GitHub login, installation identifiers and available repository names, IDs, visibility and permissions. Manual setup uses a fine-grained personal access token instead.
- Problem number, title, slug, topics, difficulty, language, accepted submission author and submitted code read from the visible LeetCode problem/submission page.
- Local upload status, pending items and last commit.
- For past import, problem links in your visible Practice History and submission list, and accepted code from your own submission pages.

The extension does not access your LeetCode password, cookies or account session tokens. It does not embed tracking, analytics or advertising.

## Storage and transmission

Configuration and status are stored in the local Chrome extension profile. The token is stored in restricted extension session storage by default. If you opt in to Stay connected, the token is stored unencrypted in restricted local extension storage on your device. Pending source is stored in session storage. Content scripts do not receive access to these storage areas.

The optional github.com host permission is requested when you choose GitHub sign-in. The extension sends the device code and later the refresh token directly to GitHub login endpoints over HTTPS. The one-time code is shown in the setup tab. The extension has no content script on GitHub. The GitHub App is operated by the project owner and can access the repositories and permissions you authorize. Limit the installation to your solutions repository. Choose a private repository if needed.

Your access token is sent in the Authorization header to the GitHub REST API. The extension sends the accepted code and metadata to the repository you selected, via the same API. GitHub receives the usual information associated with API requests and Git commits. Public repositories expose your uploaded code and metadata to anyone; use a private repository if you do not want this. The extension does not send your submissions to the developer's repository unless you explicitly choose that destination and possess write access. There is no separate backend.

When you explicitly start a past import, the extension opens a temporary LeetCode tab, reads the visible history and submission pages, and holds a small batch of code in the dashboard memory until it commits to GitHub. It never reads cookies or passwords. Stop ends the scan; previously committed code stays in GitHub.

The extension accesses LeetCode progress and problem pages to perform the disclosed sync feature and does not use or transfer browsing activity for unrelated purposes. Information handled by the extension is used only to provide or maintain this feature.

## User controls

Disable uploads using Pause. Disconnect clears locally stored connection details, tokens and pending uploads. Disconnect does not remove the GitHub App installation. To revoke access, remove the installation at https://github.com/settings/installations and review authorized GitHub Apps in GitHub settings, or revoke your manual token in personal access token settings. Existing GitHub commits remain in the repository and can be managed there. Uninstall removes extension data stored in Chrome. Pending uploads and session credentials clear on browser restart, extension reload or update. Stay connected saves only credentials persistently alongside configuration, never the pending code queue.

Use a limited token with permission only for your chosen repository. Review the visibility and code before enabling automatic uploads.

## Contact

Report questions or issues through https://github.com/anshu1104/leetcode-sync-by-1104/issues. Do not include tokens, passwords or private submission code in issues.

This policy is for the 3.0 release. If the data practices change, this document and the extension's disclosures will be updated.
