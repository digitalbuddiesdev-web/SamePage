# Same Page email templates

## Magic link (Supabase Auth)
- File: `magic-link.html`
- Use in Supabase Dashboard: **Authentication → Email Templates → Magic Link**.
- Paste the HTML and keep the `{{ .ConfirmationURL }}` and `{{ .Email }}` variables.

## Future email service
Auth emails stay on Supabase Auth for now (template only). When adding a separate email service later (Resend/Postmark/etc.) use it for non-auth transactional mail (notifications, admin alerts) so auth delivery/config remains isolated.
