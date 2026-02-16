import { useState } from "react";
import logo from "@/assets/permshield-logo.png";
import { CheckCircle2, Loader2, ArrowLeft } from "lucide-react";

const Index = () => {
  const [email, setEmail] = useState("");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmed || !email) return;

    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setSubmitted(true);
      console.log("Account deletion requested:", { email, reason });
      setTimeout(() => {
        window.location.href = "https://permshield.com";
      }, 4000);
    }, 1500);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-5">
      <div className="w-full max-w-md rounded-2xl bg-card p-8 shadow-xl shadow-primary/10 sm:p-10">
        {/* Logo */}
        <div className="mb-8 flex justify-center">
          <img src={logo} alt="PermShield" className="h-16 w-auto" />
        </div>

        {!submitted ? (
          <>
            <h1 className="mb-2 text-center text-2xl font-bold text-foreground">
              Delete Your Account
            </h1>
            <p className="mb-6 text-center text-sm text-muted-foreground leading-relaxed">
              We're sorry to see you go. Fill out the form below to request the deletion of your account.
            </p>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-foreground">
                  Email Address *
                </label>
                <input
                  type="email"
                  id="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="your.email@example.com"
                  className="w-full rounded-lg border-2 border-input bg-card px-4 py-3 text-sm text-foreground transition-colors placeholder:text-muted-foreground focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="reason" className="mb-1.5 block text-sm font-semibold text-foreground">
                  Reason for Deletion (Optional)
                </label>
                <textarea
                  id="reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Help us improve by telling us why you're leaving..."
                  rows={3}
                  className="w-full resize-y rounded-lg border-2 border-input bg-card px-4 py-3 text-sm text-foreground transition-colors placeholder:text-muted-foreground focus:border-accent focus:outline-none"
                />
              </div>

              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded accent-accent"
                />
                <span className="text-xs leading-relaxed text-muted-foreground">
                  I understand that all my data will be permanently deleted and that this action cannot be undone.
                </span>
              </label>

              <div className="space-y-3 pt-2">
                <button
                  type="submit"
                  disabled={!confirmed || loading}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-destructive px-4 py-3 text-sm font-semibold text-destructive-foreground transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-destructive/30 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
                >
                   {loading ? (
                     <>
                       <Loader2 className="h-4 w-4 animate-spin" />
                       Processing...
                     </>
                   ) : (
                     "Delete My Account"
                   )}
                </button>

                <button
                  type="button"
                  onClick={() => window.history.back()}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-secondary px-4 py-3 text-sm font-semibold text-secondary-foreground transition-colors hover:bg-muted"
                >
                   <ArrowLeft className="h-4 w-4" />
                   Cancel
                 </button>
              </div>
            </form>
          </>
        ) : (
          <div className="rounded-lg border-l-4 border-success-border bg-success px-5 py-6">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success-foreground" />
              <div>
                <p className="text-sm font-semibold text-success-foreground">
                   Request submitted successfully!
                 </p>
                 <p className="mt-1 text-xs text-success-foreground/80">
                   You will receive a confirmation email within 24 hours. Redirecting...
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Index;
