# Profile setup and project editing

- Project owners can change roles from the workspace, following Linear’s pattern of editing a project where its details are shown. Existing commitments restrict role edits. Closed roles preserve invitation history. The server rejects edits based on an older saved version. [Linear project controls](https://linear.app/docs/projects)
- New students answer one topic at a time and review the profile before saving. They can go back without losing their answers. The browser keeps unfinished answers in the current signed-in tab. Skills and weekly times are optional. Search visibility is chosen at the final step. [GOV.UK question pages](https://design-system.service.gov.uk/patterns/question-pages/) · [GOV.UK review pattern](https://design-system.service.gov.uk/patterns/check-answers/)
- Matching shows changes to people, roles and shared hours. Invitations remain separate from membership until accepted. This follows the distinction between discovering a person, inviting them, and receiving their acceptance. [YC Co-Founder Matching](https://www.ycombinator.com/cofounder-matching)

## AI provider

Groq is the first provider for the planned AI project-draft feature. Keep the provider configurable on the server and choose a model once its schema support and account limits have been verified. Role matching, approval and project edits use the existing application services and require no Groq calls. [Groq structured outputs](https://console.groq.com/docs/structured-outputs) · [Groq rate limits](https://console.groq.com/docs/rate-limits)
