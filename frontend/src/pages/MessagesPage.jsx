import { Link } from "react-router-dom";

export default function MessagesPage() {
  return (
    <div className="h-[calc(100vh-100px)] border border-[var(--border-default)] rounded-xl bg-[var(--surface-primary)] shadow-sm flex flex-col items-center justify-center p-8 text-center animate-fadeIn">
      
      <div className="w-16 h-16 bg-brand-500/10 rounded-full flex items-center justify-center mb-6">
        <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-brand-500">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
        </svg>
      </div>

      <h1 className="text-xl font-bold text-[var(--text-primary)] mb-2">Direct Messaging</h1>
      <p className="text-sm text-[var(--text-secondary)] max-w-md mb-8 leading-relaxed">
        1-on-1 Direct Messaging is currently under development. To chat with other developers, please create or join a Workspace in the Collaborations tab!
      </p>

      <Link 
        to="/collaborations"
        className="px-6 py-2.5 bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold rounded-md shadow-sm transition-colors"
      >
        Go to Collaborations
      </Link>
      
    </div>
  );
}