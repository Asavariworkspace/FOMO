import { Link } from "react-router-dom";

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[var(--surface-secondary)] text-[var(--text-primary)] p-6 sm:p-12">
      <div className="max-w-3xl mx-auto bg-[var(--surface-primary)] border border-[var(--border-default)] rounded-xl shadow-sm p-8 sm:p-12">
        <h1 className="text-3xl font-bold mb-8 text-brand-500">Privacy Policy & User Guidelines</h1>
        
        <div className="space-y-8 text-sm leading-relaxed text-[var(--text-secondary)]">
          
          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-3">1. Information We Access</h2>
            <p className="mb-2">When you use FOMO (DevSpace), we collect and access certain information to provide a seamless collaborative experience:</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li><strong>Profile Data:</strong> Your name, email, and chosen avatar.</li>
              <li><strong>GitHub Integration:</strong> If you connect GitHub, we request the <code className="bg-[var(--surface-secondary)] px-1 rounded">repo</code> scope. This allows FOMO to verify your repository ownership and send official GitHub repository invitations to other developers on your behalf. We do <strong>not</strong> read your private source code or arbitrarily push commits.</li>
              <li><strong>User Generated Content:</strong> Posts, comments, chat messages, and task board data created within workspaces.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-3">2. How We Use Your Data</h2>
            <p>Your data is strictly used to facilitate collaboration between developers. We use it to route messages in real-time, display your online status to workspace members, and manage your kanban tasks. We do not sell your data to third parties.</p>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-3">3. User Behavior Guidelines</h2>
            <p className="mb-2">To maintain a healthy and productive environment, all users must adhere to the following rules:</p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li><strong>Respectful Communication:</strong> Harassment, hate speech, or abuse in group chats, posts, or comments will result in an immediate ban.</li>
              <li><strong>No Spam:</strong> Do not spam the feed with irrelevant projects or unsolicited collaboration requests.</li>
              <li><strong>Reporting:</strong> If you encounter inappropriate behavior, use the built-in reporting tools on posts and comments. Our moderators review reports regularly.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-3">4. Account Deletion</h2>
            <p>You have the right to request the deletion of your account and all associated data at any time. Deleting your account will remove your profile, posts, and workspace contributions.</p>
          </section>
        </div>

        <div className="mt-12 pt-6 border-t border-[var(--border-default)]">
          <Link to="/" className="text-brand-500 hover:text-brand-600 font-medium text-sm transition-colors flex items-center gap-2">
            <span>&larr;</span> Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
